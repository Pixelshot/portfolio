import * as THREE from "three"
import { clamp, ramp } from "@/lib/math"
import { lay, solid } from "./mesh"
import { fbm2 } from "./noise"

/** Pieces of a space suit, shared by the astronaut on the Moon and the one at the ship's window. */

type Ring = readonly [y: number, width: number, depth: number]

const AROUND = 72, DOWN = 110
const CLEAN = new THREE.Color("#e6e3dc"), SOIL = new THREE.Color("#8d867c")

/** One point of the cloth: how far a fold pushes it out, and how dirty it is there. `t` runs 0..1 down the limb. */
function crumple(cos: number, sin: number, y: number, t: number, seed: number, dust: number) {
    // Long folds that wander around the limb, plus finer crumpling between them.
    const warp = fbm2(cos * 1.1 + seed, sin * 1.1 + y * 2 + seed, 3)
    const ridge = 1 - Math.abs(2 * fbm2(y * 15 + warp * 5 + seed * 3, cos * 0.8 + sin * 0.6 + seed, 2) - 1)
    const fine = fbm2(cos * 5 + seed + y * 9, sin * 5 + y * 13 + seed, 3) - 0.5
    const ends = 0.45 + Math.pow(Math.abs(2 * t - 1), 2) * 0.85
    return {
        push: (Math.pow(ridge, 3) - 0.45) * ends + fine * 0.55,
        dirt: clamp(dust * ramp(t, 0.1, 1) * (0.55 + fine * 1.5) + (1 - ridge) * 0.12),
    }
}

/** Joins the points of a tube, row by row, into triangles. */
function tubeFaces() {
    const index: number[] = []
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < AROUND; i++) {
        const a = j * (AROUND + 1) + i, b = a + AROUND + 1
        index.push(a, a + 1, b, b, a + 1, b + 1)
    }
    return index
}

/** Pressurised cloth around a line of rings (top to bottom), creased across and gathered at both ends. */
export function cloth(rings: readonly Ring[], crease: number, seed: number, dust = 0) {
    const top = rings[0][0], bottom = rings[rings.length - 1][0]
    const spline = new THREE.CatmullRomCurve3(rings.map(([y, w, d]) => new THREE.Vector3(y, w, d)))
    const positions: number[] = [], colors: number[] = [], uvs: number[] = []
    const point = new THREE.Vector3(), color = new THREE.Color()
    for (let j = 0; j <= DOWN; j++) {
        const t = j / DOWN, { x: y, y: width, z: depth } = spline.getPoint(t, point)
        for (let i = 0; i <= AROUND; i++) {
            const angle = (i / AROUND) * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle)
            const { push, dirt } = crumple(cos, sin, y, t, seed, dust)
            positions.push(cos * (width + push * crease), y, sin * (depth + push * crease))
            colors.push(...color.copy(CLEAN).lerp(SOIL, dirt).toArray())
            uvs.push((i / AROUND) * 2, ((y - bottom) / (top - bottom)) * 2)
        }
    }
    const geometry = new THREE.BufferGeometry()
    for (const [name, values, size] of [["position", positions, 3], ["color", colors, 3], ["uv", uvs, 2]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size))
    geometry.setIndex(tubeFaces())
    geometry.computeVertexNormals()
    return geometry
}

export const ball = (material: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) => {
    const made = solid(new THREE.SphereGeometry(1, 40, 28), material, x, y, z)
    made.scale.set(w, h, d)
    return made
}
export const band = (material: THREE.Material, w: number, d: number, height: number, y: number) => {
    const made = solid(new THREE.CylinderGeometry(1, 1, height, 56), material, 0, y)
    made.scale.set(w, 1, d)
    return made
}
/** A box with softened edges. */
export const box = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.02) => {
    const outline = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r, lip = r * 0.4
    for (const [corner, [x, y]] of [[a, b], [-a, b], [-a, -b], [a, -b]].entries()) outline.absarc(x, y, r * 0.6, (corner * Math.PI) / 2, ((corner + 1) * Math.PI) / 2, false)
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: d - lip * 2, bevelSize: lip, bevelThickness: lip, bevelSegments: 4, curveSegments: 8 })
    return solid(geometry.translate(0, 0, lip - d / 2), material, x, y, z)
}

/** A hard shell with the gold sun visor down and a lamp on each side. About 0.44 tall, centred on its origin. */
export function createHelmet(painted: THREE.Material, gold: THREE.Material) {
    const helmet = new THREE.Group(), R = 0.2, open = 1.22
    const bubble = new THREE.Group()
    bubble.scale.set(1, 1.1, 1.08)
    const back = new THREE.SphereGeometry(R * 1.05, 72, 48, 0, Math.PI * 2, 0, Math.PI - open).rotateX(-Math.PI / 2)
    const visor = solid(new THREE.SphereGeometry(R, 96, 64), gold)
    visor.receiveShadow = false
    const rim = solid(new THREE.TorusGeometry(R * 1.05 * Math.sin(open), 0.009, 14, 80), painted, 0, 0, R * 1.05 * Math.cos(open))
    bubble.add(solid(back, painted), visor, rim)
    helmet.add(bubble)
    for (const side of [-1, 1]) {
        const lens = lay(solid(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 24), new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff3d8", emissiveIntensity: 2.2, fog: false }), side * 0.222, 0.1, 0.088))
        helmet.add(box(painted, 0.055, 0.075, 0.13, side * 0.222, 0.09, 0.02, 0.012), lens)
    }
    return helmet
}
