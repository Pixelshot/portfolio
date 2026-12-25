import { clamp } from "@/lib/math"
import { extraFor, stretch } from "./chapters"

/**
 * A project's screenshots. Scrolling only picks which one should be on screen: the change to it plays over a set time,
 * so it never stops halfway with two pictures mixed together, however the page moves.
 */

/** How long every change from one screenshot to the next takes, in milliseconds, whatever the project or scroll speed. Raise it for a slower change, and then
 *  give the projects more scrolling too, or their last screenshot leaves before it is seen: see PER_PICTURE in chapters.ts. */
const TURN = 3950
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
function shotAt(within: number, count: number, wide: boolean) {
    const second = wide ? SHOW.secondIfWide : SHOW.second
    const extra = extraFor(count), step = (SHOW.end + extra - second) / Math.max(1, count - 1)
    return clamp(1 + Math.floor((stretch(within, extra) - second) / step), 0, count - 1)
}

function showOnly(shots: HTMLElement[], next: number) {
    shots.forEach((shot, i) => {
        shot.dataset.shot = i === next ? "on" : ""
    })
}

/** Starts the change from one screenshot to its neighbor. The styles play it. */
function change(root: HTMLElement, shots: HTMLElement[], last: number, next: number) {
    root.dataset.back = String(next < last)
    showOnly(shots, next)
    shots[last].dataset.shot = "out"
    shots[next].dataset.shot = "in"
}

/** Puts screenshots on screen: one at a time, so that none is ever skipped. */
function createSlides(root: HTMLElement) {
    const shots = [...root.children] as HTMLElement[]
    let current = 0, busy = 0

    const stop = () => {
        window.clearTimeout(busy)
        busy = 0
    }
    const step = (wanted: () => number) => {
        busy = 0
        const last = current, goal = wanted()
        if (goal === last) return
        current = last + Math.sign(goal - last)
        change(root, shots, last, current)
        busy = window.setTimeout(step, TURN + REST, wanted)
    }
    return {
        count: shots.length,
        stop,
        /** Straight to one of them, with nothing to see. */
        jump(next: number) {
            if (!busy && next === current) return
            stop()
            showOnly(shots, next)
            current = next
        },
        /** One by one to whichever is `wanted`, which may change on the way. */
        turnTo(wanted: () => number) {
            if (!busy) step(wanted)
        },
    }
}

/** Runs one project's gallery. `frame` is the clock at which the project's frame starts. */
export function createGallery(root: HTMLElement, frame: number) {
    const slides = createSlides(root)
    let wanted = 0, fetched = false
    root.style.setProperty("--turn", `${TURN}ms`)

    const fetchAll = () => {
        fetched = true
        for (const image of root.querySelectorAll("img")) image.loading = "eager"
    }
    return {
        update(clock: number) {
            const within = clock - frame
            if (!fetched && within > -AHEAD) fetchAll()
            wanted = shotAt(within, slides.count, root.offsetWidth > window.innerWidth * 0.7)
            // Out of sight: be ready with the right one for when the project comes back in.
            if (within < 0 || within > 1) slides.jump(wanted)
            else slides.turnTo(() => wanted)
        },
        stop: slides.stop,
    }
}
