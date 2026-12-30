import { clamp, ease, mix } from "@/lib/math"
import { clockOf, evenTime } from "./evenPace"

/**
 * The flight that a menu link makes: along the whole way there, forward or back, however far it is. The browser's own smooth
 * scrolling is no use here. It outruns the flight, which then takes it for scrolling that has stopped halfway.
 */

/** How long a trip takes, in ms: some time to set off and arrive, and some for every frame on the way, up to a limit. */
const TIME = { base: 2000, perFrame: 290, most: 10000 }

/** Ends by itself on arrival, or when told to stop. */
export function createTrip() {
    let trip: { from: number; to: number; takes: number; passed: number } | null = null
    return {
        start(from: number, to: number) {
            trip = { from, to, takes: clamp(TIME.base + Math.abs(to - from) * TIME.perFrame, 0, TIME.most), passed: 0 }
        },
        stop: () => { trip = null },
        isUnderway: () => trip !== null,
        /** The clock `dt` ms further on, or null when there is no trip. */
        step(dt: number) {
            if (!trip) return null
            const { from, to, takes } = trip, passed = trip.passed += dt
            if (passed >= takes) trip = null
            return clockOf(mix(evenTime(from), evenTime(to), ease(passed / takes)))
        },
    }
}
