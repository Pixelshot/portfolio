import { track, type Key } from "@/lib/math"

/**
 * The crossing's slalom. While a project holds the screen the ship runs along a clear lane above
 * or below it; as the next project slides in, a rock blocks that lane and the ship arcs across to
 * the other one. Positions are on screen, -1..1 from the centre, so they fit any window.
 */
export const COURSE = { from: 13.74, to: 18.42 }

/** Screen widths of scenery that pass the ship in one frame of scrolling, in -1..1 units. */
const SPEED = 3
const LANE = { wide: { top: 0.7, bottom: -0.8 }, tall: { top: 0.76, bottom: -0.74 } }

/** The lane a project leaves free: the first flies over, the next under, and so on. */
export const laneOf = (stop: number): "top" | "bottom" => (stop % 2 === 0 ? "top" : "bottom")

/** The clock at which each project's frame starts. */
const STOPS = [14, 15, 16, 17]

// Drop back to the left while crossing between lanes, then gain ground along the lane.
const along = (start: number, left: number, right: number, end: number): Key[] => [
    [COURSE.from, start], ...STOPS.flatMap((at): Key[] => [[at + 0.2, left], [at + 0.78, right]]), [18.3, end],
]
const X = { wide: along(-0.12, -0.66, 0.3, 0.1), tall: along(0, -0.45, 0.02, 0) }
const heights = (lane: { top: number; bottom: number }, start: number, end: number): Key[] => [
    [COURSE.from, start],
    ...STOPS.flatMap((at, i): Key[] => [[at + 0.16, lane[laneOf(i)]], [at + 0.82, lane[laneOf(i)]]]),
    [18.3, end],
]
const Y = { wide: heights(LANE.wide, -0.56, 0), tall: heights(LANE.tall, -0.5, 0.1) }

export function shipAt(clock: number, tall: boolean) {
    const shape = tall ? "tall" : "wide"
    return { x: track(X[shape], clock), y: track(Y[shape], clock) }
}

/** The way the nose points, in radians up from level: the climb rate against the speed ahead. */
export function headingAt(clock: number, tall: boolean, aspect: number) {
    const step = 0.03, before = shipAt(clock - step, tall), after = shipAt(clock + step, tall)
    const up = (after.y - before.y) / (2 * step), ahead = (after.x - before.x) / (2 * step) + SPEED * 1.5
    return Math.atan2(up, Math.max(0.8, ahead) * Math.max(aspect, 1)) * 0.95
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
    x: (rock.at + (tall ? 0.08 : 0) - clock) * SPEED * rock.near,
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
