import * as THREE from "three"
import { GROUND, LAND } from "./launchGround"
import { withoutShadows } from "./mesh"
import { beams, blocks, latticeLines, v, type Block, type Lattice } from "./steel"

/** The xenon lamps around the pad: banks on lattice masts, and their beams, faint in the morning air. */

const MASTS = [{ x: -17.4, z: -18 }, { x: 17, z: -15 }, { x: 24, z: 6 }]
const TOP = LAND + 12

const mastOf = (place: { x: number; z: number }): Lattice => ({ ...place, half: 0.3, foot: LAND, levels: 11, step: 1.09, thick: [0.07, 0.045, 0.03] })

/** The lamps at the top of a mast, four by two, on a frame. */
const lampsOf = ({ x, z }: { x: number; z: number }) => [0, 1].flatMap((row) => [-1.5, -0.5, 0.5, 1.5].map((i) => v(x + i * 0.36, TOP + 0.28 + row * 0.38, z)))
const frames = (): Block[] => MASTS.flatMap(({ x, z }): Block[] => [
    ...[0, 0.38].map((up): Block => [v(x, TOP + 0.1 + up, z - 0.1), v(1.6, 0.05, 0.05)]), ...lampsOf({ x, z }).map((at): Block => [at, v(0.29, 0.29, 0.14)]),
])

const BEAM = {
    vertexShader: /* glsl */ `
varying vec3 vNormalView, vToEye; varying float vAlong;
void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vNormalView = normalMatrix * normal; vToEye = -p.xyz; vAlong = uv.y; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `
varying vec3 vNormalView, vToEye; varying float vAlong;
void main(){
  // Brightest through its middle, gone at its edges and at its far end.
  float core = abs(dot(normalize(vNormalView), normalize(vToEye)));
  gl_FragColor = vec4(vec3(1., .9, .78), core * core * core * vAlong * vAlong * .16);
  // A little grain, or so faint a light shows bands.
  gl_FragColor.a += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 90. * step(.004, gl_FragColor.a);
  #include <colorspace_fragment>
}`,
}

/** One beam from a lamp through `aim` and on into the sky. */
function createBeam(material: THREE.Material, from: THREE.Vector3, aim: THREE.Vector3) {
    const long = 44, beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3, long, 40, 1, true).translate(0, -long / 2, 0), material)
    beam.position.copy(from)
    beam.quaternion.setFromUnitVectors(v(0, -1, 0), aim.clone().sub(from).normalize())
    return beam
}

/** Small round glows: on the lamps, up the tower and along the edge of the pad. */
function createGlow(material: THREE.SpriteMaterial, spot: THREE.Vector3, size: number) {
    const glow = new THREE.Sprite(material)
    glow.position.copy(spot)
    glow.scale.setScalar(size)
    return glow
}

export function createFloodlights(glowMap: THREE.Texture, steel: THREE.Material, dark: THREE.Material, small: readonly THREE.Vector3[]) {
    const glow = new THREE.SpriteMaterial({ map: glowMap, color: "#ffe6c4", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    const light = new THREE.ShaderMaterial({ ...BEAM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const edge = Array.from({ length: 16 }, (_, i) => v(Math.cos(i * 0.3927) * 14.6, GROUND + 0.25, Math.sin(i * 0.3927) * 14.6))
    // Two more stand on the pad itself and shine up past the nose.
    const beamsOfLight = [
        createBeam(light, v(MASTS[0].x, TOP + 0.5, MASTS[0].z), v(0, 5, 0)),
        createBeam(light, v(-9, GROUND + 0.4, -10), v(-1, 13, -1)), createBeam(light, v(8.5, GROUND + 0.4, -12), v(1, 14, -1)),
    ]
    return [
        withoutShadows(beams(steel, MASTS.flatMap((place) => latticeLines(mastOf(place))))), withoutShadows(blocks(dark, frames())),
        withoutShadows(blocks(new THREE.MeshBasicMaterial({ color: "#fff3df", fog: false }), MASTS.flatMap(lampsOf).map((at): Block => [at.setZ(at.z + 0.08), v(0.21, 0.21, 0.08)]))), ...beamsOfLight,
        ...MASTS.map(({ x, z }) => createGlow(glow, v(x, TOP + 0.45, z + 0.3), 3)), ...[...small, ...edge].map((spot) => createGlow(glow, spot, 0.75)),
    ]
}
