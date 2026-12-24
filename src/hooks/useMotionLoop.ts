import { useEffect, useRef, type RefObject } from "react"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

export type MotionLoopOptions = {
    /** Longest step handed to `onFrame`, in ms, so a tab waking from sleep does not leap ahead. */
    maxStep?: number
    onFrame: (dtMs: number) => void
    /** The loop just stopped (scrolled away, hidden tab, or motion reduced): paint a still state. */
    onRest?: (reduced: boolean) => void
}

/**
 * A requestAnimationFrame loop that only runs while its element is on screen, the tab is
 * visible and the visitor has not asked for reduced motion.
 */
export function useMotionLoop(owner: RefObject<HTMLElement | null>, options: MotionLoopOptions) {
    const latest = useRef(options)
    useEffect(() => {
        latest.current = options
    })

    useEffect(() => {
        const el = owner.current
        if (!el) return
        const reduced = window.matchMedia(REDUCED_MOTION)
        let visible = false, raf = 0, last = 0
        const running = () => visible && !document.hidden && !reduced.matches
        const tick = (now: number) => {
            const dt = last ? Math.min(latest.current.maxStep ?? 50, now - last) : 0
            last = now
            latest.current.onFrame(dt)
            raf = requestAnimationFrame(tick)
        }
        const sync = () => {
            if (running()) {
                if (!raf) raf = requestAnimationFrame(tick)
                return
            }
            cancelAnimationFrame(raf)
            raf = 0
            last = 0
            latest.current.onRest?.(reduced.matches)
        }
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            sync()
        })
        observer.observe(el)
        document.addEventListener("visibilitychange", sync)
        reduced.addEventListener("change", sync)
        return () => {
            cancelAnimationFrame(raf)
            observer.disconnect()
            document.removeEventListener("visibilitychange", sync)
            reduced.removeEventListener("change", sync)
        }
    }, [owner])
}
