import { useEffect, useEffectEvent, type RefObject } from "react"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

type MotionLoop = {
    /** Longest step handed to `onFrame`, in ms, so a tab waking from sleep does not leap ahead. */
    maxStep: number
    onFrame: (dtMs: number) => void
    /** The loop just stopped (scrolled away, hidden tab, or motion reduced): paint a still state. */
    onRest: (reduced: boolean) => void
}

/** Calls `onFrame` before every repaint between `start` and `stop`. */
function createFrames(maxStep: number, onFrame: (dtMs: number) => void) {
    let raf = 0, last = 0
    const tick = (now: number) => {
        const dt = last ? Math.min(maxStep, now - last) : 0
        last = now
        onFrame(dt)
        raf = requestAnimationFrame(tick)
    }
    return {
        start() {
            if (!raf) raf = requestAnimationFrame(tick)
        },
        stop() {
            cancelAnimationFrame(raf)
            raf = last = 0
        },
    }
}

/** Watches whether there is anyone to move for, and runs the loop only then. Returns how to stop watching. */
function runWhileSeen(el: HTMLElement, { maxStep, onFrame, onRest }: MotionLoop) {
    const reduced = window.matchMedia(REDUCED_MOTION), frames = createFrames(maxStep, onFrame), listening = new AbortController()
    let visible = false
    const sync = () => {
        if (visible && !document.hidden && !reduced.matches) return frames.start()
        frames.stop()
        onRest(reduced.matches)
    }
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        sync()
    })
    observer.observe(el)
    document.addEventListener("visibilitychange", sync, listening)
    reduced.addEventListener("change", sync, listening)
    return () => {
        frames.stop()
        observer.disconnect()
        listening.abort()
    }
}

/**
 * A requestAnimationFrame loop that only runs while its element is on screen, the tab is
 * visible and the visitor has not asked for reduced motion.
 */
export function useMotionLoop(owner: RefObject<HTMLElement | null>, { maxStep, ...events }: MotionLoop) {
    const onFrame = useEffectEvent(events.onFrame), onRest = useEffectEvent(events.onRest)
    useEffect(() => {
        if (!owner.current) return
        return runWhileSeen(owner.current, { maxStep, onFrame: (dt) => onFrame(dt), onRest: (reduced) => onRest(reduced) })
    }, [owner, maxStep])
}
