import { ease, mix, ramp, track } from "@/lib/math"

/** The hatch, in stack heights, and half its width as an angle around the hull. It faces the way the ship lands: +z. */
export const HATCH = { sill: 8.02, top: 9.44, half: 0.56 }

type Place = { x: number; z: number }
/** The astronaut at one moment: where they are, which way they face, and how big they are. */
export type Pose = Place & { heading: number; size: number }

/**
 * The astronaut's way out, from `EXIT` to 1. One calm step to the edge of the open hatch, a bend of that knee while the other leg
 * reaches out, a slow drop to the ground, then a lope to their spot. That is how most of the Apollo crews got around: push off with one foot, float ahead, land on the other. Never both feet at once, as that
 * looks like jumping on the spot. A step takes about a second. Quicker looks funny, and much lower looks like no Moon at all.
 */

export const EXIT = -0.19

/** When both feet are off the ground, and how far the body then rises above a straight line. In between, one leg carries it. */
const FLOATS = [{ from: 0.17, to: 0.4, rise: 0.33 }, { from: 0.49, to: 0.675, rise: 0.45 }, { from: 0.75, to: 0.895, rise: 0.29 }]
/** How low the body is as a foot comes down in front of it. */
const LANDS = -0.05
/** How far the knee bends at the edge of the hatch, and how much of that is left as the foot lets go of it. */
const EDGE = { bends: -0.11, leaves: -0.04 }

/** When each foot is on the ground, and the moment the body passes over it. `reached` is when a foot that has far to go is already out in front. The right one steps to the edge, the left one leads on the way down, then they take turns. */
type Stand = { from: number; to: number; over: number; reached?: number }
const STANDS: Record<"left" | "right", readonly Stand[]> = {
    left: [
        { from: -1, to: 0.045, over: EXIT }, { from: 0.4, to: 0.49, over: 0.445, reached: 0.19 }, { from: 0.895, to: 2, over: 1 },
    ],
    right: [
        { from: -1, to: -0.135, over: EXIT }, { from: -0.015, to: 0.17, over: 0.1 },
        { from: 0.42, to: 0.462, over: 0.4 }, { from: 0.675, to: 0.75, over: 0.712 }, { from: 0.975, to: 2, over: 1 },
    ],
}

/** A value at a moment, and how fast it changes there. */
type Point = readonly [at: number, value: number, speed: number]

/** The smoothest way from one point to the next. Between the ends of a throw it is exactly the arc that a thrown thing makes. */
function between([t0, a, v0]: Point, [t1, b, v1]: Point, t: number) {
    const span = t1 - t0, u = (t - t0) / span, back = 1 - u
    return back * back * ((1 + 2 * u) * a + u * span * v0) + u * u * ((3 - 2 * u) * b - back * span * v1)
}

/** Goes from point to point, and stays at the last one. */
function through(points: readonly Point[], t: number) {
    const next = points.findIndex(([at]) => at > t)
    return next < 0 ? points[points.length - 1][1] : between(points[next - 1], points[next], t)
}

/** The body's height at each start and end of a float. It leaves and lands at the speed of the throw, so the knees give way just as much. */
const heights = (sill: number): Point[] => [
    [EXIT, sill, 0], [-0.02, sill - 0.02, 0], [0.1, sill + EDGE.bends, 0],
    ...FLOATS.flatMap(({ from, to, rise }, i): Point[] => {
        const start = i ? 0 : sill + EDGE.leaves, falls = LANDS - start, span = to - from
        return [[from, start, (falls + 4 * rise) / span], [to, LANDS, (falls - 4 * rise) / span]]
    }),
    [1, 0, 0],
]

const liftAt = (walk: number, sill: number) => through(heights(sill), walk)

const LANDING = { x: -0.12, z: 1.5 }

/** Where the body is on its way to `spot`, and how it faces. */
export function strollAt(walk: number, sill: number, spot: Place) {
    const middle = { x: mix(LANDING.x, spot.x, 0.52), z: mix(LANDING.z, spot.z, 0.52) }
    // One flowing line through all of it: the body never stops or changes speed at once between two steps.
    const along = (axis: keyof Place, start: number, hatch: number) =>
        track([[EXIT, start], [0.1, hatch], [0.445, LANDING[axis]], [0.712, middle[axis]], [1, spot[axis]]], walk)
    return {
        x: along("x", 0, 0),
        z: along("z", -0.06, 0.42),
        lift: liftAt(walk, sill),
        /** The cabin is small, so the figure starts small and reaches full size on the way to the camera. */
        size: mix(0.64, 0.92, ramp(walk, 0.14, 0.9)),
        /** The way to the spot, which is where a loping person looks. They turn to it in the air (`turn` 1), and to the visitor with the last steps. */
        way: Math.atan2(spot.x - LANDING.x, spot.z - LANDING.z),
        turn: 0.7 * ramp(walk, 0.2, 0.4) + 0.3 * ramp(walk, 0.49, 0.66),
        face: ramp(walk, 0.76, 0.98),
        /** 1 while loping: leaning into it, with the arms out for balance. On the way down already a good part of that. */
        going: (0.65 * ramp(walk, 0.06, 0.24) + 0.35 * ramp(walk, 0.36, 0.5)) * (1 - ramp(walk, 0.84, 0.99)),
    }
}

type Walker = { poseAt: (walk: number) => Pose; heightAt: (x: number, z: number) => number; sill: number }
type Side = -1 | 1

/** How far to the side of the body's middle a foot belongs, in the world. */
const aside = (side: Side, { heading, size }: Pose): Place => ({ x: Math.cos(heading) * side * 0.13 * size, z: -Math.sin(heading) * side * 0.13 * size })

/** The spot that a foot stands on: right under the body as it passes, a little to the side. Before the jump that is the floor of the ship. */
function spotOf({ over, to }: Stand, side: Side, { poseAt, heightAt, sill }: Walker) {
    const pose = poseAt(over), off = aside(side, pose), spot = { x: pose.x + off.x, z: pose.z + off.z }
    return { ...spot, heading: pose.heading, floor: heightAt(spot.x, spot.z) + (to < 0.2 ? sill : 0) }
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
/** How far ahead of the body the first foot is as they step out of the hatch. */
const REACH = 0.42

/** A foot in the air on its way from one stand to the next. It stays behind at first, swings through under the body, and reaches ahead. */
function swing(walk: number, [last, next]: readonly [Stand, Stand], side: Side, walker: Walker) {
    const from = spotOf(last, side, walker), to = spotOf(next, side, walker), { poseAt, heightAt, sill } = walker
    const pose = poseAt(walk), part = (walk - last.to) / (next.from - last.to), high = Math.sin(part * Math.PI)
    // Seen from the body the ground moves back, so a foot that leaves it or lands on it does too.
    const seen = (axis: keyof Place, at: number, spot: Place): Point => {
        const step = 0.004, speed = (poseAt(at + step)[axis] - poseAt(at - step)[axis]) / (2 * step)
        return [at, spot[axis] - poseAt(at)[axis], -speed]
    }
    const open = (next.reached ? 0 : STRIDE) * pose.size * -Math.sin(part * 2 * Math.PI) * high, facing = { x: Math.sin(pose.heading), z: Math.cos(pose.heading) }
    const out = (axis: keyof Place): Point[] => next.reached ? [[next.reached, aside(side, pose)[axis] + REACH * pose.size * facing[axis], 0]] : []
    const along = (axis: keyof Place) => pose[axis] + through([seen(axis, last.to, from), ...out(axis), seen(axis, next.from, to)], walk) + open * facing[axis]
    // It hangs from the body with the knee drawn up, and never touches the ground on the way.
    const hanging = heightAt(pose.x, pose.z) + liftAt(walk, sill) - LANDS * part + 0.1 * high * pose.size
    const pitch = mix(TOES.leaves, TOES.lands, ramp(walk, last.to, next.reached ?? next.from)), floor = mix(from.floor, to.floor, ramp(part, 0.25, 0.45))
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
