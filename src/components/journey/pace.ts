import { ramp } from "@/lib/math"
import { PROJECTS } from "./projects"

/**
 * When everything in the crossing happens, in frames of scrolling. The clock is the scroll itself: it never runs faster or
 * slower, so the ship, the rocks and the cards always move at one speed. A project with more screenshots only stays longer.
 */

/** The scrolling a card takes to come in, and again to go. The same number is in journey.css: see `jr-come` there. */
export const MOVING = 0.6
/**
 * A project's screenshots. The first change starts a moment after the card has settled in its place. Every change takes the same scrolling,
 * and then the new screenshot stands still for a while: also the last one, before its card starts to leave.
 */
const SHOTS = { first: 0.85, change: 0.55, still: 0.45 }

/** From one card gone to the next one coming in. */
const GAP = 0.25

/** The part of a chapter that one screen of words or one project takes, and where to hold it as a still. */
export type FrameTime = { start: number; length: number; rest: number }

export const frameTime = (start: number, length: number, rest = start + length / 2): FrameTime => ({ start, length, rest })

const PER_PICTURE = SHOTS.change + SHOTS.still

/** The part of a card, counted from its start, in which each screenshot changes to the next. */
const changesOf = (pictures: number) =>
    Array.from({ length: pictures - 1 }, (_, i) => SHOTS.first + i * PER_PICTURE).map((from) => ({ from, to: from + SHOTS.change }))

/** Which of `count` screenshots shows, `scrolled` into its card: 1.5 is halfway from the second to the third. */
export const shotAt = (scrolled: number, count: number) =>
    changesOf(count).reduce((shot, { from, to }) => shot + ramp(scrolled, from, to), 0)

/** One card, coming in from `start`. As a still it shows its second screenshot, or the only one. */
function cardTime(start: number, pictures: number): FrameTime {
    const last = changesOf(pictures).at(-1), stays = last ? last.to + SHOTS.still : MOVING + SHOTS.still
    return frameTime(start, stays + MOVING, start + (last ? SHOTS.first + SHOTS.change : MOVING) + SHOTS.still / 2)
}

/** The title of the crossing, then one card after another, all the same distance apart. */
export const TITLE = frameTime(0, 1)
export const CARDS = PROJECTS.reduce<FrameTime[]>((cards, { project }) => {
    const last = cards.at(-1) ?? TITLE
    return [...cards, cardTime(last.start + last.length + GAP, project.galleryImages.length)]
}, [])
/** Every change between two screenshots, on the clock of the crossing. */
export const CHANGES = CARDS.flatMap(({ start }, i) =>
    changesOf(PROJECTS[i].project.galleryImages.length).map(({ from, to }) => ({ from: start + from, to: start + to })))
