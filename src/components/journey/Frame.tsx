import type { CSSProperties, ReactNode } from "react"
import { CHAPTERS, chapterStart, framesIn, STOPS, type ChapterId } from "./chapters"
import { scrollAt, scrollLength, SHOW } from "./pace"

/** Where an element's animation starts and ends, in frame heights of scroll from the start of its chapter. */
export const range = (from: number, to: number) => ({
    "data-from": from,
    "data-to": to,
    style: { "--from": from, "--to": to } as CSSProperties,
})

/** One pinned stage. Its frames share the screen and take turns as the chapter scrolls. */
export function Chapter({ id, children }: { id: ChapterId; children: ReactNode }) {
    const start = chapterStart(id), frames = framesIn(id)
    return (
        <section className="jr-chapter" data-chapter={id} data-first={id === CHAPTERS[0].id || undefined} style={{ "--length": scrollLength(id) } as CSSProperties}>
            {STOPS.filter((stop) => stop.from >= start && stop.from < start + frames).map((stop) => (
                <span key={stop.id} id={stop.id} className="jr-anchor" style={anchorStyle(id, anchorFrame(stop.id, stop.from) - start)} />
            ))}
            <div className="jr-stage">{children}</div>
        </section>
    )
}
// Contact counts as current from the descent, but its link goes on until the astronaut is out and waving.
const anchorFrame = (id: string, from: number) => (id === "contact" ? from + 1.5 : from)
const anchorStyle = (id: ChapterId, frame: number) => ({ "--i": frame, "--at": scrollAt(id, frame + 0.42) }) as CSSProperties

type FrameProps = {
    /** Position in the chapter. */
    index: number
    layout: "centre" | "lower" | "side" | "low" | "panel"
    /** `first` is already there when the page opens; `last` never leaves; `slide` comes in from the side. */
    motion?: "fade" | "first" | "last" | "slide"
    /** Leaves a strip clear along the top or bottom for the ship to fly through. */
    lane?: "top" | "bottom"
    children: ReactNode
}

/** One full screen of the story. */
export function Frame({ index, layout, motion = "fade", lane, children }: FrameProps) {
    // A project comes in as one movement and leaves as another, however long it holds the screen in between.
    const slide = motion === "slide"
    const enter = slide ? range(scrollAt("space", index - 0.2), scrollAt("space", index + SHOW.from)) : range(index - 0.2, index + 1.2)
    const leave = slide ? range(scrollAt("space", index + SHOW.to), scrollAt("space", index + 1.2)) : undefined
    return (
        <div className={`jr-frame jr-${layout} jr-move-${motion}`} data-frame={index} data-lane={lane} {...enter}>
            <div className="jr-content" {...leave}>{children}</div>
        </div>
    )
}
