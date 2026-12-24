import * as THREE from "three"
import { GLSL_NOISE } from "./noise"

const SURFACE_VERTEX = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vP;
void main(){
  vUv = uv; vP = position; vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

/** Turns a unit globe so that a place on its map points straight up. */
function faceUp(lat: number, lon: number) {
    const phi = THREE.MathUtils.degToRad(90 - lat), theta = THREE.MathUtils.degToRad(lon + 180)
    const spot = new THREE.Vector3(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
    return new THREE.Quaternion().setFromUnitVectors(spot, new THREE.Vector3(0, 1, 0))
}

/** Turns a unit globe so that a place on its map faces +z with north up. */
export function faceOut(lat: number, lon: number) {
    const front = new THREE.Vector3(0, 1, 0).applyQuaternion(faceUp(lat, lon).invert())
    const right = new THREE.Vector3(0, 1, 0).cross(front).normalize()
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, front.clone().cross(right), front)).invert()
}

/** The Earth as a unit sphere: day map, moving cloud cover with shadows, sea glint and blue limb. */
export function createEarth(map: THREE.Texture, clouds: THREE.Texture) {
    const sun = new THREE.Vector3()
    const group = new THREE.Group()
    const uniforms = { uMap: { value: map }, uClouds: { value: clouds }, uSun: { value: sun }, uTime: { value: 0 }, uAir: { value: 0 }, uHaze: { value: new THREE.Color() }, uAlpha: { value: 1 } }
    const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), new THREE.ShaderMaterial({
        uniforms, vertexShader: SURFACE_VERTEX, transparent: true,
        fragmentShader: /* glsl */ `
uniform sampler2D uMap, uClouds; uniform vec3 uSun, uHaze; uniform float uTime, uAlpha, uAir;
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vP;
${GLSL_NOISE}
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float limb = pow(1. - clamp(dot(n, v), 0., 1.), 3.2);
  vec3 ground = texture2D(uMap, vUv).rgb;
  // The maps are coarse up close, so noise frays the cloud edges into finer structure.
  float fray = fbm(vP * 95.) - .5, shift = uTime * .0004;
  vec2 cuv = vUv + vec2(shift, 0.) + vec2(fbm(vP * 42.) - .5, fbm(vP * 42. + 9.) - .5) * .004;
  float cover = texture2D(uClouds, cuv).r;
  cover = smoothstep(.06, .8, cover * (1. + fray * 1.5) + fray * .16 * smoothstep(.02, .2, cover));
  float shade = texture2D(uClouds, cuv + vec2(.0022, -.0012)).r;
  float day = smoothstep(-.12, .42, dot(n, uSun));
  float water = smoothstep(.02, .16, ground.b - max(ground.r, ground.g) * .92);
  vec3 color = ground * 1.35 * (.82 + .36 * fbm(vP * 160.)) * (1. - .5 * shade);
  color += vec3(1., .86, .66) * pow(max(dot(n, normalize(uSun + v)), 0.), 70.) * water * .55 * (1. - cover) * (1. - limb);
  color = mix(color, vec3(.93, .95, .98) * (.72 + .4 * fbm(vP * 60. + 4.)), cover * .94);
  color *= mix(vec3(.012, .02, .045), vec3(1.), day);
  color = mix(color, vec3(.32, .58, 1.) * (.08 + .92 * day), limb * .85);
  // From inside the air the ground fades into the sky's own haze toward the horizon.
  color = mix(color, uHaze, clamp(uAir * 2.2, 0., 1.) * smoothstep(-.25, .8, 1. - dot(n, v)));
  gl_FragColor = vec4(color, uAlpha);
  #include <colorspace_fragment>
}`,
    }))
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.035, 128, 96), new THREE.ShaderMaterial({
        uniforms: { uSun: { value: sun }, uAlpha: uniforms.uAlpha, uAir: uniforms.uAir }, vertexShader: SURFACE_VERTEX,
        transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
        fragmentShader: /* glsl */ `
uniform vec3 uSun; uniform float uAlpha, uAir; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  // Seen from outside, the shell's far side is brightest where it meets the globe and fades outward.
  float rim = smoothstep(0., .27, -dot(n, v)); rim = pow(rim, 3.);
  float day = smoothstep(-.3, .5, dot(n, uSun));
  gl_FragColor = vec4(mix(vec3(.15, .38, 1.), vec3(.5, .75, 1.), rim) * rim * day * 1.1 * uAlpha * (1. - uAir), 1.);
  #include <colorspace_fragment>
}`,
    }))
    // Kuala Lumpur sits under the launch site.
    const launch = faceUp(3.1, 101.7)
    surface.quaternion.copy(launch)
    // See-through only while it fades in, so clouds should still soften where they meet it.
    surface.userData.solid = true
    group.add(surface, air)
    return { group, surface, launch, uniforms }
}

/** The Moon as a unit sphere, from Lunar Reconnaissance Orbiter colour and height maps. */
export function createMoon(map: THREE.Texture, height: THREE.Texture) {
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 112), new THREE.MeshStandardMaterial({
        map, bumpMap: height, bumpScale: 9, roughness: 1, metalness: 0, envMapIntensity: 0, fog: false, // Above 1 on purpose: lifts the dark map and cools its brown cast.
        color: new THREE.Color(1.75, 1.86, 2.05),
    }))
    return moon
}
