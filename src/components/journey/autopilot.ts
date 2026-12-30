import { JOURNEY_END } from "./chapters"
import { clockOf, evenTime } from "./evenPace"
import { TOP_SPEED } from "./follow"
import { createTrip } from "./trip"

/** Flies for the visitor: the whole journey after a press of play, or a trip to a menu link. Scrolling takes over from both. */

/** Everything a visitor does to take over the scrolling. */
const TAKE_OVER = ["wheel", "touchstart", "pointerdown", "keydown"]

/** How long play takes to get up to speed, and to come to a stop again, in ms. */
const SOFTEN = 350
/** Slower than this, in frames a second, it stands still. */
const CREEP = 0.01

/** Pressing the play button is no scrolling. Without this a press would pause first, and then play again. */
function isPress(event: Event) {
    if (!(event.target instanceof Element && event.target.closest("[data-play]"))) return false
    return event instanceof KeyboardEvent ? event.key === "Enter" || event.key === " " : event.type !== "wheel"
}

/** Plays the journey at one speed from start to end: the most that the crossing ever scrolls at. */
function createPlayer(onPlaying: (playing: boolean) => void) {
    let playing = false, speed = 0
    const set = (next: boolean) => {
        if (next !== playing) onPlaying(playing = next)
    }
    /** At once: the visitor is scrolling. */
    const stop = () => {
        set(false)
        speed = 0
    }
    return {
        stop,
        isPlaying: () => playing,
        /** Returns whether it plays now. Pausing glides to a stop. */
        toggle() {
            set(!playing)
            return playing
        },
        /** The clock `dt` ms after it said `clock`, or null while standing still. */
        step(clock: number, dt: number) {
            speed += ((playing ? TOP_SPEED : 0) - speed) * (1 - Math.exp(-dt / SOFTEN))
            if (!playing && speed < CREEP) speed = 0
            if (speed === 0) return null
            const next = Math.min(JOURNEY_END, clockOf(evenTime(clock) + (speed * dt) / 1000))
            if (next === JOURNEY_END) stop()
            return next
        },
    }
}

/** `onPlaying` hears when play starts and when it stops, whatever the reason. `signal` ends the listening for scrolling. */
export function createAutopilot(signal: AbortSignal, onPlaying: (playing: boolean) => void) {
    const trip = createTrip(), player = createPlayer(onPlaying)
    for (const act of TAKE_OVER) window.addEventListener(act, (event) => {
        trip.stop()
        if (!isPress(event)) player.stop()
    }, { passive: true, signal })
    return {
        isFlying: () => trip.isUnderway() || player.isPlaying(),
        flyTo(from: number, to: number) {
            player.stop()
            trip.start(from, to)
        },
        /** Plays on from `clock`, or pauses. After the landing it flies back to the pad first and plays from there. */
        toggle(clock: number) {
            if (player.toggle() && hasLanded(clock)) trip.start(clock, 0)
        },
        /** The clock `dt` ms after it said `clock`, or null when the visitor is flying. */
        step: (clock: number, dt: number) => trip.step(dt) ?? player.step(clock, dt),
    }
}

/** Whether the journey is over. The menu's link to the landing stops a little short of the end. */
export const hasLanded = (clock: number) => clock > JOURNEY_END - 0.06
