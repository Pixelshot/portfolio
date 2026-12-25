import * as THREE from "three"
import { ramp } from "@/lib/math"
import { COURSE, HAZARDS, rockAt, staysClear, type Rock } from "../course"
import { reshape } from "./mesh"
import { crater, fbm2, seeded } from "./noise"
import { groundTexture } from "./textures"
import type { Moment } from "./view"

const direction = (random: () => number) => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5)

/** A shape's triangles each have their own corners. This gives the ones that meet a shared, smooth normal. */
function smooth(geometry: THREE.BufferGeometry) {
    const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal"), p = new THREE.Vector3()
    const sums = new Map<string, THREE.Vector3>()
    const keys = Array.from({ length: position.count }, (_, i) => p.fromBufferAttribute(position, i).toArray().map((n) => n.toFixed(3)).join())
    keys.forEach((key, i) => {
        sums.set(key, (sums.get(key) ?? new THREE.Vector3()).add(p.fromBufferAttribute(normal, i)))
    })
    keys.forEach((key, i) => {
        p.copy(sums.get(key)!).normalize()
        normal.setXYZ(i, p.x, p.y, p.z)
    })
    return geometry
}

/** Bumps of a given size at a point on the boulder, -0.5..0.5. */
const lump = ({ x, y, z }: THREE.Vector3, scale: number, shift: number) =>
    (fbm2(x * scale + shift, y * scale + shift + z * scale * 0.7, 4) + fbm2(z * scale + shift + 7, x * scale * 0.7 - y * scale + shift, 4)) / 2 - 0.5

/** A lumpy, cratered boulder of radius about 1. */
function boulder(seed: number, detail: number) {
    const random = seeded(seed)
    const stretch = new THREE.Vector3(1.18, 0.78 + random() * 0.2, 0.86 + random() * 0.2)
    const pits = Array.from({ length: 15 }, () => ({ dir: direction(random).normalize(), r: 0.14 + Math.pow(random(), 2) * 0.42 }))
    return smooth(reshape(new THREE.IcosahedronGeometry(1, detail), (p) => {
        p.normalize()
        const height = 1 + lump(p, 1.3, seed) * 0.95 + lump(p, 4.5, seed + 20) * 0.2
        const dug = pits.reduce((sum, { dir, r }) => sum + crater(p.distanceTo(dir) / r, { depth: 0.42, rim: 0.09, width: 0.22 }) * r, 0)
        p.multiplyScalar(height + dug).multiply(stretch)
    }))
}

/** The smaller rocks far behind the ship's own course. */
function drifting(random: () => number, small: boolean): Rock[] {
    const span = COURSE.to - COURSE.from
    return Array.from({ length: Math.round((small ? 15 : 30) * span) }, () => {
        const near = 0.25 + random() * 0.45
        return { at: COURSE.from - 0.04 + random() * (span - 0.18), y: random() * 2.1 - 1.05, size: 0.008 + Math.pow(random(), 3) * 0.045, near }
    }).filter(staysClear)
}

/** The belt between Earth and Moon: the hazards on the ship's course, and smaller rocks far behind. */
export function createAsteroids(small: boolean) {
    const group = new THREE.Group()
    const grain = groundTexture(16, 0.9)
    const stone = new THREE.MeshStandardMaterial({ color: "#a3988c", roughness: 0.96, map: grain, bumpMap: grain, bumpScale: 3, envMapIntensity: 0.35, fog: false })
    const shapes = [3, 8, 15].map((seed) => boulder(seed, small ? 14 : 22))
    const random = seeded(52)
    const rocks = [...HAZARDS, ...drifting(random, small)].map((rock, i) => {
        const mesh = new THREE.Mesh(shapes[i % shapes.length], stone)
        mesh.rotation.set(random() * 6, random() * 6, random() * 6)
        group.add(mesh)
        return { rock, mesh, spin: direction(random).multiplyScalar(0.5), start: mesh.rotation.clone() }
    })
    return {
        group,
        update({ at: clock, time, view }: Moment) {
            group.visible = clock > COURSE.from - 0.6 && clock < COURSE.to + 0.2
            if (!group.visible) return
            for (const { rock, mesh, spin, start } of rocks) {
                const { x, size } = rockAt(rock, clock, view.tall)
                mesh.visible = Math.abs(x) < 1.6
                if (!mesh.visible) continue
                const reach = view.place(mesh.position, [x, rock.y], view.shot.dist / rock.near)
                // The far ones dwindle away as the ship leaves the belt for the Moon.
                mesh.scale.setScalar(size * reach * (rock.near < 1 ? 1 - ramp(clock, COURSE.to - 0.32, COURSE.to + 0.08) : 1))
                const turn = time + clock * 7
                mesh.rotation.set(start.x + spin.x * turn, start.y + spin.y * turn, start.z + spin.z * turn)
            }
        },
    }
}
