import * as THREE from "three"
import { depthUniforms } from "./depth"

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // xyz + size
attribute vec4 aLook;  // rotation, alpha, heat, shade
varying vec2 vUv; varying vec4 vLook; varying vec2 vSun; varying float vNear; varying vec2 vDeep; // distance, softness
varying float vRise; // height above the ground, against softness
uniform vec3 uSunView; uniform float uFloor, uReach;
void main(){
  float c = cos(aLook.x), s = sin(aLook.x);
  vec4 view = viewMatrix * vec4(aPlace.xyz, 1.);
  vNear = smoothstep(.4, 5., -view.z);
  vec2 out2 = mat2(c, s, -s, c) * position.xy * aPlace.w;
  view.xy += out2;
  vRise = (aPlace.y + dot(out2, viewMatrix[1].xy) - uFloor) / clamp(aPlace.w * .3, .3, 2.);
  vDeep = vec2(-view.z, max(clamp(aPlace.w * .3, .3, 5.), -view.z * uReach));
  vUv = uv; vLook = aLook;
  vSun = mat2(c, -s, s, c) * uSunView.xy;
  gl_Position = projectionMatrix * view;
}`

const FRAGMENT = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uLit; uniform vec3 uDark; uniform vec3 uHeat; uniform vec3 uSunView;
uniform highp sampler2D uDepth; uniform vec2 uScreen, uRange;
varying vec2 vUv; varying vec4 vLook; varying vec2 vSun; varying float vNear; varying vec2 vDeep; varying float vRise;
float gapAt(vec2 shift){
  float solid = uRange.x * uRange.y / (uRange.y - texture2D(uDepth, (gl_FragCoord.xy + shift) * uScreen).x * (uRange.y - uRange.x));
  return smoothstep(0., 1., (solid - vDeep.x) / vDeep.y);
}
void main(){
  vec4 puff = texture2D(uMap, vUv);
  vec2 n = puff.rg * 2. - 1.;
  float light = clamp(.42 + dot(n, vSun) * .75 + uSunView.z * .18 + (puff.b - .4) * .35, 0., 1.);
  vec3 color = mix(uDark, uLit, light) * vLook.w + uHeat * vLook.z * (.35 + puff.b);
  // Thin out in front of the rocket, tower and ground, so a flat puff never cuts a line across them.
  float soft = (gapAt(vec2(.8, .3)) + gapAt(vec2(-.8, -.3))) * .5 * smoothstep(0., 1., vRise);
  gl_FragColor = vec4(color, puff.a * vLook.y * vNear * soft);
  #include <colorspace_fragment>
}`

/** A field of lit billboards, used for clouds, launch smoke and moon dust. */
export class PuffField {
    readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
    private readonly place: THREE.InstancedBufferAttribute
    private readonly look: THREE.InstancedBufferAttribute

    constructor(readonly count: number, map: THREE.Texture) {
        const quad = new THREE.PlaneGeometry(1, 1)
        const geometry = new THREE.InstancedBufferGeometry()
        geometry.index = quad.index
        geometry.setAttribute("position", quad.getAttribute("position"))
        geometry.setAttribute("uv", quad.getAttribute("uv"))
        this.place = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
        this.look = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
        geometry.setAttribute("aPlace", this.place)
        geometry.setAttribute("aLook", this.look)
        geometry.instanceCount = count
        this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
            uniforms: {
                uMap: { value: map }, uSunView: { value: new THREE.Vector3() },
                uLit: { value: new THREE.Color("#fff") }, uDark: { value: new THREE.Color("#667") }, uHeat: { value: new THREE.Color("#ff6d1f") },
                uFloor: { value: -1e6 }, uReach: { value: 0 },
                ...depthUniforms,
            },
        }))
        this.mesh.frustumCulled = false
    }

    set(i: number, x: number, y: number, z: number, size: number, rotation: number, alpha: number, heat = 0, shade = 1) {
        this.place.setXYZW(i, x, y, z, alpha > 0.003 ? size : 0)
        this.look.setXYZW(i, rotation, alpha, heat, shade)
    }

    commit(sunView: THREE.Vector3) {
        this.place.needsUpdate = true
        this.look.needsUpdate = true
        this.mesh.material.uniforms.uSunView.value.copy(sunView)
    }

    /** The height of the ground, where puffs thin out to nothing. Without one they float free. */
    set floor(height: number) {
        this.mesh.material.uniforms.uFloor.value = height
    }

    /** For puffs seen far off: how long the fade is where they meet something solid, as a share of their distance. */
    set reach(share: number) {
        this.mesh.material.uniforms.uReach.value = share
    }

    tint(lit: THREE.ColorRepresentation, dark: THREE.ColorRepresentation) {
        this.mesh.material.uniforms.uLit.value.set(lit)
        this.mesh.material.uniforms.uDark.value.set(dark)
    }
}
