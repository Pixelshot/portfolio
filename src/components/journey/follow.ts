import { clamp, mix, ramp } from "@/lib/math"
import { CHAPTERS, chapterStart, LAST_OF_CLIMB, moonClock } from "./chapters"
import { clockOf, evenTime } from "./evenPace"
import { CHANGES, MOVING } from "./pace"

/**
 * The clock that everything on screen shows. It follows the scroll, forward and back, but never above a top speed. On a touch
 * screen quick flicks add up, each one carrying further than the last. Without a limit the same stretch plays calmly once and
 * rushes by the next time. There is no way around the limit: whatever has to go further flies there, see `trip.ts`.
 */

/** The most frames a second. The ship then takes about two and a half seconds from one project's lane to the next. Play flies at it too. */
export const TOP_SPEED = 0.3
/** The same for the launch and the climb, where a frame takes a quarter of the scrolling. Only hard flicks get there. */
const CLIMB_SPEED = 1.6
/** How far it trails, in ms: just enough for a coarse mouse wheel, and softer from the first project on. */
const TRAIL = { climb: 110, calm: 200 }
/** How long it takes to change speed, in ms. */
const SOFTEN = 90
/** When the scrolling stops, the flight still finishes the last stretch if it is shorter than this. */
const NEARLY = 0.3
/** How far it glides on when it has to stop. */
const GLIDE = 0.1

/** A change of screenshots this close to its start or end already shows a clear picture. */
const UNCLEAR = 0.12
/** How long the scrolling has to have stopped, in ms, before the flight stops too, before it finishes a change by itself, and before it is over. */
const STILL = { stops: 160, finishes: 450, over: 1000 }

const CALM_FROM = chapterStart("space")
/** How hard it brakes on its way there: the most frames a second it may be above the top speed, for every frame still to go. */
const BRAKE = 2.4
const BRAKES_FROM = CALM_FROM - LAST_OF_CLIMB.length
/** The most frames a second. It comes down in time for the first project, or the flight would arrive with a jolt. */
const speedLimit = (even: number) => Math.min(CLIMB_SPEED, TOP_SPEED + BRAKE * Math.max(0, evenTime(CALM_FROM) - even))
/** How far it trails on the way there. */
const trailAt = (shown: number) => mix(TRAIL.climb, TRAIL.calm, ramp(shown, BRAKES_FROM, CALM_FROM))

/** The part of a frame of the launch and the climb in which its words stand still: see `jr-fade` in journey.css. */
const READABLE = { from: 0.3, to: 0.7 }
/** Where the flight can come to rest: while words or a card stand still, and at the landing. */
const RESTS = CHAPTERS.flatMap(({ id, start, frames, length }) => {
    if (id === "moon") return [{ from: moonClock(1.5), to: start + length }]
    return frames.map((frame) => {
        const at = start + frame.start
        if (id === "space") return { from: at + MOVING, to: at + frame.length - MOVING }
        return { from: at + frame.length * READABLE.from, to: at + frame.length * READABLE.to }
    })
})

/** Where to stop when the scrolling has stopped but the flight is still at `shown`, on its way to `goal`. */
export function restingPlace(shown: number, goal: number) {
    const onward = shown + Math.sign(goal - shown) * GLIDE
    if (RESTS.some(({ from, to }) => shown >= from && shown <= to)) return onward
    if (goal > shown) return Math.min(goal, RESTS.find(({ from }) => from > shown)?.from ?? goal)
    return Math.max(goal, RESTS.findLast(({ to }) => to < shown)?.to ?? goal)
}

/** Halfway a change neither screenshot is easy to see. Where to go on to when the page has stopped there, `way` being forward or back. */
function finishedChange(clock: number, way: number) {
    const at = clock - CALM_FROM, change = CHANGES.find(({ from, to }) => at > from + UNCLEAR && at < to - UNCLEAR)
    return change ? CALM_FROM + (way < 0 ? change.from : change.to) : null
}

export function createFollower() {
    let shown = 0, goal = 0, speed = 0, way = 1
    const isBehind = (still: number) => still > STILL.stops && Math.abs(goal - shown) > NEARLY
    return {
        /** One picture further, `dt` ms after the last, with the page scrolled to `clock`. Counted in even time, and changing speed softly. */
        step(clock: number, dt: number) {
            if (clock !== goal) way = Math.sign(clock - goal)
            goal = clock
            const from = evenTime(shown), to = evenTime(goal), limit = speedLimit(from)
            speed += (clamp(((to - from) * 1000) / trailAt(shown), -limit, limit) - speed) * (1 - Math.exp(-dt / SOFTEN))
            const next = from + (speed * dt) / 1000
            shown = clockOf(goal > shown ? Math.min(to, next) : Math.max(to, next))
            if (Math.abs(goal - shown) < 0.0004) shown = goal
            return shown
        },
        /** Where the page is, if it stopped `still` ms ago and the flight is still far from there. */
        leftBehind: (still: number) => (isBehind(still) ? goal : null),
        /** Whether it is where the page is, and the scrolling is really over. */
        hasArrived: (still: number) => still > STILL.over && goal === shown,
        /** The scrolling stopped `still` ms ago. Tells where the page belongs, if not where it is. */
        settle(still: number) {
            let place: number | null = null
            if (isBehind(still)) place = restingPlace(shown, goal)
            else if (still > STILL.finishes && goal === shown) place = finishedChange(shown, way)
            return place === null ? null : goal = place
        },
        /** Straight to `clock`, with nothing to see. */
        cut(clock: number) {
            speed = 0
            return shown = goal = clock
        },
    }
}
