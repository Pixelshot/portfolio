import { clamp } from "@/lib/math"
import { extraFor, stretch } from "./chapters"

/**
 * A project's screenshots. Scrolling only picks which one should be on screen: the change to it plays over a set time,
 * so it never stops halfway with two pictures mixed together, however the page moves.
 */

/** How long the change from one screenshot to the next takes, in milliseconds. Raise it for a slower change, and then
 *  give the projects more scrolling too, or their last screenshot leaves before it is seen: see PER_PICTURE in chapters.ts. */
const TURN = 3950
/** The same for someone who scrolls faster than the screenshots change, so that they still get to see every one. */
const QUICK = 3400
/** The least time a screenshot then stays put before the next change. */
const REST = 400

/** How many frames ahead its pictures are fetched. The browser itself waits until they are nearly on screen. */
const AHEAD = 5

/**
 * When they change, in frames of scrolling from the start of the project. The second one comes at the same point of every
 * project: once the whole card is on screen and still gliding to its place. That is a little later where the card is as wide
 * as the screen. Any others follow at even steps until `end`, which moves along with the extra scrolling they get.
 */
const SHOW = { second: 0.27, secondIfWide: 0.35, end: 0.5 }

/** Which of `count` screenshots belongs on screen, `within` 0..1 of the project's frame. */
export function shotAt(within: number, count: number, wide: boolean) {
    const second = wide ? SHOW.secondIfWide : SHOW.second
    const extra = extraFor(count), step = (SHOW.end + extra - second) / Math.max(1, count - 1)
    return clamp(1 + Math.floor((stretch(within, extra) - second) / step), 0, count - 1)
}

/** Runs one project's gallery. `frame` is the clock at which the project's frame starts. */
export function createGallery(root: HTMLElement, frame: number) {
    const shots = [...root.children] as HTMLElement[]
    let current = 0, wanted = 0, busy = 0, fetched = false

    const show = (next: number) => {
        shots.forEach((shot, i) => {
            shot.dataset.shot = i === next ? "on" : ""
        })
        current = next
    }
    // One screenshot at a time, so none is ever skipped.
    const turn = (length: number) => {
        busy = 0
        if (wanted === current) return
        root.dataset.back = String(wanted < current)
        const last = current
        show(last + Math.sign(wanted - last))
        root.style.setProperty("--turn", `${length}ms`)
        shots[last].dataset.shot = "out"
        shots[current].dataset.shot = "in"
        busy = window.setTimeout(turn, length + REST, QUICK)
    }
    const stop = () => {
        window.clearTimeout(busy)
        busy = 0
    }
    return {
        update(clock: number) {
            const within = clock - frame
            if (!fetched && within > -AHEAD) {
                fetched = true
                for (const image of root.querySelectorAll("img")) image.loading = "eager"
            }
            wanted = shotAt(within, shots.length, root.offsetWidth > window.innerWidth * 0.7)
            if (within < 0 || within > 1) {
                // Out of sight: be ready with the right one for when the project comes back in.
                if (busy || wanted !== current) {
                    stop()
                    show(wanted)
                }
            } else if (!busy) turn(TURN)
        },
        stop,
    }
}
