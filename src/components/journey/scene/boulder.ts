import * as THREE from "three"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"
import { clamp } from "@/lib/math"
import { patchShader, reshape } from "./mesh"
import { crater, fbm3, seeded } from "./noise"

type Random = () => number
/** Somewhere in a box around the middle, one across. */
export const randomPoint = (random: Random) => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5)

/** An even ball without seams, for `boulder` to carve. */
export function ball(detail: number) {
    const sphere = new THREE.IcosahedronGeometry(1, detail)
    sphere.deleteAttribute("uv")
    sphere.deleteAttribute("normal")
    return mergeVertices(sphere)
}

/** The flat sides left where it broke off something bigger, spread all around. */
const brokenSides = (random: Random) => Array.from({ length: 13 }, (_, i) => {
    const up = 1 - ((i + 0.5) / 13) * 2, around = i * 2.4, out = Math.sqrt(1 - up * up)
    const face = new THREE.Vector3(Math.cos(around) * out, up, Math.sin(around) * out).addScaledVector(randomPoint(random), 0.7).normalize()
    return { face, far: 0.74 + random() * 0.3 }
})

/** How far out the stone reaches in a direction. The higher the power, the sharper the edges between its sides. */
const reachOf = (toward: THREE.Vector3, sides: ReturnType<typeof brokenSides>) =>
    Math.pow(sides.reduce((sum, { face, far }) => sum + Math.pow(Math.max(0, toward.dot(face)) / far, 11), 0), -1 / 11)

/** Marks spread over the surface: a few large ones and many small. */
const scatter = (random: Random, count: number, from: number, to: number) =>
    Array.from({ length: count }, () => ({ place: randomPoint(random).normalize(), r: from + Math.pow(random(), 3.5) * (to - from) }))

/** A broken, cratered stone of radius about 1. Its hollows carry a darker color. */
export function boulder(shape: THREE.BufferGeometry, seed: number) {
    const random = seeded(seed), geometry = shape.clone(), shade = new Float32Array(geometry.getAttribute("position").count * 3)
    const stretch = new THREE.Vector3(1.16, 0.8 + random() * 0.16, 0.86 + random() * 0.16)
    const sides = brokenSides(random), pits = scatter(random, 46, 0.07, 0.52), stones = scatter(random, 34, 0.03, 0.11)
    reshape(geometry, (p, i) => {
        const { x, y, z } = p
        const dug = pits.reduce((sum, { place, r }) => sum + crater(p.distanceTo(place) / r, { depth: 0.3, rim: 0.07, width: 0.2 }) * r, 0)
        const loose = stones.reduce((sum, { place, r }) => sum + Math.sqrt(Math.max(0, 1 - (p.distanceTo(place) / r) ** 2)) * r * 0.6, 0)
        const lumps = (fbm3(x * 1.7 + seed, y * 1.7, z * 1.7, 5) - 0.5) * 0.34
        shade.fill(clamp(0.92 + dug * 2.6 + lumps * 0.9, 0.45, 1), i * 3, i * 3 + 3)
        p.multiplyScalar(reachOf(p, sides) + dug + loose + lumps).multiply(stretch)
    })
    geometry.setAttribute("color", new THREE.BufferAttribute(shade, 3))
    geometry.computeBoundingSphere()
    const size = 1.25 / geometry.boundingSphere!.radius
    return geometry.scale(size, size, size)
}

/** Bare stone. The fine surface is laid on from three sides at once, so it shows no seams and nothing is stretched. */
const SURFACE = {
    vertexShader: {
        common: "varying vec3 vPlace, vFacing; varying mat3 vTurn;",
        begin_vertex: `vPlace = position; vFacing = normal; vTurn = normalMatrix;
            #ifdef USE_INSTANCING
                vTurn = normalMatrix * mat3(instanceMatrix);
            #endif`,
    },
    fragmentShader: {
        common: "varying vec3 vPlace, vFacing; varying mat3 vTurn; uniform sampler2D uRubble;",
        color_fragment: /* glsl */ `
            vec3 facing = normalize(vFacing), share = facing * facing * facing * facing;
            share /= share.x + share.y + share.z;
            vec3 onX = texture2D(uRubble, vPlace.zy * .62).xyz, onY = texture2D(uRubble, vPlace.xz * .62 + .37).xyz, onZ = texture2D(uRubble, vPlace.xy * .62 + .71).xyz;
            diffuseColor.rgb *= dot(share, vec3(onX.z, onY.z, onZ.z));`,
        normal_fragment_maps: /* glsl */ `
            vec2 slopeX = onX.xy * 2. - 1., slopeY = onY.xy * 2. - 1., slopeZ = onZ.xy * 2. - 1.;
            vec3 slope = share.x * vec3(0., slopeX.y, slopeX.x) + share.y * vec3(slopeY.x, 0., slopeY.y) + share.z * vec3(slopeZ.xy, 0.);
            normal = normalize(vTurn * (facing - slope * 1.2));`,
    },
}

/** Three grays of stone, all with the same surface. */
export function stones(rubble: THREE.Texture) {
    const uRubble = { value: rubble }
    return ["#9b9a99", "#85878b", "#948e87"].map((color) => {
        // Next to no light reaches the side that is turned away from the sun.
        const stone = new THREE.MeshStandardMaterial({ color, roughness: 1, vertexColors: true, envMapIntensity: 0.12, fog: false })
        patchShader(stone, SURFACE, { uRubble })
        return stone
    })
}
