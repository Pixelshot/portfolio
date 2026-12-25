import { clamp } from "@/lib/math"
import { CHAPTERS, framesIn, PROJECTS, type ChapterId } from "./chapters"

/**
 * How much scrolling each part of the flight takes, counted in frames of scrolling. Most frames take one each, at an even
 * speed. In the crossing the flight slows down while a card stands still to be read, and picks up again as it leaves. It
 * always does so gradually: a sudden change of speed feels like the ship is being thrown forward.
 */

/** Every screenshot after the first gives its project this much more scrolling: about the same time for each. */
const PER_PICTURE = 0.6
/** The scrolling a card with one screenshot takes: .4 to come in, .2 standing still and .4 to go. See `jr-come` in journey.css. */
const CARD = { moving: 0.4, still: 0.2 }

/** How fast the flight goes between two projects, where 1 is the speed of the Moon approach. */
const CROSSING = 0.75
/** The scrolling it takes to change speed, and how long before the card starts to leave that begins. */
const EASE = { over: 0.5, early: 0.15 }
/** How much of the frame is flown, from its middle, shortly after the card starts to leave. The ship changes lanes from there: see HOLD in course.ts. */
const LEAVES = { flown: 0.2, after: 0.1 }

const extraFor = (pictures: number) => PER_PICTURE * Math.max(0, pictures - 1)

/** The scrolling a whole card takes, from the moment it starts to come in until it is gone. */
export const cardLength = (pictures: number) => 2 * CARD.moving + CARD.still + extraFor(pictures)

/** What a smooth change from 0 to 1 adds up to by `t`. */
const eased = (t: number) => t ** 3 - t ** 4 / 2

/** Half a frame, from its middle outward: `slow` at first, then from `from` on speeding up to `fast`. */
function createHalf(slow: number, fast: number, from = 0) {
    const until = from + EASE.over
    /** How much of the frame `scroll` flies through. */
    const flown = (scroll: number) =>
        slow * scroll + (fast - slow) * (EASE.over * eased(clamp((scroll - from) / EASE.over)) + Math.max(0, scroll - until))
    const scrollFor = (part: number) => {
        const top = flown(until)
        if (part >= top) return until + (part - top) / fast
        let low = 0, high = until
        for (let i = 0; i < 30; i++) {
            const middle = (low + high) / 2
            if (flown(middle) < part) low = middle
            else high = middle
        }
        return low
    }
    return { flown, scrollFor, length: scrollFor(0.5) }
}

const EVEN = createHalf(1, 1)
const INTO_CROSSING = createHalf(1, CROSSING)

/** A project's frame. The more screenshots it has, the longer the flight stays slow. */
function projectFrame(pictures: number, last: boolean) {
    const leaves = cardLength(pictures) / 2 - CARD.moving, from = Math.max(0, leaves - EASE.early)
    // The part of the change of speed that is over by then.
    const gained = EASE.over * eased((EASE.early + LEAVES.after) / EASE.over)
    const slow = Math.min(CROSSING, (LEAVES.flown - CROSSING * gained) / (leaves + LEAVES.after - gained))
    // The last one hands over to the Moon approach.
    return { before: createHalf(slow, CROSSING, from), after: createHalf(slow, last ? 1 : CROSSING, from) }
}

function framesOf(id: ChapterId) {
    if (id !== "space") return Array.from({ length: framesIn(id) }, () => ({ before: EVEN, after: EVEN }))
    const pictures = PROJECTS.map(({ project }) => project.galleryImages.length)
    return [{ before: EVEN, after: INTO_CROSSING }, ...pictures.map((count, i) => projectFrame(count, i === pictures.length - 1))]
}

/** Each chapter's frames, with the scrolling at which the middle of each comes by. */
const PACE = Object.fromEntries(CHAPTERS.map(({ id }) => {
    let start = 0
    return [id, framesOf(id).map((frame) => {
        const middle = start + frame.before.length
        start = middle + frame.after.length
        return { ...frame, middle, end: start }
    })]
})) as Record<ChapterId, (ReturnType<typeof projectFrame> & { middle: number; end: number })[]>

/** From frames of a chapter to its scrolling, and back. */
export function toScroll(id: ChapterId, frame: number) {
    const i = clamp(Math.floor(frame), 0, PACE[id].length - 1), { before, after, middle } = PACE[id][i], part = frame - i - 0.5
    return part < 0 ? middle - before.scrollFor(-part) : middle + after.scrollFor(part)
}
export function toFrame(id: ChapterId, scroll: number) {
    const found = PACE[id].findIndex(({ end }) => scroll < end), i = found < 0 ? PACE[id].length - 1 : found
    const { before, after, middle } = PACE[id][i], part = scroll - middle
    return i + 0.5 + (part < 0 ? -before.flown(-part) : after.flown(part))
}
export const scrollIn = (id: ChapterId) => PACE[id][PACE[id].length - 1].end

/** Where the card of the project in this frame of the crossing starts to come in, and where it is gone. */
export function cardScroll(index: number) {
    const { middle } = PACE.space[index], half = cardLength(PROJECTS[index - 1].project.galleryImages.length) / 2
    return [middle - half, middle + half] as const
}
