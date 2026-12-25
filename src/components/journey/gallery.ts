import { clamp } from "@/lib/math"

/**
 * A project's screenshots. Scrolling only picks which one should be on screen: the change to it plays over a set time,
 * so it looks the same however fast the page moves, and it never stops halfway with two pictures mixed together.
 */

/** How long the change from one screenshot to the next takes, in milliseconds. Raise it for a slower change. */
export const TURN = 1950
/** The least time a screenshot then stays put before the next change. */
const REST = 400

/** How many frames ahead its pictures are fetched. The browser itself waits until they are nearly on screen. */
const AHEAD = 5

/**
 * The second screenshot comes at the same point of every project's frame, however many there are: as the card settles.
 * Any others share out what is left until `end`.
 */
const SHOW = { second: 0.38, end: 0.61 }

/** Which of `count` screenshots belongs on screen, `within` 0..1 of the project's frame. */
export const shotAt = (within: number, count: number) =>
    clamp(1 + Math.floor(((within - SHOW.second) / (SHOW.end - SHOW.second)) * (count - 1)), 0, count - 1)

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
    const turn = () => {
        busy = 0
        if (wanted === current) return
        root.dataset.back = String(wanted < current)
        const last = current
        show(wanted)
        shots[last].dataset.shot = "out"
        shots[current].dataset.shot = "in"
        busy = window.setTimeout(turn, TURN + REST)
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
            wanted = shotAt(within, shots.length)
            if (within < 0 || within > 1) {
                // Out of sight: be ready with the right one for when the project comes back in.
                if (busy || wanted !== current) {
                    stop()
                    show(wanted)
                }
            } else if (!busy) turn()
        },
        stop,
    }
}
