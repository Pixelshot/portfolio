import type { Ref } from "react"

/** The big launch count, right beside the rocket. The 3D view sets its number and its place: see `showCount`. */
export function Countdown({ ref }: { ref: Ref<HTMLParagraphElement> }) {
    return (
        <p className="jr-count" ref={ref} aria-hidden="true">
            <span className="block font-mono text-[clamp(13px,1.3vw,17px)]">T minus</span>
            <b>10</b>
        </p>
    )
}

/** Shows the count, or lets it fade. The headline waits until it has, however fast the scroll: see `data-counting` in journey.css. */
function setState(el: HTMLElement, state: string) {
    if (el.dataset.count === state) return
    el.dataset.count = state
    const page = el.closest<HTMLElement>(".jr")!
    if (state) page.dataset.counting = ""
    else void Promise.allSettled(el.getAnimations().map((fade) => fade.finished)).then(() => {
        if (!el.dataset.count) delete page.dataset.counting
    })
}

/** A tick per number and a burst at zero, played in their own time. */
function beat(digits: Element, count: number) {
    if (count > 0) digits.animate([{ opacity: 0.25, transform: "scale(1.14)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2, .7, .3, 1)" })
    else digits.animate([{ transform: "scale(1.14)" }, { transform: "none", offset: 0.4 }, { transform: "scale(1.4)" }], { duration: 850, easing: "cubic-bezier(.2, .6, .3, 1)" })
}

/** `edge` gives the left side of the rocket on screen. The count keeps next to it as the camera moves in. */
export function showCount(el: HTMLParagraphElement, count: number | null, edge: () => number) {
    if (count === null) return setState(el, "")
    el.style.setProperty("--rocket", `${edge().toFixed(1)}px`)
    setState(el, count === 0 ? "zero" : "on")
    const digits = el.lastElementChild!, text = String(count)
    if (digits.textContent === text) return
    digits.textContent = text
    beat(digits, count)
}
