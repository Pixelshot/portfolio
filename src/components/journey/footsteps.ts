import { ease, mix, ramp } from "@/lib/math"
import { between, EXIT, LANDS, LEAP, liftAt, type Place, type Point, type Pose } from "./stroll"

/** Where the astronaut's boots are at each moment of the way out in `stroll.ts`. They are placed first, and the legs bend to reach them. */

/** When a foot is on the ground, and the moment the body passes over it. */
type Stand = { from: number; to: number; over: number }
/** Both feet stand still in the hatch until they hop off. From the landing on, the feet take turns. */
const STANDS: Record<"left" | "right", readonly Stand[]> = {
    left: [
        { from: -1, to: 0.1, over: EXIT }, { from: 0.4, to: 0.49, over: 0.45 }, { from: 0.895, to: 2, over: 1 },
    ],
    right: [
        { from: -1, to: 0.09, over: EXIT }, { from: 0.406, to: 0.474, over: 0.42 },
        { from: 0.675, to: 0.75, over: 0.712 }, { from: 0.975, to: 2, over: 1 },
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
    const flat = from + (to - from) * 0.35, lands = Math.min(flat, from + 0.022), leaves = Math.max(flat, to - 0.034)
    return TOES.lands * (1 - ramp(walk, from, lands)) + TOES.leaves * ramp(walk, leaves, to)
}

/** Tilted, a boot stands on its heel or toes, so its middle is higher. */
const onEdge = (pitch: number, size: number) => Math.abs(Math.sin(pitch)) * 0.15 * size

/** The higher of two heights, with the corner between them rounded off by `soft`. */
const higher = (a: number, b: number, soft: number) => (a + b + Math.hypot(a - b, soft)) / 2

/** How much further than the ground asks for the legs open in the air: first behind, then ahead. */
const STRIDE = 0.17
/** Out of the hatch both legs hang down together instead, one a little ahead of the other. */
const HANGS = 0.07
/** How far the feet are drawn up in the air. */
const TUCK = 0.16

/** A spot as the astronaut has it: how far to their side, and how far ahead of them. */
function seenFrom({ x, z, heading }: Pose, spot: Place) {
    const dx = spot.x - x, dz = spot.z - z, sin = Math.sin(heading), cos = Math.cos(heading)
    return { aside: dx * cos - dz * sin, ahead: dx * sin + dz * cos }
}

/**
 * The way of a foot through the air, as the astronaut has it. So each foot stays on its own side when the body turns, and the feet never
 * cross. From the body the ground moves back, so a foot that leaves it or lands on it does too.
 */
function passing(walk: number, [last, next]: readonly [Stand, Stand], [from, to]: readonly [Place, Place], poseAt: Walker["poseAt"]) {
    const seen = (axis: "aside" | "ahead", at: number, spot: Place): Point => {
        const step = 0.004, value = (t: number) => seenFrom(poseAt(t), spot)[axis]
        return [at, value(at), (value(at + step) - value(at - step)) / (2 * step)]
    }
    const way = (axis: "aside" | "ahead") => between(seen(axis, last.to, from), seen(axis, next.from, to), walk)
    return { aside: way("aside"), ahead: way("ahead") }
}

/** A foot in the air on its way from one stand to the next. It stays behind at first, swings through under the body, and reaches ahead. */
function swing(walk: number, stands: readonly [Stand, Stand], side: Side, walker: Walker) {
    const [last, next] = stands, { poseAt, heightAt, sill } = walker, from = spotOf(last, side, walker), to = spotOf(next, side, walker)
    const pose = poseAt(walk), part = (walk - last.to) / (next.from - last.to), high = Math.sin(part * Math.PI)
    const { aside, ahead } = passing(walk, stands, [from, to], poseAt)
    const apart = last.to <= LEAP.from ? side * HANGS - 0.1 : -STRIDE * Math.sin(part * 2 * Math.PI), open = ahead + apart * pose.size * high
    // It hangs from the body with the knee drawn up, and never touches the ground on the way.
    const hanging = heightAt(pose.x, pose.z) + liftAt(walk, sill) - LANDS * part + TUCK * high * pose.size
    const pitch = mix(TOES.leaves, TOES.lands, ease(part)), floor = mix(from.floor, to.floor, ramp(part, 0.25, 0.45))
    // In the air the boots point the way the body does.
    const turned = (from.heading - poseAt(last.to).heading) * (1 - ramp(part, 0, 0.4)) + (to.heading - poseAt(next.from).heading) * ramp(part, 0.6, 1)
    return {
        x: pose.x + Math.cos(pose.heading) * aside + Math.sin(pose.heading) * open,
        z: pose.z - Math.sin(pose.heading) * aside + Math.cos(pose.heading) * open,
        y: higher(hanging, floor + 0.08 * high, 0.1 * high) + onEdge(pitch, pose.size), heading: pose.heading + turned, pitch,
    }
}

/** Where one boot is. On the ground it stays exactly where it came down, and the body moves on over it. */
export function footAt(walk: number, side: Side, walker: Walker) {
    const stands = STANDS[side < 0 ? "right" : "left"], i = stands.findLastIndex(({ from }) => walk >= from), stand = stands[i]
    if (walk > stand.to) return swing(walk, [stand, stands[i + 1]], side, walker)
    const { floor, ...spot } = spotOf(stand, side, walker), pitch = pitchOn(stand, walk)
    return { ...spot, y: floor + onEdge(pitch, walker.poseAt(walk).size), pitch }
}
