import { clamp } from "@/lib/math"
import { CHAPTERS, chapterStart, framesIn, PROJECTS, type ChapterId } from "./chapters"

/**
 * How far the page scrolls for each frame of the flight. Mostly one for one, but while a project holds the screen
 * the flight slows down, so that every screenshot gets the same stretch of scrolling however many there are.
 * Lengths are in frame heights: a frame of the crossing is four screens tall (`--frame` in journey.css).
 */

/** The scroll each screenshot gets. Raise it to slow the screenshots down. */
export const SHOT = 0.3
/** How much of that goes into the change from one to the next. The jr-turn keyframes have the same share built in. */
export const TURN = SHOT / 3
/** The part of a project's frame when its words and pictures are in place and nothing else moves. */
export const SHOW = { from: 0.36, to: 0.64 }

type Slow = { from: number; to: number; length: number }
const inShow = SHOW.to - SHOW.from
const SLOW: readonly Slow[] = PROJECTS.map(({ project }, i) => {
    const count = project.galleryImages.length
    return { from: i + 1 + SHOW.from, to: i + 1 + SHOW.to, length: count > 1 ? Math.max(inShow, count * SHOT) : inShow }
})
const slowIn = (id: ChapterId) => (id === "space" ? SLOW : [])

/** How far the flight gets, 0..1, by a share of the way through a slow stretch. It eases down to a cruise and back up. */
function cruise(way: number, rate: number) {
    if (rate >= 1) return way
    // The speed is 1 at both ends and half the average in the middle.
    const dip = 1 - rate / 2, power = (1 - rate) / (rate / 2), side = 2 * way - 1
    return (way - dip * (way - (side * Math.abs(side) ** power + 1) / (2 * (power + 1)))) / rate
}

/** A chapter's whole scroll, in frame heights. */
export const scrollLength = (id: ChapterId) =>
    slowIn(id).reduce((sum, { from, to, length }) => sum + length - (to - from), framesIn(id))

/** The clock, from the start of a chapter, at a scroll position in it. */
export function clockAt(id: ChapterId, scroll: number) {
    let extra = 0
    for (const { from, to, length } of slowIn(id)) {
        const into = scroll - extra - from
        if (into <= 0) break
        if (into < length) return from + (to - from) * cruise(into / length, (to - from) / length)
        extra += length - (to - from)
    }
    return scroll - extra
}

/** The other way round: the scroll position in a chapter at a clock counted from its start. */
export function scrollAt(id: ChapterId, clock: number) {
    let extra = 0
    for (const { from, to, length } of slowIn(id)) {
        if (clock <= from) break
        if (clock < to) {
            let low = 0, high = 1
            for (let i = 0; i < 30; i++) {
                const middle = (low + high) / 2
                if (cruise(middle, (to - from) / length) < (clock - from) / (to - from)) low = middle
                else high = middle
            }
            return from + extra + low * length
        }
        extra += length - (to - from)
    }
    return clock + extra
}

/** The flight clock for how far each chapter has scrolled, 0..1: finished chapters count whole. */
export const flightClock = (progress: readonly number[]) =>
    CHAPTERS.reduce((clock, { id }, i) => clock + clockAt(id, clamp(progress[i]) * scrollLength(id)), 0)

/** The stretch of scroll, from the start of the crossing, that a screenshot is on screen for. */
export function shotRange(project: number, shot: number): [from: number, to: number] {
    const from = scrollAt("space", project + 1 + SHOW.from) + shot * SHOT
    return [from - TURN / 2, from + SHOT + TURN / 2]
}

/** The scroll of every chapter before this one. */
export const scrollBefore = (id: ChapterId) =>
    CHAPTERS.reduce((sum, chapter) => (chapterStart(chapter.id) < chapterStart(id) ? sum + scrollLength(chapter.id) : sum), 0)
