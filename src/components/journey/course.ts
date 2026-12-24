import { mix, track, type Key } from "@/lib/math"

/**
 * The crossing's slalom. While a project holds the screen the ship runs along a clear lane above
 * or below it; as the next project slides in, a rock blocks that lane and the ship arcs across to
 * the other one. Positions are on screen, -1..1 from the centre, so they fit any window.
 */
export const COURSE = { from: 13.74, to: 18.42 }

/** Half screen widths of scenery that pass the ship in one frame of scrolling. */
const SPEED = { wide: 3, tall: 5.4 }
const LANE = { wide: { top: 0.7, bottom: -0.8 }, tall: { top: 0.76, bottom: -0.74 } }

/** The lane a project leaves free: the first flies over, the next under, and so on. */
export const laneOf = (stop: number): "top" | "bottom" => (stop % 2 === 0 ? "top" : "bottom")

/** The clock at which each project's frame starts, and the part of it when the ship holds its lane. */
const STOPS = [14, 15, 16, 17]
const HOLD = { from: 0.28, to: 0.695 }

/** When the ship is changing lanes: into the first, between projects, and out toward the Moon. */
export const CROSSINGS: readonly (readonly [from: number, to: number])[] = [
    [COURSE.from, STOPS[0] + HOLD.from],
    ...STOPS.map((at, i) => [at + HOLD.to, i < STOPS.length - 1 ? at + 1 + HOLD.from : 18.3] as const),
]

/** One value per lane change, held between them. A long, even glide with soft ends, not a sudden climb. */
const glide = (start: number, holds: readonly (readonly [enter: number, leave: number])[], end: number): Key[] =>
    CROSSINGS.flatMap(([from, to], i): Key[] => {
        const before = i ? holds[i - 1][1] : start, after = i < holds.length ? holds[i][0] : end
        const part = (time: number, way: number): Key => [mix(from, to, time), mix(before, after, way)]
        return [part(0, 0), part(0.24, 0.13), part(0.76, 0.87), part(1, 1)]
    })
// Gain ground while changing lanes, so the climb is spread along the way, then ease back along the lane.
const along = (start: number, left: number, right: number, end: number) => glide(start, STOPS.map(() => [right, left] as const), end)
const X = { wide: along(-0.12, -0.46, 0.4, 0.1), tall: along(0, -0.36, 0.22, 0) }
const heights = (lane: { top: number; bottom: number }, start: number, end: number) =>
    glide(start, STOPS.map((_, i) => [lane[laneOf(i)], lane[laneOf(i)]] as const), end)
const Y = { wide: heights(LANE.wide, -0.56, 0), tall: heights(LANE.tall, -0.5, 0.1) }

export function shipAt(clock: number, tall: boolean) {
    const shape = tall ? "tall" : "wide"
    return { x: track(X[shape], clock), y: track(Y[shape], clock) }
}

/** The way the nose points, in radians up from level: the climb rate against the speed ahead. */
export function headingAt(clock: number, tall: boolean, aspect: number) {
    const step = 0.03, before = shipAt(clock - step, tall), after = shipAt(clock + step, tall)
    const up = (after.y - before.y) / (2 * step), ahead = (after.x - before.x) / (2 * step) + SPEED[tall ? "tall" : "wide"]
    return Math.atan2(up, Math.max(2, ahead) * Math.max(aspect, 0.8))
}

export type Rock = {
    /** The clock at which it passes the middle of the screen, and its height there. */
    at: number; y: number
    /** Radius, as a share of half the screen height. */
    size: number
    /** 1 flies level with the ship; less is further away and slower. */
    near: number
}

/** The rocks that force each turn, placed by hand. The first in each group sits in the ship's lane. */
export const HAZARDS: readonly Rock[] = [
    { at: 15.06, y: 0.72, size: 0.2, near: 1 }, { at: 15.24, y: 0.12, size: 0.1, near: 1 }, { at: 14.68, y: -0.62, size: 0.13, near: 1 },
    { at: 16.06, y: -0.78, size: 0.22, near: 1 }, { at: 16.25, y: -0.1, size: 0.12, near: 1 }, { at: 15.68, y: 0.62, size: 0.1, near: 1 },
    { at: 17.06, y: 0.76, size: 0.24, near: 1 }, { at: 17.26, y: 0.08, size: 0.09, near: 1 }, { at: 16.68, y: -0.6, size: 0.14, near: 1 },
    { at: 18.02, y: 0.6, size: 0.16, near: 1 },
]

/** Where a rock is on screen, and how big. A narrow window gets smaller rocks, arriving a touch later. */
export const rockAt = (rock: Rock, clock: number, tall: boolean) => ({
    x: (rock.at + (tall ? 0.08 : 0) - clock) * SPEED[tall ? "tall" : "wide"] * rock.near,
    size: rock.size * (tall ? 0.55 : 1),
})

/** Whether a background rock stays visibly clear of the ship for the whole crossing. */
export function staysClear(rock: Rock) {
    for (const [tall, aspect] of [[false, 1.6], [true, 0.5]] as const) {
        for (let clock = COURSE.from; clock < COURSE.to; clock += 0.02) {
            const ship = shipAt(clock, tall), { x, size } = rockAt(rock, clock, tall)
            if (Math.hypot((x - ship.x) * aspect, rock.y - ship.y) < size + 0.13) return false
        }
    }
    return true
}
