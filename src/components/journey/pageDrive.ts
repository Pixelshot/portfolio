import { CHAPTERS, isSteady } from "./chapters"
import { createGallery } from "./gallery"
import { flightClock, hasScreen, rangeProgress } from "./scrollDrive"

/** The page's side of the scroll: finds the elements once, reads where they are, and writes only what changed. */

const query = (root: HTMLElement, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]

/** Every chapter's element, in order. */
const findChapters = (page: HTMLElement) =>
    CHAPTERS.map((time) => ({ ...time, el: page.querySelector<HTMLElement>(`[data-chapter="${time.id}"]`)! }))
type Chapter = ReturnType<typeof findChapters>[number]

/** Every frame's element, with the chapter it is in and the part of it that it takes. */
const findFrames = (chapters: Chapter[]) => chapters.flatMap((chapter) => query(chapter.el, "[data-frame]").map((el) => {
    const index = Number(el.dataset.frame)
    return { el, chapter, time: chapter.frames[index], last: chapter.id === "moon" && index === chapter.frames.length - 1 }
}))
type FoundFrame = ReturnType<typeof findFrames>[number]

/** Every project's screenshots, with the clock at which its card starts to come in. */
const findGalleries = (frames: FoundFrame[]) => frames.flatMap(({ el, chapter, time }) =>
    query(el, ".jr-gallery").map((root) => ({ start: chapter.start + time.start, update: createGallery(root) })))

/** Moves frames along by hand, through `--fp`: the ones on the steady clock, and all of them in browsers without CSS scroll timelines. */
function createMovers(frames: FoundFrame[]) {
    const movers = frames.map(({ el, chapter: { start } }) => (
        { el, from: start + Number(el.dataset.from), to: start + Number(el.dataset.to) }
    ))
    return (clock: number) => {
        for (const { el, from, to } of movers) {
            // Six decimals: with four, a long card moves in steps of a few pixels and shakes on its way in and out.
            const progress = rangeProgress(clock, from, to).toFixed(6)
            if (el.style.getPropertyValue("--fp") !== progress) el.style.setProperty("--fp", progress)
        }
    }
}

const hasTimelines = () => CSS.supports("animation-timeline: view()") && !("jrFallback" in document.documentElement.dataset)

/** Scrolls to a point of a chapter, in frames from its start. */
function scrollToPoint({ el, length }: Chapter, at: number) {
    window.scrollTo({ top: el.offsetTop + ((el.offsetHeight - window.innerHeight) * at) / length, behavior: "instant" })
}

const stillClock = (frames: FoundFrame[]) => {
    const { chapter, time } = frames.find(({ el }) => el.getBoundingClientRect().bottom > window.innerHeight / 2) ?? frames[frames.length - 1]
    return chapter.start + time.rest
}

export function createPageDrive(page: HTMLElement) {
    const chapters = findChapters(page), frames = findFrames(chapters), timelines = hasTimelines()
    const galleries = findGalleries(frames)
    const move = createMovers(timelines ? frames.filter(({ chapter }) => isSteady(chapter.id)) : frames)
    page.setAttribute("data-drive", timelines ? "css" : "js")
    return {
        /** The flight clock for where the page is scrolled to now. */
        read: () => flightClock(chapters.map(({ el }) => el.getBoundingClientRect()), window.innerHeight),
        /** The same with reduced motion, where frames are laid out one after another: hold on the one across the middle of the screen. */
        readStill: () => stillClock(frames),
        /** Puts the page where the clock says `clock`. */
        scrollTo(clock: number) {
            const chapter = chapters.findLast(({ start }) => start <= clock) ?? chapters[0]
            scrollToPoint(chapter, clock - chapter.start)
        },
        write(clock: number) {
            for (const { el, chapter, time, last } of frames) {
                const on = String(hasScreen(time, clock - chapter.start, last))
                if (el.dataset.on !== on) el.dataset.on = on
            }
            move(clock)
            for (const { start, update } of galleries) update(clock - start)
        },
        /** Tabbing to a link in a frame that is not on screen flies there. */
        follow(target: HTMLElement) {
            const el = target.closest<HTMLElement>("[data-frame]"), frame = frames.find((found) => found.el === el)
            if (frame && el?.dataset.on !== "true" && target.matches(":focus-visible")) scrollToPoint(frame.chapter, frame.time.rest)
        },
    }
}
