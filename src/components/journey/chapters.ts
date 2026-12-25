import { portfolioData } from "@/lib/data"
import { CARDS, frameTime, TITLE, type FrameTime } from "./pace"
import { FIRST_CONTRIBUTION } from "./projects"

const evenly = (count: number) => Array.from({ length: count }, (_, i) => frameTime(i, 1))

/** The last screen of the climb stays longer: the flight eases there from the pace of the climb to that of the crossing. */
export const LAST_OF_CLIMB = frameTime(9, 1.6)

/**
 * The journey in reading order. Every frame fills the screen, and the flight clock counts frames of scrolling:
 * clock 4.5 is the middle of the fifth frame. The flight plan (flight.ts) is keyed to this clock.
 */
const STORY = [
    // The name, one frame per line of the headline, and one more so that the last line can stay longer.
    { id: "launch", frames: evenly(2 + portfolioData.personal.headline.length) },
    { id: "background", frames: [...evenly(LAST_OF_CLIMB.start), LAST_OF_CLIMB] },
    { id: "space", frames: [TITLE, ...CARDS] },
    // The landing rests at its end, with the astronaut out and waving.
    { id: "moon", frames: [frameTime(0, 1), frameTime(1, 1, 1.95)] },
] as const

export type ChapterId = (typeof STORY)[number]["id"]
export type ChapterTime = { id: ChapterId; frames: readonly FrameTime[]; start: number; length: number }

/** Each chapter with the flight clock at which it starts, and how long it is. */
export const CHAPTERS = STORY.reduce<ChapterTime[]>((chapters, { id, frames }) => {
    const before = chapters.at(-1), last = frames[frames.length - 1]
    // The Moon waits until the last card is well on its way out.
    const length = last.start + last.length + (id === "space" ? 0.2 : 0)
    return [...chapters, { id, frames, start: before ? before.start + before.length : 0, length }]
}, [])

/** From the first project to the landing nothing moves with the scroll itself, only with the clock in follow.ts. */
export const isSteady = (id: ChapterId) => id === "space" || id === "moon"

const chapterOf = (id: ChapterId) => CHAPTERS.find((chapter) => chapter.id === id)!
export const chapterStart = (id: ChapterId) => chapterOf(id).start

const stop = (id: string, label: string, chapter: ChapterId, frame: number, from = frame) => {
    const { start, frames } = chapterOf(chapter)
    return { id, label, chapter, frame, at: frames[frame].rest, from: start + frames[from].start }
}

/** Nav links: where in its chapter each one goes, and the clock from which it counts as current. */
export const STOPS = [
    stop("experience", "Experience", "background", 0),
    stop("projects", "Projects", "space", 0),
    stop("contributions", "Contributions", "space", 1 + FIRST_CONTRIBUTION),
    // Current from the descent on, but the link goes to the landing.
    stop("contact", "Contact", "moon", 1, 0),
]
