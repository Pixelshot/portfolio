import type { RefObject } from "react"

/** The big launch count, right beside the rocket. The 3D view sets its number and its place: see `showCount`. */
export function Countdown({ count }: { count: RefObject<HTMLParagraphElement | null> }) {
    return (
        <p className="jr-count" ref={count} aria-hidden="true">
            <span>T minus</span>
            <b>10</b>
        </p>
    )
}

/** `edge` gives the left side of the rocket on screen. The count keeps next to it as the camera moves in. */
export function showCount(el: HTMLParagraphElement, count: number | null, edge: () => number) {
    if (count !== null) el.style.setProperty("--rocket", `${edge().toFixed(1)}px`)
    const on = count === null ? "" : count === 0 ? "zero" : "on"
    // At zero it bursts and fades by itself, so scrolling on must not call it back.
    if (el.dataset.count !== on) el.dataset.count = on
    const digits = el.lastElementChild!, text = String(count)
    if (count === null || digits.textContent === text) return
    digits.textContent = text
    // A tick per number, played in its own time.
    if (count > 0) digits.animate([{ opacity: 0.25, transform: "scale(1.14)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2, .7, .3, 1)" })
}
