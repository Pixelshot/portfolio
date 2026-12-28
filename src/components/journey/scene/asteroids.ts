import * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import { comesIn, COURSE, HAZARDS, rockAt, staysClear, type Rock } from "../course"
import { ball, boulder, randomPoint } from "./boulder"
import { seeded } from "./noise"
import type { Moment } from "./view"

type Spread = readonly [from: number, to: number]

/** The same three stones, with as much detail as their distance asks for. */
function shapes(detail: number) {
    const shape = ball(detail)
    return [3, 8, 15].map((seed) => boulder(shape, seed))
}

/** Small rocks spread over a stretch of the crossing, all further away than the ship. The nearer, the faster they pass. */
const scattered = (random: () => number, count: number, [from, to]: Spread, [far, near]: Spread) =>
    Array.from({ length: Math.round(count) }, (): Rock => {
        const depth = mix(far, near, random())
        return { at: mix(from, to, random()), y: random() * 2.1 - 1.05, size: 0.008 + Math.pow(random(), 3) * 0.045, near: depth }
    }).filter(staysClear)

/** The rocks far behind the ship's own course, and a few quicker ones that lead the way in. */
function drifting(small: boolean) {
    const most = small ? 0.5 : 1, { from, to } = COURSE
    return [
        ...scattered(seeded(52), 16 * most * (to - from), [from - 0.04, to - 0.22], [0.25, 0.7]),
        ...scattered(seeded(9), 32 * most, [from - 0.6, from + 0.7], [0.6, 0.95]),
    ]
}

/** The belt between Earth and Moon: the hazards on the ship's course, and smaller rocks far behind. */
export function createAsteroids(small: boolean, materials: readonly THREE.Material[]) {
    const group = new THREE.Group()
    // Only the hazards come close enough to show every crater.
    const close = shapes(small ? 28 : 36), far = shapes(12)
    const random = seeded(52)
    const rocks = [...HAZARDS, ...drifting(small)].map((rock, i) => {
        const mesh = new THREE.Mesh((rock.near < 1 ? far : close)[i % 3], materials[i % 3])
        mesh.rotation.set(random() * 6, random() * 6, random() * 6)
        group.add(mesh)
        return { rock, mesh, spin: randomPoint(random).multiplyScalar(0.5), start: mesh.rotation.clone() }
    })
    return {
        group,
        update({ at: clock, time, view }: Moment) {
            group.visible = clock < COURSE.to + 0.2
            if (!group.visible) return
            for (const { rock, mesh, spin, start } of rocks) {
                const { x, size } = rockAt(rock, clock, view.tall)
                mesh.visible = Math.abs(x) < 1.6 && comesIn(rock, view.tall)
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
