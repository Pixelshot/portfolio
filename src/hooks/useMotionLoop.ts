import { useEffect, useEffectEvent, type RefObject } from "react"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

type MotionLoop = {
    /** Longest step handed to `onFrame`, in ms, so a tab waking from sleep does not leap ahead. */
    maxStep: number
    /** How many ms there should be between two frames right now. A screen that refreshes more often skips some. */
    pace: () => number
    onFrame: (dtMs: number) => void
    /** The loop just stopped (scrolled away, hidden tab, or motion reduced): paint a still state. */
    onRest: (reduced: boolean) => void
}

/** Refreshes never come exactly on time: this many ms late is still in time. */
const SLACK = 2

/** Calls `onFrame` between `start` and `stop`, before every repaint that `pace` has room for. */
function createFrames({ maxStep, pace, onFrame }: Omit<MotionLoop, "onRest">) {
    let raf = 0, last = 0, refreshed = 0
    const tick = (now: number) => {
        // Only skip this one if the next still comes in time. So a screen of 90 a second keeps all of them, rather than drop to 45.
        const next = now + (now - refreshed)
        refreshed = now
        raf = requestAnimationFrame(tick)
        if (last && next - last <= pace() + SLACK) return
        const dt = last ? Math.min(maxStep, now - last) : 0
        last = now
        onFrame(dt)
    }
    return {
        start() {
            if (!raf) raf = requestAnimationFrame(tick)
        },
        stop() {
            cancelAnimationFrame(raf)
            raf = last = refreshed = 0
        },
    }
}

/** Watches whether there is anyone to move for, and runs the loop only then. Returns how to stop watching. */
function runWhileSeen(el: HTMLElement, { onRest, ...loop }: MotionLoop) {
    const reduced = window.matchMedia(REDUCED_MOTION), frames = createFrames(loop), listening = new AbortController()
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
    const onFrame = useEffectEvent(events.onFrame), pace = useEffectEvent(events.pace), onRest = useEffectEvent(events.onRest)
    useEffect(() => {
        if (!owner.current) return
        return runWhileSeen(owner.current, { maxStep, pace: () => pace(), onFrame: (dt) => onFrame(dt), onRest: (reduced) => onRest(reduced) })
    }, [owner, maxStep])
}
