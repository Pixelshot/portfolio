import * as THREE from "three"
import { mix } from "@/lib/math"
import { GLSL_NOISE } from "./noise"

const VERTEX = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vAlong; varying vec3 vP;
uniform float uLength; uniform float uWidth; uniform float uFlare;
void main(){
  float along = -position.y;
  vec3 p = vec3(position.x * uWidth * (1. + uFlare * along), position.y * uLength, position.z * uWidth * (1. + uFlare * along));
  vAlong = along; vP = p;
  vec4 view = modelViewMatrix * vec4(p, 1.);
  vN = normalMatrix * vec3(position.x, .0, position.z); vV = -view.xyz;
  gl_Position = projectionMatrix * view;
}`

// The shell is brightest where the line of sight crosses the most gas: facing the viewer.
const FRAGMENT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vAlong; varying vec3 vP;
uniform float uTime; uniform float uPower; uniform float uSoft; uniform float uDiamonds; uniform vec3 uCore; uniform vec3 uEdge;
${GLSL_NOISE}
void main(){
  float face = abs(dot(normalize(vN), normalize(vV)));
  float turbulence = fbm(vec3(vP.x * 2.2, vP.y * .7 + uTime * 9., vP.z * 2.2));
  float body = pow(face, uSoft) * mix(1., turbulence * 1.7, clamp(vAlong * 1.6, .15, .9));
  float fade = pow(max(1. - vAlong, 0.), 1.7) * smoothstep(0., .015, vAlong);
  float diamonds = 1. + uDiamonds * pow(max(.5 + .5 * cos(vAlong * 62.), 0.), 4.) * exp(-vAlong * 7.);
  float heat = body * fade * diamonds;
  gl_FragColor = vec4(mix(uEdge, uCore, clamp(heat * 1.25, 0., 1.)) * heat * uPower, 1.);
  #include <colorspace_fragment>
}`

function shell(radius: number) {
    const points: THREE.Vector2[] = []
    for (let i = 0; i <= 28; i++) {
        const t = i / 28
        points.push(new THREE.Vector2(radius * (0.86 + 0.5 * Math.sqrt(t) - 0.75 * t * t), -t))
    }
    return new THREE.LatheGeometry(points, 40)
}

/** Engine exhaust hanging below its origin: a hot core inside a softer outer sheath. */
export function createPlume(radius: number, length: number, glowMap: THREE.Texture) {
    const group = new THREE.Group()
    const layer = (scale: number, soft: number, diamonds: number) => {
        const mesh = new THREE.Mesh(shell(radius * scale), new THREE.ShaderMaterial({
            vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
            uniforms: {
                uTime: { value: 0 }, uPower: { value: 0 }, uLength: { value: length }, uWidth: { value: 1 }, uFlare: { value: 0 },
                uSoft: { value: soft }, uDiamonds: { value: diamonds }, uCore: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
            },
        }))
        mesh.frustumCulled = false
        group.add(mesh)
        return mesh.material.uniforms
    }
    const core = layer(0.62, 1.1, 1.4), sheath = layer(1.15, 1.9, 0.4)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffb36b" }))
    glow.position.y = -radius * 0.7
    group.add(glow)

    const air = { core: new THREE.Color("#fff6df"), edge: new THREE.Color("#ff8b2e") }
    const space = { core: new THREE.Color("#eaf3ff"), edge: new THREE.Color("#2f7dff"), glow: new THREE.Color("#6fa8ff") }
    return {
        group,
        /** `vacuum` spreads the plume; `blue` takes its colour from kerosene orange to clean blue; `strength` dims it. */
        update(time: number, throttle: number, vacuum: number, blue = vacuum, strength = 1) {
            group.visible = throttle > 0.004
            if (!group.visible) return
            const flicker = 1 + Math.sin(time * 47) * 0.03 + Math.sin(time * 83) * 0.03
            for (const [u, reach, power] of [[core, 0.62, 1.7], [sheath, 1, 0.85]] as const) {
                u.uTime.value = time
                u.uPower.value = power * strength * throttle * flicker * mix(1, 0.55, vacuum)
                u.uLength.value = length * reach * mix(0.25, 1, throttle) * mix(1, 0.8, vacuum)
                u.uFlare.value = vacuum * 2.2
                u.uCore.value.copy(air.core).lerp(space.core, blue)
                u.uEdge.value.copy(air.edge).lerp(space.edge, blue)
            }
            const size = radius * mix(13, 7, vacuum) * (0.35 + 0.65 * throttle) * flicker
            glow.scale.set(size, size, 1)
            glow.material.opacity = throttle * 0.6
            glow.material.color.set("#ffb36b").lerp(space.glow, blue)
        },
    }
}
