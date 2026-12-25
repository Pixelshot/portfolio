import { clamp } from "@/lib/math"
import { CHAPTERS, STOPS, TOTAL_FRAMES } from "./chapters"
import { scrollIn, toFrame } from "./pace"

/** The pure arithmetic of the scroll: no DOM here, so each rule can be read and tested alone. */
export type Rect = { top: number; height: number }

/** 0 when a chapter's stage pins, 1 when it is about to release. */
const chapterProgress = (rect: Rect, viewport: number) =>
    clamp(-rect.top / Math.max(1, rect.height - viewport))

/** The flight clock for every chapter's position: finished chapters count whole. */
export const flightClock = (rects: readonly Rect[], viewport: number) =>
    CHAPTERS.reduce((clock, chapter, i) => clock + toFrame(chapter.id, chapterProgress(rects[i], viewport) * scrollIn(chapter.id)), 0)

export const activeFrame = (clock: number) => Math.min(TOTAL_FRAMES - 1, Math.floor(clock))

/** Where to hold a frame as a still: its middle, or for the landing its end, with the astronaut out and waving. */
export const restingClock = (frame: number) => frame + (frame === TOTAL_FRAMES - 1 ? 0.95 : 0.5)

export const activeStop = (clock: number): string => {
    let active = ""
    for (const stop of STOPS) if (clock >= stop.from) active = stop.id
    return active
}

/** How far `at` has run through [from, to]; kept below 1 so a paused animation holds its last frame. */
export const rangeProgress = (at: number, from: number, to: number) =>
    clamp((at - from) / (to - from), 0, 0.9999)
