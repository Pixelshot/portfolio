import * as THREE from "three"
import { clamp, ramp } from "@/lib/math"
import { fbm2 } from "./noise"

/** Pieces of a space suit, shared by the astronaut on the Moon and the one at the ship's window. */

type Ring = readonly [y: number, width: number, depth: number]

/** Pressurised cloth around a line of rings (top to bottom), creased across and gathered at both ends. */
export function cloth(rings: readonly Ring[], crease: number, seed: number, dust = 0) {
    const around = 72, down = 110, top = rings[0][0], bottom = rings[rings.length - 1][0]
    const spline = new THREE.CatmullRomCurve3(rings.map(([y, w, d]) => new THREE.Vector3(y, w, d)))
    const positions: number[] = [], colors: number[] = [], index: number[] = []
    const point = new THREE.Vector3(), white = new THREE.Color("#e6e3dc"), soil = new THREE.Color("#8d867c"), color = new THREE.Color()
    for (let j = 0; j <= down; j++) {
        const t = j / down
        spline.getPoint(t, point)
        const { x: y, y: w, z: d } = point
        for (let i = 0; i <= around; i++) {
            const angle = (i / around) * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle)
            // Long folds that wander around the limb, plus finer crumpling between them.
            const warp = fbm2(c * 1.1 + seed, s * 1.1 + y * 2 + seed, 3)
            const ridge = 1 - Math.abs(2 * fbm2(y * 15 + warp * 5 + seed * 3, c * 0.8 + s * 0.6 + seed, 2) - 1)
            const fine = fbm2(c * 5 + seed + y * 9, s * 5 + y * 13 + seed, 3) - 0.5
            const ends = 0.45 + Math.pow(Math.abs(2 * t - 1), 2) * 0.85
            const push = ((Math.pow(ridge, 3) - 0.45) * ends + fine * 0.55) * crease
            positions.push(c * (w + push), y, s * (d + push))
            const dirty = clamp(dust * ramp(t, 0.1, 1) * (0.55 + fine * 1.5) + (1 - ridge) * 0.12)
            color.copy(white).lerp(soil, dirty)
            colors.push(color.r, color.g, color.b)
            if (i < around && j < down) {
                const a = j * (around + 1) + i, b = a + around + 1
                index.push(a, a + 1, b, b, a + 1, b + 1)
            }
        }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(positions.flatMap((_, i) => (i % 3 ? [] : [((i / 3) % (around + 1)) / around * 2, (positions[i + 1] - bottom) / (top - bottom) * 2])), 2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    return geometry
}

export const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const made = new THREE.Mesh(geometry, material)
    made.position.set(x, y, z)
    made.castShadow = made.receiveShadow = true
    return made
}
export const ball = (material: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) => {
    const made = mesh(new THREE.SphereGeometry(1, 40, 28), material, x, y, z)
    made.scale.set(w, h, d)
    return made
}
export const band = (material: THREE.Material, w: number, d: number, height: number, y: number) => {
    const made = mesh(new THREE.CylinderGeometry(1, 1, height, 56), material, 0, y)
    made.scale.set(w, 1, d)
    return made
}
/** A box with softened edges. */
export const box = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.02) => {
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r
    s.absarc(a, b, r * 0.6, 0, Math.PI / 2, false)
    s.absarc(-a, b, r * 0.6, Math.PI / 2, Math.PI, false)
    s.absarc(-a, -b, r * 0.6, Math.PI, Math.PI * 1.5, false)
    s.absarc(a, -b, r * 0.6, Math.PI * 1.5, Math.PI * 2, false)
    const lip = r * 0.4
    const geometry = new THREE.ExtrudeGeometry(s, { depth: d - lip * 2, bevelSize: lip, bevelThickness: lip, bevelSegments: 4, curveSegments: 8 })
    return mesh(geometry.translate(0, 0, lip - d / 2), material, x, y, z)
}

/** A hard shell with the gold sun visor down and a lamp on each side. About 0.44 tall, centred on its origin. */
export function createHelmet(painted: THREE.Material, gold: THREE.Material) {
    const helmet = new THREE.Group(), R = 0.2, open = 1.22
    const bubble = new THREE.Group()
    bubble.scale.set(1, 1.1, 1.08)
    const back = new THREE.SphereGeometry(R * 1.05, 72, 48, 0, Math.PI * 2, 0, Math.PI - open).rotateX(-Math.PI / 2)
    const visor = mesh(new THREE.SphereGeometry(R, 96, 64), gold)
    visor.receiveShadow = false
    const rim = mesh(new THREE.TorusGeometry(R * 1.05 * Math.sin(open), 0.009, 14, 80), painted, 0, 0, R * 1.05 * Math.cos(open))
    bubble.add(mesh(back, painted), visor, rim)
    helmet.add(bubble)
    for (const side of [-1, 1]) {
        const lens = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 24), new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff3d8", emissiveIntensity: 2.2, fog: false }), side * 0.222, 0.1, 0.088)
        lens.rotation.x = Math.PI / 2
        helmet.add(box(painted, 0.055, 0.075, 0.13, side * 0.222, 0.09, 0.02, 0.012), lens)
    }
    return helmet
}

/** Turns a painted, wrapped-around picture as something shiny surfaces can mirror. */
export function mirrorOf(el: HTMLCanvasElement) {
    const texture = new THREE.CanvasTexture(el)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.EquirectangularReflectionMapping
    return texture
}
