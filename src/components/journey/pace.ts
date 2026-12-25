import { PROJECTS } from "./projects"

/**
 * When everything in the crossing happens, in frames of scrolling. The clock is the scroll itself: it never runs faster or
 * slower, so the ship, the rocks and the cards always move at one speed. A project with more screenshots only stays longer.
 */

/** Every screenshot after the first gives its project this much more scrolling: about the same time for each. */
const PER_PICTURE = 0.6
/** The scrolling a card with one screenshot takes: .4 to come in, a while standing still and .4 to go. See `jr-come` in journey.css. */
const CARD = { moving: 0.4, still: 0.25 }
/** From one card gone to the next one coming in. */
const GAP = 0.25

/** The part of a chapter that one screen of words or one project takes, and where to hold it as a still. */
export type FrameTime = { start: number; length: number; rest: number }

export const frameTime = (start: number, length: number, rest = start + length / 2): FrameTime => ({ start, length, rest })

const cardLength = (pictures: number) => 2 * CARD.moving + CARD.still + PER_PICTURE * Math.max(0, pictures - 1)

/** The title of the crossing, then one card after another, all the same distance apart. */
export const TITLE = frameTime(0, 1)
export const CARDS = PROJECTS.reduce<FrameTime[]>((cards, { project }) => {
    const last = cards.at(-1) ?? TITLE
    return [...cards, frameTime(last.start + last.length + GAP, cardLength(project.galleryImages.length))]
}, [])
