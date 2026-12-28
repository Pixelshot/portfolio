import { clamp } from "@/lib/math"
import { CHAPTERS, STOPS } from "./chapters"
import type { FrameTime } from "./pace"

/** The pure arithmetic of the scroll: no DOM here, so each rule can be read and tested alone. */
export type Rect = { top: number; height: number }

/** 0 when a chapter's stage pins, 1 when it is about to release. */
const chapterProgress = (rect: Rect, viewport: number) =>
    clamp(-rect.top / Math.max(1, rect.height - viewport))

/** The flight clock for every chapter's position: finished chapters count whole. */
export const flightClock = (rects: readonly Rect[], viewport: number) =>
    CHAPTERS.reduce((clock, { length }, i) => clock + chapterProgress(rects[i], viewport) * length, 0)

/** Whether a frame has the screen, `at` counted from the start of its chapter. The last one keeps it. */
export const hasScreen = ({ start, length }: FrameTime, at: number, last: boolean) => at >= start && (last || at < start + length)

/** The stop passed last. The menu has its own order, so that need not be the last one in the list. */
export const activeStop = (clock: number) =>
    STOPS.reduce((last, stop) => (clock >= stop.from && stop.from > last.from ? stop : last), { id: "", from: 0 }).id

/** How far a clock has run through [from, to]; kept below 1 so a paused animation holds its last frame. */
export const rangeProgress = (clock: number, from: number, to: number) =>
    clamp((clock - from) / (to - from), 0, 0.9999)
