import { CHAPTERS, chapterStart } from "./chapters"
import { createGallery } from "./gallery"
import { scrollIn, toScroll } from "./pace"
import { activeFrame, flightClock, rangeProgress, restingClock } from "./scrollDrive"

/** The page's side of the scroll: finds the elements once, reads where they are, and writes only what changed. */

const query = (root: HTMLElement, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]

/** The clock at which the crossing starts, with all the galleries in it. */
const CROSSING = chapterStart("space")

/** The chapters in order, and which one an element belongs to. */
function findChapters(page: HTMLElement) {
    const elements = CHAPTERS.map(({ id }) => page.querySelector<HTMLElement>(`[data-chapter="${id}"]`)!)
    const of = (el: HTMLElement) => {
        const chapter = el.closest<HTMLElement>("[data-chapter]")!, { id } = CHAPTERS[elements.indexOf(chapter)]
        return { chapter, id, start: chapterStart(id) }
    }
    return { elements, of }
}
type Chapters = ReturnType<typeof findChapters>

/** Browsers without CSS scroll timelines get the same animations, moved along by hand through `--fp`. */
function createMovers(page: HTMLElement, chapters: Chapters) {
    const movers = query(page, "[data-from]").map((el) => {
        const { id, start } = chapters.of(el)
        return { el, id, start, from: Number(el.dataset.from), to: Number(el.dataset.to) }
    })
    return (clock: number) => {
        for (const { el, id, start, from, to } of movers) {
            const progress = rangeProgress(toScroll(id, clock - start), from, to).toFixed(4)
            if (el.style.getPropertyValue("--fp") !== progress) el.style.setProperty("--fp", progress)
        }
    }
}

const hasTimelines = () => CSS.supports("animation-timeline: view()") && !("jrFallback" in document.documentElement.dataset)

/** Scrolls to where a frame holds still. */
function flyTo({ chapter, id, start }: ReturnType<Chapters["of"]>, frame: number) {
    const within = restingClock(start + frame) - start, length = chapter.offsetHeight - window.innerHeight
    window.scrollTo({ top: chapter.offsetTop + (length * toScroll(id, within)) / scrollIn(id), behavior: "instant" })
}

export function createPageDrive(page: HTMLElement) {
    const chapters = findChapters(page), timelines = hasTimelines()
    const frames = query(page, "[data-frame]").map((el) => ({ el, at: chapters.of(el).start + Number(el.dataset.frame) }))
    const galleries = frames.flatMap(({ el, at }) => query(el, ".jr-gallery").map((gallery) => createGallery(gallery, at - CROSSING)))
    const move = timelines ? null : createMovers(page, chapters)
    page.setAttribute("data-drive", timelines ? "css" : "js")
    return {
        /** The flight clock for where the page is scrolled to now. */
        read: () => flightClock(chapters.elements.map((el) => el.getBoundingClientRect()), window.innerHeight),
        /** The same with reduced motion, where frames are laid out one after another: hold on the one across the middle of the screen. */
        readStill() {
            const current = frames.find(({ el }) => el.getBoundingClientRect().bottom > window.innerHeight / 2) ?? frames[frames.length - 1]
            return restingClock(current.at)
        },
        write(clock: number) {
            const frame = activeFrame(clock)
            for (const { el, at } of frames) {
                const on = String(at === frame)
                if (el.dataset.on !== on) el.dataset.on = on
            }
            move?.(clock)
            for (const gallery of galleries) gallery.update(clock - CROSSING)
        },
        /** Tabbing to a link in a frame that is not on screen flies there. */
        follow(target: HTMLElement) {
            const el = target.closest<HTMLElement>("[data-frame]")
            if (el && el.dataset.on !== "true" && target.matches(":focus-visible")) flyTo(chapters.of(el), Number(el.dataset.frame))
        },
        stop() {
            for (const gallery of galleries) gallery.stop()
        },
    }
}
