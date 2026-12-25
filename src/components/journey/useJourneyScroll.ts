import { useEffect, useRef, useState, type RefObject } from "react"
import { REDUCED_MOTION } from "@/hooks/useMotionLoop"
import { CHAPTERS, chapterStart, scrollIn, toScroll } from "./chapters"
import { createGallery } from "./gallery"
import { activeFrame, activeStop, flightClock, rangeProgress, restingClock } from "./scrollDrive"

type Mover = { el: HTMLElement; start: number; from: number; to: number }

/**
 * Owns the page's scroll: one animation frame per scroll or resize, element lookups made once,
 * and style writes only when something changed. Returns the live flight clock and the current stop.
 */
export function useJourneyScroll(root: RefObject<HTMLElement | null>) {
    const clock = useRef(0)
    const [active, setActive] = useState("")

    useEffect(() => {
        const page = root.current
        if (!page) return
        const reduced = window.matchMedia(REDUCED_MOTION)
        const timelines = CSS.supports("animation-timeline: view()") && !("jrFallback" in document.documentElement.dataset)
        page.setAttribute("data-drive", timelines ? "css" : "js")
        const chapters = CHAPTERS.map(({ id }) => page.querySelector<HTMLElement>(`[data-chapter="${id}"]`)!)
        const startOf = (el: HTMLElement) => chapterStart(CHAPTERS[chapters.indexOf(el.closest<HTMLElement>("[data-chapter]")!)].id)
        const frames = [...page.querySelectorAll<HTMLElement>("[data-frame]")].map((el) => ({ el, at: startOf(el) + Number(el.dataset.frame) }))
        const galleries = frames.flatMap(({ el, at }) => [...el.querySelectorAll<HTMLElement>(".jr-gallery")].map((gallery) => createGallery(gallery, at)))
        const movers: Mover[] = [...page.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({
            el, start: startOf(el), from: Number(el.dataset.from), to: Number(el.dataset.to),
        }))

        let raf = 0
        const update = () => {
            raf = 0
            const viewport = window.innerHeight
            if (reduced.matches) {
                // Frames are laid out one after another: hold on the one across the middle of the screen.
                const rects = frames.map(({ el }) => el.getBoundingClientRect())
                const current = rects.findIndex((r) => r.bottom > viewport / 2)
                clock.current = restingClock(frames[current < 0 ? frames.length - 1 : current].at)
            } else {
                clock.current = flightClock(chapters.map((el) => el.getBoundingClientRect()), viewport)
            }
            const now = clock.current, frame = activeFrame(now)
            for (const { el, at } of frames) {
                const on = String(at === frame)
                if (el.dataset.on !== on) el.dataset.on = on
            }
            if (!timelines) for (const { el, start, from, to } of movers) {
                const progress = rangeProgress(now, start + from, start + to).toFixed(4)
                if (el.style.getPropertyValue("--fp") !== progress) el.style.setProperty("--fp", progress)
            }
            for (const gallery of galleries) gallery.update(now)
            setActive(activeStop(now))
            window.dispatchEvent(new Event("journey:clock"))
        }
        const schedule = () => {
            if (!raf) raf = requestAnimationFrame(update)
        }
        // Tabbing to a link in a frame that is not on screen flies there.
        const onFocus = (event: FocusEvent) => {
            const target = event.target as HTMLElement
            const el = target.closest<HTMLElement>("[data-frame]")
            if (!el || el.dataset.on === "true" || reduced.matches || !target.matches(":focus-visible")) return
            const chapter = el.closest<HTMLElement>("[data-chapter]")!
            const { id } = CHAPTERS[chapters.indexOf(chapter)]
            const within = restingClock(chapterStart(id) + Number(el.dataset.frame)) - chapterStart(id)
            const length = chapter.offsetHeight - window.innerHeight
            window.scrollTo({ top: chapter.offsetTop + (length * toScroll(id, within)) / scrollIn(id), behavior: "instant" })
        }
        update()
        window.addEventListener("scroll", schedule, { passive: true })
        window.addEventListener("resize", schedule)
        reduced.addEventListener("change", schedule)
        page.addEventListener("focusin", onFocus)
        return () => {
            cancelAnimationFrame(raf)
            for (const gallery of galleries) gallery.stop()
            window.removeEventListener("scroll", schedule)
            window.removeEventListener("resize", schedule)
            reduced.removeEventListener("change", schedule)
            page.removeEventListener("focusin", onFocus)
        }
    }, [root])

    return { clock, active }
}
