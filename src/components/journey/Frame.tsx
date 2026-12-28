import type { CSSProperties, ReactNode } from "react"
import { CHAPTERS, isSteady, STOPS, type ChapterId } from "./chapters"
import { frameTime, type FrameTime } from "./pace"

/** Where an element's animation starts and ends, in frames from the start of its chapter. */
const range = (from: number, to: number) => ({
    "data-from": from,
    "data-to": to,
    style: { "--from": from, "--to": to } as CSSProperties,
})

/** One pinned stage. Its frames share the screen and take turns as the chapter scrolls. */
export function Chapter({ id, children }: { id: ChapterId; children: ReactNode }) {
    const { length } = CHAPTERS.find((chapter) => chapter.id === id)!
    return (
        <section className="jr-chapter" data-chapter={id} data-steady={isSteady(id) || undefined} data-first={id === CHAPTERS[0].id || undefined} style={{ "--frames": length } as CSSProperties}>
            {STOPS.filter(({ chapter }) => chapter === id).map((stop) => (
                <span key={stop.id} id={stop.id} tabIndex={-1} className="jr-anchor outline-none" style={{ "--i": stop.frame, "--at": stop.at } as CSSProperties} />
            ))}
            <div className="jr-stage">{children}</div>
        </section>
    )
}

type FrameProps = {
    /** Position in the chapter. */
    index: number
    /** The part of the chapter it takes. Without it, one frame. */
    time?: FrameTime
    layout: "centre" | "lower" | "side" | "low" | "panel"
    /** `first` is already there when the page opens; `last` never leaves; `slide` comes in from the side. */
    motion?: "fade" | "first" | "last" | "slide"
    /** Leaves a strip clear along the top or bottom for the ship to fly through. */
    lane?: "top" | "bottom"
    /** When it starts to come in and when it is gone, in frames from its own start. */
    span?: readonly [from: number, to: number]
    children: ReactNode
}

/** One full screen of the story. */
export function Frame({ index, time = frameTime(index, 1), layout, motion = "fade", lane, span, children }: FrameProps) {
    const { start, length } = time, [from, to] = span ?? (motion === "slide" ? [0, length] : [-0.2, length + 0.2])
    return (
        <div className={`jr-frame jr-${layout} jr-move-${motion}`} data-frame={index} data-lane={lane} {...range(start + from, start + to)}>
            <div className="jr-content">{children}</div>
        </div>
    )
}
