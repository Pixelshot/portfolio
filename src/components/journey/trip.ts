import { clamp, ease, mix } from "@/lib/math"

/**
 * The flight that a menu link makes: along the whole way there, forward or back, however far it is. The browser's own smooth
 * scrolling is no use here. It outruns the flight, which then takes it for scrolling that has stopped halfway.
 */

/** How long a trip takes, in ms: some time to set off and arrive, and some for every frame on the way, up to a limit. */
const TIME = { base: 2000, perFrame: 290, most: 10000 }

/** Everything a visitor does to take over the scrolling. */
const TAKE_OVER = ["wheel", "touchstart", "pointerdown", "keydown"]

/** Ends by itself on arrival, or as soon as the visitor scrolls. `signal` stops the listening for that. */
export function createTrip(signal: AbortSignal) {
    let trip: { from: number; to: number; takes: number; passed: number } | null = null
    for (const act of TAKE_OVER) window.addEventListener(act, () => { trip = null }, { passive: true, signal })
    return {
        start(from: number, to: number) {
            trip = { from, to, takes: clamp(TIME.base + Math.abs(to - from) * TIME.perFrame, 0, TIME.most), passed: 0 }
        },
        /** The clock `dt` ms further on, or null when there is no trip. */
        step(dt: number) {
            if (!trip) return null
            const { from, to, takes } = trip, passed = trip.passed += dt
            if (passed >= takes) trip = null
            return mix(from, to, ease(passed / takes))
        },
    }
}
