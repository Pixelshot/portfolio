import { useEffect, useRef, useState, type RefObject } from "react"
import { REDUCED_MOTION } from "@/hooks/useMotionLoop"
import { createAutopilot, hasLanded } from "./autopilot"
import { createFollower } from "./follow"
import { createPageDrive } from "./pageDrive"
import { activeStop } from "./scrollDrive"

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
    /** Plays the journey from where it is now, or pauses it. */
    togglePlay: () => void
}

/** What there is to hear from the flight. */
type Listeners = { onShow: (clock: number) => void; onPlaying: (playing: boolean) => void }

/** Where in the journey the page is, for the play buttons: the first screen has its own. */
export type Place = "pad" | "flying" | "landed"
/** The clock at which the first screen's words start to leave. */
const LEAVING = 0.6
const placeAt = (clock: number): Place => {
    if (clock < LEAVING) return "pad"
    return hasLanded(clock) ? "landed" : "flying"
}

const tell = () => window.dispatchEvent(new Event(CLOCK_EVENT))

/** Watches what moves the page. */
function watchScrolling(signal: AbortSignal) {
    const listen = { passive: true, signal }
    let last = 0, touching = false, byHand = false, untouched = true
    window.addEventListener("scroll", () => {
        last = performance.now()
        tell()
    }, listen)
    for (const act of ["wheel", "keydown", "touchstart", "pointerdown", "click"]) window.addEventListener(act, () => { untouched = false }, listen)
    window.addEventListener("wheel", () => { byHand = true }, listen)
    window.addEventListener("keydown", () => { byHand = false }, listen)
    window.addEventListener("touchstart", () => { touching = byHand = true }, listen)
    for (const end of ["touchend", "touchcancel"]) window.addEventListener(end, () => {
        touching = false
        last = performance.now()
    }, listen)
    return {
        /** Nobody did anything yet. If the page moves, the browser is opening it where it should be: at a link's place, or where it was before. */
        isUntouched: () => untouched,
        /** How long the page has stood still, in ms. With a finger on the screen it never does. */
        stillFor: () => (touching ? 0 : performance.now() - last),
        /** Whether a finger or a wheel set it off. If not it was sent somewhere: by the End key, the scrollbar or a tap on the status bar. */
        isByHand: () => byHand,
        /** The flight is where the page is. Whatever moves the page next is new. */
        arrived: () => { byHand = false },
    }
}

/** Calls `onTurn` when the screen gets another width, as it does on its side or unfolded, and not just browser bars that come or go. */
function watchTurning(signal: AbortSignal, onTurn: () => void) {
    let width = window.innerWidth
    window.addEventListener("resize", () => {
        if (window.innerWidth !== width) onTurn()
        width = window.innerWidth
        tell()
    }, { signal })
}

/** Being sent somewhere is worth a flight all the way. Scrolling by hand that far only leads to the next stop. */
function createSender(scrolling: ReturnType<typeof watchScrolling>, follower: ReturnType<typeof createFollower>, autopilot: ReturnType<typeof createAutopilot>) {
    return (shown: number, still: number) => {
        const left = follower.leftBehind(still)
        if (left !== null && !scrolling.isByHand() && !autopilot.isFlying()) autopilot.flyTo(shown, left)
        if (follower.hasArrived(still)) scrolling.arrived()
    }
}

/** Flies the page's frames after its scrolling, and calls `onShow` for every new clock. */
function createFlight(page: HTMLElement, signal: AbortSignal, { onShow, onPlaying }: Listeners): Flight {
    const drive = createPageDrive(page), follower = createFollower(), autopilot = createAutopilot(signal, onPlaying), reduced = window.matchMedia(REDUCED_MOTION)
    const scrolling = watchScrolling(signal), sendOn = createSender(scrolling, follower, autopilot)
    let shown = -1
    const show = (clock: number) => {
        if (clock === shown) return clock
        drive.write(clock)
        onShow(clock)
        return shown = clock
    }
    // On its side the page has another length. The flight stays where it is, and the page goes along.
    watchTurning(signal, () => reduced.matches || drive.scrollTo(shown))
    page.addEventListener("focusin", ({ target }) => reduced.matches || drive.follow(target as HTMLElement), { signal })
    return {
        travel(clock) {
            if (!reduced.matches) autopilot.flyTo(shown, clock)
            return !reduced.matches
        },
        togglePlay: () => autopilot.toggle(shown),
        step(dt) {
            if (scrolling.isUntouched()) return show(follower.cut(drive.read()))
            const still = scrolling.stillFor()
            sendOn(shown, still)
            const underway = autopilot.step(shown, dt), place = underway ?? follower.settle(still)
            // Nothing on screen moves with the page itself, so putting it back does not show.
            if (place !== null) drive.scrollTo(place)
            return show(underway === null ? follower.step(place ?? drive.read(), dt) : follower.cut(underway))
        },
        cut: () => show(follower.cut(reduced.matches ? drive.readStill() : drive.read())),
    }
}

/** Owns the page's scroll. Returns the flight that follows it, for the 3D view to run, and what the menu and the play buttons show. */
export function useJourneyScroll(root: RefObject<HTMLElement | null>) {
    const flight = useRef<Flight | null>(null)
    const [active, setActive] = useState(""), [playing, setPlaying] = useState(false), [place, setPlace] = useState<Place>("pad")
    useEffect(() => {
        if (!root.current) return
        const listening = new AbortController()
        flight.current = createFlight(root.current, listening.signal, {
            onPlaying: setPlaying,
            onShow(clock) {
                setActive(activeStop(clock))
                setPlace(placeAt(clock))
            },
        })
        flight.current.cut()
        return () => {
            flight.current = null
            listening.abort()
        }
    }, [root])
    return { flight, active, playing, place }
}
