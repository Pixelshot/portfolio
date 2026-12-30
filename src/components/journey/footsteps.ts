import { ease, mix, ramp } from "@/lib/math"
import { between, EXIT, LANDS, LEAP, liftAt, type Place, type Point, type Pose } from "./stroll"

/** Where the astronaut's boots are at each moment of the way out in `stroll.ts`. They are placed first, and the legs bend to reach them. */

/**
 * When a foot is on the ground, and the moment the body passes over it.
 * `reach` is how far a foot is held ahead on the way there, or behind when negative, so that the legs split on the long way down.
 */
type Stand = { from: number; to: number; over: number; reach?: number }
/** The left foot leads out of the hatch, then they take turns. */
const STANDS: Record<"left" | "right", readonly Stand[]> = {
    left: [
        { from: -1, to: -0.2, over: EXIT }, { from: -0.07, to: 0.072, over: 0.01 },
        { from: 0.4, to: 0.49, over: 0.445, reach: 0.3 }, { from: 0.895, to: 2, over: 1 },
    ],
    right: [
        { from: -1, to: -0.06, over: EXIT }, { from: 0.025, to: 0.1, over: 0.055 },
        { from: 0.42, to: 0.462, over: 0.4, reach: -0.42 }, { from: 0.675, to: 0.75, over: 0.712 }, { from: 0.975, to: 2, over: 1 },
    ],
}

type Walker = { poseAt: (walk: number) => Pose; heightAt: (x: number, z: number) => number; sill: number }
type Side = -1 | 1

/** The spot that a foot stands on: right under the body as it passes, a little to the side. Before the leap that is the floor of the ship. */
function spotOf({ over, to }: Stand, side: Side, { poseAt, heightAt, sill }: Walker) {
    const { x, z, heading, size } = poseAt(over), aside = side * 0.13 * size
    const spot = { x: x + Math.cos(heading) * aside, z: z - Math.sin(heading) * aside }
    return { ...spot, heading, floor: heightAt(spot.x, spot.z) + (to <= LEAP.from ? sill : 0) }
}

/** How far the toes point down as the foot leaves, and up as it comes down. */
const TOES = { leaves: 0.6, lands: -0.22 }

/** Heel first, then flat, and off over the toes. */
function pitchOn({ from, to }: Stand, walk: number) {
    const flat = from + (to - from) * 0.35, lands = Math.min(flat, from + 0.022), leaves = Math.max(flat, to - 0.045)
    return TOES.lands * (1 - ramp(walk, from, lands)) + TOES.leaves * ramp(walk, leaves, to)
}

/** Tilted, a boot stands on its heel or toes, so its middle is higher. */
const onEdge = (pitch: number, size: number) => Math.abs(Math.sin(pitch)) * 0.15 * size

/** The higher of two heights, with the corner between them rounded off by `soft`. */
const higher = (a: number, b: number, soft: number) => (a + b + Math.hypot(a - b, soft)) / 2

/** How much further than the ground asks for the legs open in the air: first behind, then ahead. */
const STRIDE = 0.17

/** How far a foot in the air is held ahead of where the ground asks for it, or behind, `part` of the way to its next stand. */
function openedBy({ reach }: Stand, part: number) {
    const high = Math.sin(part * Math.PI)
    return (reach === undefined ? STRIDE * -Math.sin(part * 2 * Math.PI) : reach * high) * high
}

/** A foot in the air on its way from one stand to the next. It stays behind at first, swings through under the body, and reaches ahead. */
function swing(walk: number, [last, next]: readonly [Stand, Stand], side: Side, walker: Walker) {
    const from = spotOf(last, side, walker), to = spotOf(next, side, walker), { poseAt, heightAt, sill } = walker
    const pose = poseAt(walk), part = (walk - last.to) / (next.from - last.to), high = Math.sin(part * Math.PI)
    // Seen from the body the ground moves back, so a foot that leaves it or lands on it does too.
    const seen = (axis: keyof Place, at: number, spot: Place): Point => {
        const step = 0.004, speed = (poseAt(at + step)[axis] - poseAt(at - step)[axis]) / (2 * step)
        return [at, spot[axis] - poseAt(at)[axis], -speed]
    }
    const open = openedBy(next, part) * pose.size, facing = { x: Math.sin(pose.heading), z: Math.cos(pose.heading) }
    const along = (axis: keyof Place) => pose[axis] + between(seen(axis, last.to, from), seen(axis, next.from, to), walk) + open * facing[axis]
    // It hangs from the body with the knee drawn up, and never touches the ground on the way.
    const hanging = heightAt(pose.x, pose.z) + liftAt(walk, sill) - LANDS * part + 0.1 * high * pose.size
    const pitch = mix(TOES.leaves, TOES.lands, ease(part)), floor = mix(from.floor, to.floor, ramp(part, 0.25, 0.45))
    return {
        x: along("x"), z: along("z"), y: higher(hanging, floor + 0.08 * high, 0.1 * high) + onEdge(pitch, pose.size),
        heading: mix(from.heading, to.heading, ease(part)), pitch,
    }
}

/** Where one boot is. On the ground it stays exactly where it came down, and the body moves on over it. */
export function footAt(walk: number, side: Side, walker: Walker) {
    const stands = STANDS[side < 0 ? "right" : "left"], i = stands.findLastIndex(({ from }) => walk >= from), stand = stands[i]
    if (walk > stand.to) return swing(walk, [stand, stands[i + 1]], side, walker)
    const { floor, ...spot } = spotOf(stand, side, walker), pitch = pitchOn(stand, walk)
    return { ...spot, y: floor + onEdge(pitch, walker.poseAt(walk).size), pitch }
}
