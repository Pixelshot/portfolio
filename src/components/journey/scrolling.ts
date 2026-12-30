/** What the visitor and the browser do to the page: scroll it, send it somewhere, or turn the screen. */

/** Tells the 3D view that the clock moved. It only needs telling while its own loop is off. */
export const CLOCK_EVENT = "journey:clock"

/** Everything a visitor does to take the page into their own hands. */
export const HANDS_ON = ["wheel", "touchstart", "pointerdown", "keydown"]

const tell = () => window.dispatchEvent(new Event(CLOCK_EVENT))

/** Watches what moves the page. */
export function watchScrolling(signal: AbortSignal) {
    const listen = { passive: true, signal }
    let last = 0, touching = false, byHand = false, untouched = true
    window.addEventListener("scroll", () => {
        last = performance.now()
        tell()
    }, listen)
    for (const act of [...HANDS_ON, "click"]) window.addEventListener(act, () => { untouched = false }, listen)
    window.addEventListener("wheel", () => { byHand = true }, listen)
    window.addEventListener("keydown", () => { byHand = false }, listen)
    window.addEventListener("touchstart", () => { touching = byHand = true }, listen)
    for (const end of ["touchend", "touchcancel"]) window.addEventListener(end, () => {
        touching = false
        last = performance.now()
    }, listen)
    return {
        /** Nobody did anything yet. If the page moves, the browser is opening it where it should be: at a link's place, or where it was before. */
        isUntouched: () => untouched,
        /** How long the page has stood still, in ms. With a finger on the screen it never does. */
        stillFor: () => (touching ? 0 : performance.now() - last),
        /** Whether a finger or a wheel set it off. If not it was sent somewhere: by the End key, the scrollbar or a tap on the status bar. */
        isByHand: () => byHand,
        /** The flight is where the page is. Whatever moves the page next is new. */
        arrived: () => { byHand = false },
    }
}

/** Calls `onTurn` when the screen gets another width, as it does on its side or unfolded, and not just browser bars that come or go. */
export function watchTurning(signal: AbortSignal, onTurn: () => void) {
    let width = window.innerWidth
    window.addEventListener("resize", () => {
        if (window.innerWidth !== width) onTurn()
        width = window.innerWidth
        tell()
    }, { signal })
}
