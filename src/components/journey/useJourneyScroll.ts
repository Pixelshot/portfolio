import { useEffect, useRef, useState, type RefObject } from "react"
import { REDUCED_MOTION } from "@/hooks/useMotionLoop"
import { CHAPTERS, chapterStart } from "./chapters"
import { flightClock, scrollAt, scrollBefore, scrollLength } from "./pace"
import { activeFrame, activeStop, chapterProgress, rangeProgress, restingClock } from "./scrollDrive"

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
        const chapterOf = (el: HTMLElement) => CHAPTERS[chapters.indexOf(el.closest<HTMLElement>("[data-chapter]")!)].id
        const frames = [...page.querySelectorAll<HTMLElement>("[data-frame]")].map((el) => ({ el, at: chapterStart(chapterOf(el)) + Number(el.dataset.frame) }))
        const movers: Mover[] = [...page.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({
            el, start: scrollBefore(chapterOf(el)), from: Number(el.dataset.from), to: Number(el.dataset.to),
        }))

        let raf = 0
        const update = () => {
            raf = 0
            const viewport = window.innerHeight
            const progress = chapters.map((el) => chapterProgress(el.getBoundingClientRect(), viewport))
            if (reduced.matches) {
                // Frames are laid out one after another: hold on the one across the middle of the screen.
                const rects = frames.map(({ el }) => el.getBoundingClientRect())
                const current = rects.findIndex((r) => r.bottom > viewport / 2)
                clock.current = restingClock(frames[current < 0 ? frames.length - 1 : current].at)
            } else {
                clock.current = flightClock(progress)
            }
            const now = clock.current, frame = activeFrame(now)
            for (const { el, at } of frames) {
                const on = String(at === frame)
                if (el.dataset.on !== on) el.dataset.on = on
            }
            if (!timelines) {
                const scrolled = CHAPTERS.reduce((sum, { id }, i) => sum + progress[i] * scrollLength(id), 0)
                for (const { el, start, from, to } of movers) {
                    const played = rangeProgress(scrolled, start + from, start + to).toFixed(4)
                    if (el.style.getPropertyValue("--fp") !== played) el.style.setProperty("--fp", played)
                }
            }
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
            const id = chapterOf(chapter)
            const within = restingClock(chapterStart(id) + Number(el.dataset.frame)) - chapterStart(id)
            const length = chapter.offsetHeight - window.innerHeight
            window.scrollTo({ top: chapter.offsetTop + (length * scrollAt(id, within)) / scrollLength(id), behavior: "instant" })
        }
        update()
        window.addEventListener("scroll", schedule, { passive: true })
        window.addEventListener("resize", schedule)
        reduced.addEventListener("change", schedule)
        page.addEventListener("focusin", onFocus)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("scroll", schedule)
            window.removeEventListener("resize", schedule)
            reduced.removeEventListener("change", schedule)
            page.removeEventListener("focusin", onFocus)
        }
    }, [root])

    return { clock, active }
}
