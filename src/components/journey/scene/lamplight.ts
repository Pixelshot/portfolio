import * as THREE from "three"
import { GROUND } from "./launchGround"
import { patchShader } from "./mesh"

/** The hundreds of small amber lamps that burn on every floor of a launch pad until the sun is up. */

export const AMBER = "#ffb05a"

/** Lamps hang under every floor, so light is strongest there and fades on the way down. Some corners stay dark. */
export const LAMPLIGHT = /* glsl */ `
    uniform float uFloor;
    vec3 lamplight(vec3 at, sampler2D mottle){
        float level = (at.y - ${GROUND.toFixed(2)}) / uFloor, near = fract(level);
        float lit = smoothstep(.7, .84, texture2D(mottle, vec2(at.x + at.z, floor(level) * 3.7) * .06).r);
        // Each lamp makes its own pool of light.
        vec2 pool = cos(at.xz * 2.4 + floor(level));
        return vec3(1., .4, .08) * near * near * near * (.25 + pool.x * pool.x * pool.y * pool.y) * lit * step(1., level);
    }`

const LIT = {
    vertexShader: {
        common: "varying vec3 vWhere;",
        project_vertex: "vWhere = (instanceMatrix * vec4(transformed, 1.)).xyz;",
    },
    fragmentShader: {
        common: `varying vec3 vWhere; uniform sampler2D uMottle; ${LAMPLIGHT}`,
        emissivemap_fragment: "totalEmissiveRadiance += lamplight(vWhere, uMottle) * .5;",
    },
}

/** Makes steelwork of beams and blocks catch the light of lamps on floors that are `floor` apart. */
export function lightUp<T extends THREE.Material>(material: T, mottle: THREE.Texture, floor: number) {
    patchShader(material, LIT, { uMottle: { value: mottle }, uFloor: { value: floor } })
    return material
}

/** Points are sized without the camera's zoom. This makes `size` the size of a light in the scene. */
const ZOOM = 3.2

/** Small round lights, all of one size, drawn as one. */
export function createLamps(glowMap: THREE.Texture, color: string, size: number, spots: readonly THREE.Vector3[]) {
    const lamps = new THREE.Points(new THREE.BufferGeometry().setFromPoints([...spots]), new THREE.PointsMaterial({
        map: glowMap, color, size: size * ZOOM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }))
    lamps.frustumCulled = false
    return lamps
}
