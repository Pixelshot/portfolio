import * as THREE from "three"
import { ramp } from "@/lib/math"
import { COURSE, HAZARDS, rockAt, staysClear, type Rock } from "../course"
import { fbm2, seeded } from "./noise"
import { groundTexture } from "./textures"

/** A lumpy, cratered boulder of radius about 1. */
function boulder(seed: number, detail: number) {
    const random = seeded(seed)
    const geometry = new THREE.IcosahedronGeometry(1, detail)
    const stretch = new THREE.Vector3(1.18, 0.78 + random() * 0.2, 0.86 + random() * 0.2)
    const pits = Array.from({ length: 15 }, () => ({
        dir: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), r: 0.14 + Math.pow(random(), 2) * 0.42,
    }))
    const position = geometry.getAttribute("position") as THREE.BufferAttribute
    const p = new THREE.Vector3()
    const lump = (scale: number, shift: number) => (fbm2(p.x * scale + shift, p.y * scale + shift + p.z * scale * 0.7, 4) + fbm2(p.z * scale + shift + 7, p.x * scale * 0.7 - p.y * scale + shift, 4)) / 2 - 0.5
    for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).normalize()
        let r = 1 + lump(1.3, seed) * 0.95 + lump(4.5, seed + 20) * 0.2
        for (const pit of pits) {
            const d = p.distanceTo(pit.dir) / pit.r
            if (d < 1.6) r += ((d < 1 ? (d * d - 1) * 0.42 : 0) + Math.exp(-Math.pow((d - 1) / 0.22, 2)) * 0.09) * pit.r
        }
        p.multiplyScalar(r).multiply(stretch)
        position.setXYZ(i, p.x, p.y, p.z)
    }
    // Each triangle has its own corners here; matching positions share a smooth normal.
    const sums = new Map<string, THREE.Vector3>(), keys: string[] = []
    geometry.computeVertexNormals()
    const normal = geometry.getAttribute("normal") as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) {
        const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`
        keys.push(key)
        const sum = sums.get(key) ?? new THREE.Vector3()
        sums.set(key, sum.add(p.fromBufferAttribute(normal, i)))
    }
    keys.forEach((key, i) => {
        p.copy(sums.get(key)!).normalize()
        normal.setXYZ(i, p.x, p.y, p.z)
    })
    return geometry
}

/** The belt between Earth and Moon: the hazards on the ship's course, and smaller rocks far behind. */
export function createAsteroids(small: boolean) {
    const group = new THREE.Group()
    const grain = groundTexture(16, 0.9)
    const stone = new THREE.MeshStandardMaterial({ color: "#a3988c", roughness: 0.96, map: grain, bumpMap: grain, bumpScale: 3, envMapIntensity: 0.35, fog: false })
    const shapes = [boulder(3, small ? 14 : 22), boulder(8, small ? 14 : 22), boulder(15, small ? 14 : 22)]
    const random = seeded(52)
    const span = COURSE.to - COURSE.from
    const drift: Rock[] = Array.from({ length: Math.round((small ? 15 : 30) * span) }, () => {
        const near = 0.25 + random() * 0.45
        return { at: COURSE.from - 0.04 + random() * (span - 0.18), y: random() * 2.1 - 1.05, size: 0.008 + Math.pow(random(), 3) * 0.045, near }
    }).filter(staysClear)
    const rocks = [...HAZARDS, ...drift].map((rock, i) => {
        const mesh = new THREE.Mesh(shapes[i % shapes.length], stone)
        mesh.rotation.set(random() * 6, random() * 6, random() * 6)
        group.add(mesh)
        return { rock, mesh, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.5), start: mesh.rotation.clone() }
    })
    return {
        group,
        /** `place` puts a mesh at a point on screen, at a depth, and returns half the screen height there. */
        update(clock: number, time: number, tall: boolean, depth: number, place: (out: THREE.Vector3, at: readonly [number, number], depth: number) => number) {
            group.visible = clock > COURSE.from - 0.6 && clock < COURSE.to + 0.2
            if (!group.visible) return
            for (const { rock, mesh, spin, start } of rocks) {
                const { x, size } = rockAt(rock, clock, tall)
                mesh.visible = Math.abs(x) < 1.6
                if (!mesh.visible) continue
                const reach = place(mesh.position, [x, rock.y], depth / rock.near)
                // The far ones dwindle away as the ship leaves the belt for the Moon.
                mesh.scale.setScalar(size * reach * (rock.near < 1 ? 1 - ramp(clock, COURSE.to - 0.32, COURSE.to + 0.08) : 1))
                const turn = time + clock * 7
                mesh.rotation.set(start.x + spin.x * turn, start.y + spin.y * turn, start.z + spin.z * turn)
            }
        },
    }
}
