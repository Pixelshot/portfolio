import { useEffect, useRef, useState, type RefObject } from "react"
import { REDUCED_MOTION } from "@/hooks/useMotionLoop"
import { createPageDrive } from "./pageDrive"
import { activeStop } from "./scrollDrive"

/** Tells the 3D view that the clock moved. It only needs telling while its own loop is off. */
export const CLOCK_EVENT = "journey:clock"

/** Follows the page's scrolling, at most once per repaint, and calls `onClock` each time. Returns how to stop. */
function followScroll(page: HTMLElement, onClock: (clock: number) => void) {
    const drive = createPageDrive(page), reduced = window.matchMedia(REDUCED_MOTION), listening = new AbortController()
    let raf = 0
    const update = () => {
        raf = 0
        const clock = reduced.matches ? drive.readStill() : drive.read()
        drive.write(clock)
        onClock(clock)
    }
    const schedule = () => {
        if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", schedule, { passive: true, signal: listening.signal })
    window.addEventListener("resize", schedule, listening)
    reduced.addEventListener("change", schedule, listening)
    page.addEventListener("focusin", ({ target }) => {
        if (!reduced.matches) drive.follow(target as HTMLElement)
    }, listening)
    return () => {
        cancelAnimationFrame(raf)
        listening.abort()
        drive.stop()
    }
}

/** Owns the page's scroll. Returns the live flight clock and the current stop in the menu. */
export function useJourneyScroll(root: RefObject<HTMLElement | null>) {
    const clock = useRef(0)
    const [active, setActive] = useState("")
    useEffect(() => {
        if (!root.current) return
        return followScroll(root.current, (now) => {
            clock.current = now
            setActive(activeStop(now))
            window.dispatchEvent(new Event(CLOCK_EVENT))
        })
    }, [root])
    return { clock, active }
}
