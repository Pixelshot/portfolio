import { mix, ramp, track } from "@/lib/math"

/** The hatch, in stack heights, and half its width as an angle around the hull. It faces the way the ship lands: +z. */
export const HATCH = { sill: 8.02, top: 9.44, half: 0.56 }

export type Place = { x: number; z: number }
/** The astronaut at one moment: where they are, which way they face, and how big they are. */
export type Pose = Place & { heading: number; size: number }

/**
 * The astronaut's way out, from `EXIT` to 1. They stand still in the open hatch, hop straight off with both feet, land on both, then lope
 * to their spot. That is how most of the Apollo crews got around: push off with one foot, float ahead, land on the other. The lope never
 * has both feet at once, as that looks like jumping on the spot. A leap takes about a second. Quicker looks funny, and much lower looks
 * like no Moon at all.
 */
export const EXIT = -0.25

/** When both feet are off the ground, and how far the body then rises above a straight line. In between, one leg carries it. */
type Float = { from: number; to: number; rise: number }
/** Out of the hatch, and then the ones on the ground. */
export const LEAP: Float = { from: 0.1, to: 0.4, rise: 0.72 }
const LOPES: readonly Float[] = [{ from: 0.49, to: 0.675, rise: 0.45 }, { from: 0.75, to: 0.895, rise: 0.29 }]
/** How low the body is as a foot comes down in front of it. */
export const LANDS = -0.05
/** How low the knees let the body sink after the leap from the hatch: no lower than after the others, or it looks like kneeling. */
const CAUGHT: Point = [0.44, -0.2, 0]
/** How far the knees bend at the edge of the hatch, and how much of that is left as the feet let go of it. */
const EDGE = { bends: -0.12, leaves: -0.03 }

/** A value at a moment, and how fast it changes there. */
export type Point = readonly [at: number, value: number, speed: number]

/** The smoothest way from one point to the next. Between the ends of a throw it is exactly the arc that a thrown thing makes. */
export function between([t0, a, v0]: Point, [t1, b, v1]: Point, t: number) {
    const span = t1 - t0, u = (t - t0) / span, back = 1 - u
    return back * back * ((1 + 2 * u) * a + u * span * v0) + u * u * ((3 - 2 * u) * b - back * span * v1)
}

/** The body's height at the start and end of a float. It leaves and lands at the speed of the throw, so the knees give way just as much. */
function thrown({ from, to, rise }: Float, start: number): Point[] {
    const falls = LANDS - start, span = to - from
    return [[from, start, (falls + 4 * rise) / span], [to, LANDS, (falls - 4 * rise) / span]]
}

/** The body's height all the way, from the floor of the ship to standing on the ground. */
const heights = (sill: number): Point[] => [
    [-0.05, sill, 0], [0.04, sill + EDGE.bends, 0],
    ...thrown(LEAP, sill + EDGE.leaves), CAUGHT,
    ...LOPES.flatMap((float) => thrown(float, 0)),
    [1, 0, 0],
]

export function liftAt(walk: number, sill: number) {
    const points = heights(sill), next = points.findIndex(([at]) => at > walk)
    if (next < 1) return next < 0 ? 0 : sill
    return between(points[next - 1], points[next], walk)
}

/** Where they stand in the open hatch, with the toes at the edge, and how far out they come down: on a straight line to the spot. */
const HATCHWAY = { x: 0, z: 0.26 }
const landingFor = (spot: Place): Place => ({ x: spot.x * 0.5, z: 1.42 })

/** Where the body is on its way to `spot`, and how it faces. */
export function strollAt(walk: number, sill: number, spot: Place) {
    const landing = landingFor(spot), middle = { x: mix(landing.x, spot.x, 0.52), z: mix(landing.z, spot.z, 0.52) }
    // One flowing line through all of it: the body never stops or changes speed at once between two steps.
    const along = (axis: keyof Place, early: number) => track([
        [-0.04, HATCHWAY[axis]], [LEAP.from, HATCHWAY[axis] + early], [0.445, landing[axis]], [0.712, middle[axis]], [1, spot[axis]],
    ], walk)
    return {
        // Straight out first, clear of the door, and only then to the side.
        x: along("x", 0),
        z: along("z", 0.09),
        lift: liftAt(walk, sill),
        /** The cabin is small, so the figure starts small and reaches full size on the way to the camera. */
        size: mix(0.64, 0.92, ramp(walk, 0.14, 0.9)),
        /** They turn the way they go while they float out, and stay that way. With the last steps they turn to the visitor (`face` 1). */
        heading: Math.atan2(spot.x - landing.x, spot.z - landing.z) * 0.85 * ramp(walk, 0.1, 0.38),
        face: ramp(walk, 0.7, 0.99),
        /** The head turns first, and the body follows. */
        looks: ramp(walk, 0.56, 0.8),
        /** 1 while loping: leaning into it, with the arms out for balance. The hatch has no room for that yet. */
        going: ramp(walk, 0.07, 0.2) * (1 - ramp(walk, 0.84, 0.99)),
    }
}
