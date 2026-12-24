import type { CSSProperties, ReactNode } from "react"
import { CHAPTERS, chapterStart, framesIn, STOPS, type ChapterId } from "./chapters"

/** Where an element's animation starts and ends, in frames from the start of its chapter. */
export const range = (from: number, to: number) => ({
    "data-from": from,
    "data-to": to,
    style: { "--from": from, "--to": to } as CSSProperties,
})

/** One pinned stage. Its frames share the screen and take turns as the chapter scrolls. */
export function Chapter({ id, children }: { id: ChapterId; children: ReactNode }) {
    const start = chapterStart(id), frames = framesIn(id)
    return (
        <section className="jr-chapter" data-chapter={id} data-first={id === CHAPTERS[0].id || undefined} style={{ "--frames": frames } as CSSProperties}>
            {STOPS.filter((stop) => stop.from >= start && stop.from < start + frames).map((stop) => (
                <span key={stop.id} id={stop.id} className="jr-anchor" style={{ "--i": anchorFrame(stop.id, stop.from) - start } as CSSProperties} />
            ))}
            <div className="jr-stage">{children}</div>
        </section>
    )
}
// Contact counts as current from the descent, but its link goes on until the astronaut is out and waving.
const anchorFrame = (id: string, from: number) => (id === "contact" ? from + 1.5 : from)

type FrameProps = {
    /** Position in the chapter. */
    index: number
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
export function Frame({ index, layout, motion = "fade", lane, span = [-0.2, 1.2], children }: FrameProps) {
    return (
        <div className={`jr-frame jr-${layout} jr-move-${motion}`} data-frame={index} data-lane={lane} {...range(index + span[0], index + span[1])}>
            <div className="jr-content">{children}</div>
        </div>
    )
}
