import { clamp } from "@/lib/math"
import { CHAPTERS, chapterStart, moonClock } from "./chapters"
import { CHANGES, MOVING } from "./pace"

/**
 * The clock that everything on screen shows. It follows the scroll, but from the first project to the landing it has a top
 * speed. On a touch screen quick flicks add up, each one carrying further than the last. Without a limit the same stretch
 * plays calmly once and rushes by the next time.
 */

/** The most frames a second. The ship then takes about two and a half seconds from one project's lane to the next. Play flies at it too. */
export const TOP_SPEED = 0.3
/** How far it trails, in ms: just enough for a coarse mouse wheel, and softer where the speed is limited. */
const TRAIL = { free: 110, calm: 200 }
/** How long it takes to change speed, in ms. */
const SOFTEN = 90
/** A step this big between two pictures is no scrolling but a leap: a menu link, or the End key. That goes straight there. */
const LEAP = 0.3
/** When the scrolling stops, the flight still finishes the last stretch if it is shorter than this. */
const NEARLY = 0.3
/** How far it glides on when it has to stop. */
const GLIDE = 0.1

/** A change of screenshots this close to its start or end already shows a clear picture. */
const UNCLEAR = 0.12
/** How long the scrolling has to have stopped, in ms, before the flight stops too, and before it finishes a change by itself. */
const STILL = { stops: 160, finishes: 450 }

const CALM_FROM = chapterStart("space")

/** Where the flight can come to rest: from a card standing still until it leaves, and at the landing. */
const RESTS = CHAPTERS.flatMap(({ id, start, frames, length }) => {
    if (id === "moon") return [{ from: moonClock(1.5), to: start + length }]
    return id === "space" ? frames.map((frame) => ({ from: start + frame.start + MOVING, to: start + frame.start + frame.length - MOVING })) : []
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

/** Closes in on the goal, faster the further it is. */
const chase = (shown: number, goal: number, dt: number) => shown + (goal - shown) * (1 - Math.exp(-dt / TRAIL.free))

/** The same, but never above the top speed, and changing speed softly. */
function createCruise() {
    let speed = 0
    return {
        stop: () => { speed = 0 },
        step(shown: number, goal: number, dt: number) {
            const wanted = clamp((goal - shown) / (TRAIL.calm / 1000), -TOP_SPEED, TOP_SPEED)
            speed += (wanted - speed) * (1 - Math.exp(-dt / SOFTEN))
            const next = shown + (speed * dt) / 1000
            return goal > shown ? Math.min(goal, next) : Math.max(goal, next)
        },
    }
}

export function createFollower() {
    const cruise = createCruise()
    let shown = 0, goal = 0, way = 1, leaping = false
    const isFree = () => leaping || Math.min(shown, goal) < CALM_FROM
    return {
        /** One picture further, `dt` ms after the last, with the page scrolled to `clock`. */
        step(clock: number, dt: number) {
            if (Math.abs(clock - goal) > LEAP) leaping = true
            if (clock !== goal) way = Math.sign(clock - goal)
            goal = clock
            shown = isFree() ? chase(shown, goal, dt) : cruise.step(shown, goal, dt)
            if (Math.abs(goal - shown) < 0.0004) shown = goal
            if (Math.abs(goal - shown) < 0.03) leaping = false
            return shown
        },
        /** The scrolling stopped `still` ms ago. Tells where the page belongs, if not where it is. */
        settle(still: number) {
            if (isFree()) return null
            let place: number | null = null
            if (still > STILL.stops && Math.abs(goal - shown) > NEARLY) place = restingPlace(shown, goal)
            else if (still > STILL.finishes && goal === shown) place = finishedChange(shown, way)
            return place === null ? null : goal = place
        },
        /** Straight to `clock`, with nothing to see. */
        cut(clock: number) {
            leaping = false
            cruise.stop()
            return shown = goal = clock
        },
    }
}
