import { portfolioData } from "@/lib/data"

/** Every stop of the crossing, in order. Add an entry to `featured` or `projects` in the data and the rest follows. */
export const PROJECTS = [
    ...portfolioData.featured.map((project) => ({ kind: "Project", project })),
    ...portfolioData.projects.map((project) => ({ kind: "Contribution", project })),
]

/**
 * The journey in reading order. Every frame fills the screen, and the flight clock counts frames:
 * clock 4.5 is the middle of the fifth frame. The flight plan (flight.ts) is keyed to this clock.
 */
export const CHAPTERS = [
    { id: "launch", frames: 3 },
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

/** Nav links: an anchor inside a chapter, and the clock from which it counts as current. */
export const STOPS = [
    { id: "experience", label: "Experience", from: 3 },
    { id: "projects", label: "Projects", from: chapterStart("space") },
    { id: "contributions", label: "Contributions", from: chapterStart("space") + 1 + portfolioData.featured.length },
    { id: "contact", label: "Contact", from: chapterStart("moon") },
] as const
