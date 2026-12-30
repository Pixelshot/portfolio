import { mix, ramp, track, type Key } from "@/lib/math"
import { chapterStart, moonClock } from "./chapters"
import { CARDS } from "./pace"

/**
 * The crossing's slalom. While a project holds the screen the ship runs along a clear lane above
 * or below it; as the next project slides in, a rock blocks that lane and the ship arcs across to
 * the other one. Positions are on screen, -1..1 from the centre, so they fit any window.
 * It all follows from the list of projects: one more project is one more lane, turn and set of rocks.
 */
const START = chapterStart("space")
export const COURSE = { from: START + 0.76, to: moonClock(0.42) }

/** Half screen widths of scenery that pass the ship in one frame of scrolling. */
const SPEED = { wide: 1.6, tall: 3 }
/** How far ahead the ship seems to fly meanwhile. The faster, the less it tips its nose to change lanes. */
const AHEAD = { wide: 2.4, tall: 4.4 }
const LANE = { wide: { top: 0.7, bottom: -0.8 }, tall: { top: 0.76, bottom: -0.74 } }

/** The lane a project leaves free: the first flies over, the next under, and so on. */
export const laneOf = (stop: number): "top" | "bottom" => (stop % 2 === 0 ? "top" : "bottom")

/** The ship is in its lane this long after a card starts to come in, and until this long before it is gone. */
const HOLD = { after: 0.24, before: 0.24 }
/** The clock at which the ship reaches each project's lane and leaves it again. */
const STOPS = CARDS.map(({ start, length }) => ({ from: START + start + HOLD.after, to: START + start + length - HOLD.before }))

/** When the ship is changing lanes: into the first, between projects, and out toward the Moon. */
export const CROSSINGS: readonly (readonly [from: number, to: number])[] = [
    [COURSE.from, STOPS[0].from],
    ...STOPS.map(({ to }, i) => [to, STOPS[i + 1]?.from ?? moonClock(0.3)] as const),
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

/** The picture: whether it is taller than it is wide, and the part of its height that the browser's bars never cover. */
export type Screen = { tall: boolean; visible: number }

const shapeOf = ({ tall }: Screen) => (tall ? "tall" : "wide")

/** Lifts what flies low, so that the bottom lane is as far above the browser's bars as it is above the edge without them. */
function aboveBars(y: number, screen: Screen) {
    const { bottom } = LANE[shapeOf(screen)]
    return y < 0 ? y + (y / bottom) * (1 - bottom) * (1 - screen.visible) : y
}

export function shipAt(clock: number, screen: Screen) {
    const shape = shapeOf(screen), y = track(Y[shape], clock)
    // It sets off from where the climb left it.
    return { x: track(X[shape], clock), y: mix(y, aboveBars(y, screen), ramp(clock, COURSE.from, STOPS[0].from)) }
}

/** The way the nose points, in radians up from level: the climb rate against the speed ahead. */
export function headingAt(clock: number, screen: Screen, aspect: number) {
    const step = 0.03, before = shipAt(clock - step, screen), after = shipAt(clock + step, screen)
    const up = (after.y - before.y) / (2 * step), ahead = (after.x - before.x) / (2 * step) + AHEAD[shapeOf(screen)]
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

/** The rocks around each turn, timed from the moment it begins. The first one sits in the lane being left. */
const TURNS = {
    top: [{ at: 0.48, y: 0.72, size: 0.2 }, { at: 0.73, y: 0.12, size: 0.1 }, { at: -0.04, y: -0.62, size: 0.13 }],
    bottom: [{ at: 0.48, y: -0.78, size: 0.22 }, { at: 0.74, y: -0.1, size: 0.12 }, { at: -0.04, y: 0.62, size: 0.1 }],
}
export const HAZARDS: readonly Rock[] = [
    ...STOPS.slice(0, -1).flatMap(({ to }, i) => TURNS[laneOf(i)].map(({ at, y, size }) => ({ at: to + at, y, size: size * (i % 4 > 1 ? 1.15 : 1), near: 1 }))),
    // One last rock on the way out, on the side the ship is not coming from.
    { at: moonClock(0.02), y: laneOf(STOPS.length - 1) === "top" ? -0.6 : 0.6, size: 0.16, near: 1 },
]

/** Where a rock is on screen, and how big. A narrow window gets smaller rocks, arriving a touch later. */
export const rockAt = (rock: Rock, clock: number, screen: Screen) => ({
    x: (rock.at + (screen.tall ? 0.08 : 0) - clock) * SPEED[shapeOf(screen)] * rock.near,
    y: aboveBars(rock.y, screen),
    size: rock.size * (screen.tall ? 0.55 : 1),
})

/** As the ship starts to level off into the belt. Only rocks still out of the picture then are there: they fly in from the right. */
const ENTRY = START - 0.1
export const comesIn = (rock: Rock, screen: Screen) => rockAt(rock, ENTRY, screen).x > 1.1

/** Whether a background rock stays visibly clear of the ship for the whole crossing. */
export function staysClear(rock: Rock) {
    for (const [tall, aspect] of [[false, 1.6], [true, 0.5]] as const) {
        const screen = { tall, visible: 1 }
        // Only while it is on screen.
        const reach = 1.6 / (SPEED[shapeOf(screen)] * rock.near)
        for (let clock = Math.max(COURSE.from, rock.at - reach); clock < Math.min(COURSE.to, rock.at + reach); clock += 0.02) {
            const ship = shipAt(clock, screen), { x, y, size } = rockAt(rock, clock, screen)
            if (Math.hypot((x - ship.x) * aspect, y - ship.y) < size + 0.13) return false
        }
    }
    return true
}
