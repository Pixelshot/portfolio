import { useEffect, useRef, useState, type RefObject } from "react"
import { REDUCED_MOTION } from "@/hooks/useMotionLoop"
import { createFollower } from "./follow"
import { createPageDrive } from "./pageDrive"
import { activeStop } from "./scrollDrive"
import { createTrip } from "./trip"

/** Tells the 3D view that the clock moved. It only needs telling while its own loop is off. */
export const CLOCK_EVENT = "journey:clock"

/** What moves the page's frames along with the 3D view. Both answer with the clock to show. */
export type Flight = {
    /** One picture further, `dt` ms after the last. */
    step: (dt: number) => number
    /** Straight to where the page is. */
    cut: () => number
    /** Sets off for `clock`, as a menu link does. False with reduced motion: then there is nothing to fly. */
    travel: (clock: number) => boolean
}

/** How long the page has stood still, in ms. With a finger on the screen it never does. */
function watchScrolling(signal: AbortSignal, onScroll: () => void) {
    const listen = { passive: true, signal }
    let last = 0, touching = false
    window.addEventListener("scroll", () => {
        last = performance.now()
        onScroll()
    }, listen)
    window.addEventListener("touchstart", () => { touching = true }, listen)
    for (const end of ["touchend", "touchcancel"]) window.addEventListener(end, () => {
        touching = false
        last = performance.now()
    }, listen)
    return () => (touching ? 0 : performance.now() - last)
}

/** Flies the page's frames after its scrolling, and calls `onShow` for every new clock. */
function createFlight(page: HTMLElement, signal: AbortSignal, onShow: (clock: number) => void): Flight {
    const drive = createPageDrive(page), follower = createFollower(), trip = createTrip(signal), reduced = window.matchMedia(REDUCED_MOTION)
    const tell = () => window.dispatchEvent(new Event(CLOCK_EVENT)), stillFor = watchScrolling(signal, tell)
    let shown = -1
    window.addEventListener("resize", tell, { signal })
    const show = (clock: number) => {
        if (clock !== shown) {
            drive.write(clock)
            onShow(clock)
        }
        return shown = clock
    }
    page.addEventListener("focusin", ({ target }) => {
        if (!reduced.matches) drive.follow(target as HTMLElement)
    }, { signal })
    return {
        travel(clock) {
            if (!reduced.matches) trip.start(shown, clock)
            return !reduced.matches
        },
        step(dt) {
            const underway = trip.step(dt), place = underway ?? follower.settle(stillFor())
            // Nothing on screen moves with the page itself, so putting it back does not show.
            if (place !== null) drive.scrollTo(place)
            return show(underway === null ? follower.step(place ?? drive.read(), dt) : follower.cut(underway))
        },
        cut: () => show(follower.cut(reduced.matches ? drive.readStill() : drive.read())),
    }
}

/** Owns the page's scroll. Returns the flight that follows it, for the 3D view to run, and the current stop in the menu. */
export function useJourneyScroll(root: RefObject<HTMLElement | null>) {
    const flight = useRef<Flight | null>(null)
    const [active, setActive] = useState("")
    useEffect(() => {
        if (!root.current) return
        const listening = new AbortController()
        flight.current = createFlight(root.current, listening.signal, (clock) => setActive(activeStop(clock)))
        flight.current.cut()
        return () => {
            flight.current = null
            listening.abort()
        }
    }, [root])
    return { flight, active }
}
