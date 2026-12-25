import { portfolioData } from "@/lib/data"
import { clamp } from "@/lib/math"

export type Project = {
    title: string
    description: string
    tags: string[]
    galleryImages: string[]
    /** Shown above the title in place of "Project", for work that is not out yet: "In Development". */
    stage?: string
    /** Leave both out when there is nothing to visit yet, and the card has no button. */
    link?: string
    linkLabel?: string
}

const featured: Project[] = portfolioData.featured
const contributions: Project[] = portfolioData.projects

/** Every stop of the crossing, in order. Add an entry to `featured` or `projects` in the data and the rest follows. */
export const PROJECTS = [
    ...featured.map((project) => ({ kind: project.stage ?? "Project", project })),
    ...contributions.map((project) => ({ kind: project.stage ?? "Contribution", project })),
]

/**
 * The journey in reading order. Every frame fills the screen, and the flight clock counts frames:
 * clock 4.5 is the middle of the fifth frame. The flight plan (flight.ts) is keyed to this clock.
 */
export const CHAPTERS = [
    // The name, one frame per line of the headline, and one more so that the last line can stay longer.
    { id: "launch", frames: 2 + portfolioData.personal.headline.length },
    { id: "background", frames: 10 },
    { id: "space", frames: 1 + PROJECTS.length },
    { id: "moon", frames: 2 },
] as const

export type ChapterId = (typeof CHAPTERS)[number]["id"]

export const TOTAL_FRAMES = CHAPTERS.reduce((sum, chapter) => sum + chapter.frames, 0)

export const framesIn = (id: ChapterId) => CHAPTERS.find((chapter) => chapter.id === id)!.frames

/** The flight clock at which a chapter starts. */
export const chapterStart = (id: ChapterId) => {
    let start = 0
    for (const chapter of CHAPTERS) {
        if (chapter.id === id) return start
        start += chapter.frames
    }
    return start
}

/** The second screenshot gives its project this much more scrolling, in frames, and every one after it PER_PICTURE. */
const SECOND_PICTURE = 0.3
const PER_PICTURE = 0.65
/** The part of a project's frame when its card stands still. The extra scrolling goes here, so it comes and goes like any other. */
const STILL = { from: 0.4, to: 0.6 }

export const extraFor = (pictures: number) => (pictures > 1 ? SECOND_PICTURE + PER_PICTURE * (pictures - 2) : 0)

/** How much scrolling, in frames, brings a project to `within` 0..1 of its frame. */
export const stretch = (within: number, extra: number) =>
    within + extra * clamp((within - STILL.from) / (STILL.to - STILL.from))

const unstretch = (scroll: number, extra: number) => {
    if (scroll <= STILL.from) return scroll
    const still = STILL.to - STILL.from
    return scroll >= STILL.to + extra ? scroll - extra : STILL.from + ((scroll - STILL.from) * still) / (still + extra)
}

const extrasIn = (id: ChapterId) =>
    Array.from({ length: framesIn(id) }, (_, i) => (id === "space" && i ? extraFor(PROJECTS[i - 1].project.galleryImages.length) : 0))

/** From frames of a chapter to its scrolling, and back. The same thing except where a project has extra. */
export function toScroll(id: ChapterId, frame: number) {
    const extras = extrasIn(id), i = clamp(Math.floor(frame), 0, extras.length - 1)
    return i + extras.slice(0, i).reduce((sum, extra) => sum + extra, 0) + stretch(frame - i, extras[i])
}
export function toFrame(id: ChapterId, scroll: number) {
    const extras = extrasIn(id)
    let i = 0, left = scroll
    while (i < extras.length - 1 && left >= 1 + extras[i]) left -= 1 + extras[i++]
    return i + unstretch(left, extras[i])
}
export const scrollIn = (id: ChapterId) => toScroll(id, framesIn(id))

/** Nav links: an anchor inside a chapter, and the clock from which it counts as current. */
export const STOPS = [
    { id: "experience", label: "Experience", from: chapterStart("background") },
    { id: "projects", label: "Projects", from: chapterStart("space") },
    { id: "contributions", label: "Contributions", from: chapterStart("space") + 1 + portfolioData.featured.length },
    { id: "contact", label: "Contact", from: chapterStart("moon") },
] as const
