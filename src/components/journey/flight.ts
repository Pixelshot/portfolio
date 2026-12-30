import { clamp, distance, mix, ramp, track, type Key } from "@/lib/math"
import { chapterStart, JOURNEY_END, LAST_OF_CLIMB, moonClock, TOUCHDOWN, UNHURRIED } from "./chapters"
import { EXIT } from "./stroll"

/**
 * The flight plan: where the rocket, camera, sky and planets are at a given flight clock.
 * Pure numbers only. Frame n spans clock n..n+1 and its caption is fully visible n+0.2..n+0.8.
 *
 * Units: the stack stands with its engines at y = 0. The booster is 7 tall, the ship on top runs
 * from 7.6 to 11.2. The rocket never leaves the origin; the world moves past it.
 */
export const CLOCK = { ignition: 1, liftoff: 1.95, cloudTop: 3.9, staging: 8.95, pitchOver: 12.7, arrival: 18.3, touchdown: 19.3 }

const SPACE = chapterStart("space"), MOON = chapterStart("moon")

/**
 * How fast the plan runs for every frame of the page, from the last screen of the climb on. A frame of the crossing takes
 * four times the scrolling of one of the climb, so the climb first slows down to a quarter. The cruise then runs slower the
 * more projects there are, and picks up for the Moon, down to its surface.
 */
function planSpeeds(): Key[] {
    const slowing = [0.6, 2.2] as const, gaining = [1.5, 0.5] as const, frames = MOON - SPACE, planned = 18 - 13, landing = 1 / UNHURRIED.descent
    // While it changes speed, half of the time counts for the speed before and half for the one after.
    const slowed = (slowing[0] + slowing[1]) / 2, gained = (gaining[0] + gaining[1]) / 2
    const cruise = (planned - slowed - gained * landing) / (frames - slowed - gained)
    return [
        [SPACE - LAST_OF_CLIMB.length, 1], [SPACE, 0.25],
        [SPACE, 1], [SPACE + slowing[0], 1], [SPACE + slowing[1], cruise], [MOON - gaining[0], cruise], [MOON - gaining[1], landing],
        // The ship stands still here, so the change does not show.
        [moonClock(TOUCHDOWN), landing], [moonClock(TOUCHDOWN), 1 / UNHURRIED.landed],
    ]
}
const SPEEDS = planSpeeds()

/**
 * This plan is written for a launch of three frames and a crossing of four projects, with the Moon chapter at 18. With more
 * or fewer headlines or projects, the lift-off or the cruise takes longer or shorter and everything after it moves along:
 * this turns the page's clock into the plan's. It changes speed only gradually, or the whole view would lurch.
 */
export function planClock(page: number) {
    const launch = 3, away = 2, added = chapterStart("background") - launch
    if (page <= away) return page
    // Half of the climb to the clouds goes with the second line, the rest with everything after it.
    const half = added ? 2.5 : launch
    if (page < launch) return mix(away, half, page - away)
    if (page < launch + added) return mix(half, launch, (page - launch) / added)
    return page < SPEEDS[0][0] ? page - added : 12 + distance(SPEEDS, page)
}

/** The page's clock when the plan's says `plan`: the way back, found by halving. */
export function pageClock(plan: number) {
    let from = 0, to = JOURNEY_END
    for (let i = 0; i < 24; i++) {
        const middle = (from + to) / 2
        if (planClock(middle) < plan) from = middle
        else to = middle
    }
    return to
}

/** The stars start to slide gently, always pass at one speed, that of the page's clock, and come to rest gently near the Moon. */
const SLIDING: Key[] = [[SPACE, 0], [SPACE + 0.8, 1], [MOON, 1], [MOON + 0.6, 0]]
/** How far along the crossing it is, 0..1: slides the stars. */
export const travelAt = (page: number) => clamp(distance(SLIDING, page) / distance(SLIDING, MOON + 0.6))

type Shot = {
    at: number
    /** Orbit around the focus point, in degrees, and the distance from it. */
    az: number; el: number; dist: number
    /** Height of the focus point on the rocket. */
    focus: number
    /** Where the focus lands on screen, -1..1 from the centre, for wide and for tall screens. */
    wide: readonly [x: number, y: number]
    tall: readonly [x: number, y: number]
}

const SHOTS: readonly Shot[] = [
    { at: 0, az: -24, el: 1, dist: 27, focus: 5.6, wide: [0.42, 0], tall: [0.1, 0.24] },
    // Down to the engines in one even move, from early in the count until the fire has settled. The height comes down while the
    // camera is still far away: close by, the same drop would rush past.
    // Tall screens look on from further back and so from lower: keep that above the platform's handrail.
    { at: 0.4, az: -18, el: -1, dist: 21.5, focus: 4.9, wide: [0.41, 0.01], tall: [0.1, 0.29] },
    { at: 0.8, az: -7, el: -8, dist: 13.6, focus: 3.3, wide: [0.33, 0.08], tall: [0.09, 0.42] },
    { at: 1.2, az: 8, el: -20, dist: 7, focus: 1.3, wide: [0.16, 0.24], tall: [0.05, 0.42] },
    { at: 1.6, az: 22, el: -28, dist: 3.7, focus: 0.05, wide: [0.01, 0.39], tall: [0, 0.34] },
    { at: 1.8, az: 27, el: -28, dist: 3.6, focus: 0, wide: [0, 0.4], tall: [0, 0.34] },
    { at: 2.5, az: 14, el: -2, dist: 42, focus: 5.4, wide: [0, 0.4], tall: [0, 0.4] },
    // Holds the ship above the last line of the headline.
    { at: 2.84, az: 3, el: 1, dist: 45, focus: 5.4, wide: [0, 0.44], tall: [0, 0.44] },
    { at: 3.36, az: -26, el: 8, dist: 18.5, focus: 8, wide: [0.46, 0], tall: [0.2, 0.34] },
    { at: 4.5, az: -44, el: 13, dist: 17, focus: 8, wide: [0.44, 0], tall: [0.2, 0.32] },
    { at: 5.5, az: -14, el: 21, dist: 35, focus: 3.5, wide: [0.44, 0], tall: [0.25, 0.32] },
    { at: 6.5, az: 24, el: 25, dist: 17, focus: 7.6, wide: [0.46, 0], tall: [0.25, 0.3] },
    { at: 7.5, az: 58, el: 31, dist: 12.5, focus: 8.6, wide: [0.46, 0], tall: [0.25, 0.32] },
    { at: 8.5, az: 28, el: 27, dist: 33, focus: 4, wide: [0.44, 0.06], tall: [0.2, 0.26] },
    { at: 9.5, az: 4, el: 37, dist: 23, focus: 7, wide: [0.42, 0.14], tall: [0.2, 0.36] },
    { at: 10.5, az: -30, el: 34, dist: 13.5, focus: 9, wide: [0.46, 0.05], tall: [0.2, 0.42] },
    { at: 11.5, az: -14, el: 5, dist: 6.4, focus: 10, wide: [0.46, -0.02], tall: [0.3, 0.28] },
    { at: 12.5, az: -40, el: 30, dist: 11.5, focus: 9.3, wide: [0.46, 0.05], tall: [0.1, 0.36] },
    { at: 13.5, az: 0, el: 5, dist: 14, focus: 9.4, wide: [-0.12, -0.56], tall: [0, -0.5] },
    { at: 13.74, az: 0, el: 5, dist: 14, focus: 9.4, wide: [-0.12, -0.56], tall: [0, -0.5] },
    { at: 14.3, az: 0, el: 3, dist: 46, focus: 9.4, wide: [0, 0], tall: [0, 0] },
    { at: 15.5, az: 0, el: 3, dist: 50, focus: 9.4, wide: [0, 0], tall: [0, 0] },
    { at: 16.5, az: 0, el: 3, dist: 50, focus: 9.4, wide: [0, 0], tall: [0, 0] },
    { at: 17.5, az: 0, el: 3, dist: 50, focus: 9.4, wide: [0, 0], tall: [0, 0] },
    { at: 18, az: 0, el: 11.8, dist: 47, focus: 9.4, wide: [0.07, 0], tall: [0, 0.07] },
    { at: 18.1, az: -0.4, el: 16, dist: 46.6, focus: 9.4, wide: [0.08, 0], tall: [0, 0.08] },
    { at: 18.2, az: -1.8, el: 23, dist: 46.2, focus: 9.4, wide: [0.09, 0], tall: [0, 0.09] },
    { at: 18.3, az: -4, el: 30, dist: 46, focus: 9.4, wide: [0.1, 0.03], tall: [0, 0.11] },
    // Down to the Moon: rise above the ship to look down on the surface, then sink with it to eye level. It turns no more
    // from here on and hardly drifts sideways: that slides the sky, and the Earth would seem to swing as it rises.
    // These heights, `DESCENT` and `arrival` together keep the Moon's edge sinking steadily under the ship. Change one alone and
    // it lurches, or bobs up and down.
    { at: 18.38, az: -5.8, el: 33.6, dist: 45.4, focus: 9.4, wide: [0.14, 0.1], tall: [0, 0.16] },
    { at: 18.46, az: -7.2, el: 35, dist: 44, focus: 9.4, wide: [0.2, 0.17], tall: [0, 0.24] },
    { at: 18.6, az: -8, el: 34, dist: 38, focus: 9.4, wide: [0.26, 0.18], tall: [0, 0.28] },
    { at: 18.8, az: -8, el: 23, dist: 30, focus: 9, wide: [0.28, 0.12], tall: [0, 0.36] },
    { at: 19.02, az: -8, el: 12, dist: 21, focus: 8.8, wide: [0.28, -0.02], tall: [0, 0.36] },
    { at: 19.3, az: -8, el: 5, dist: 15, focus: 8.6, wide: [0.28, -0.12], tall: [0, 0.32] },
    { at: 20, az: -8, el: 4, dist: 13.5, focus: 8.6, wide: [0.28, -0.12], tall: [0, 0.32] },
]

const column = (pick: (shot: Shot) => number): Key[] => SHOTS.map((shot) => [shot.at, pick(shot)])
const CAMERA = {
    az: column((s) => s.az), el: column((s) => s.el), dist: column((s) => Math.log(s.dist)), focus: column((s) => s.focus),
    wideX: column((s) => s.wide[0]), wideY: column((s) => s.wide[1]),
    tallX: column((s) => s.tall[0]), tallY: column((s) => s.tall[1]),
}

export function cameraAt(clock: number, tall: boolean) {
    return {
        az: track(CAMERA.az, clock),
        el: track(CAMERA.el, clock),
        // A tall screen is narrow, so step back a little to keep the same width in view.
        dist: Math.exp(track(CAMERA.dist, clock)) * (tall ? 1.25 : 1),
        focus: track(CAMERA.focus, clock),
        x: track(tall ? CAMERA.tallX : CAMERA.wideX, clock),
        y: track(tall ? CAMERA.tallY : CAMERA.wideY, clock),
    }
}

/** How far the ground has dropped away under the rocket. */
const CLIMB: Key[] = [[1.95, 0], [2.2, 2], [2.5, 11], [3, 60], [3.5, 120], [4, 200]]
/** Height above the Earth globe once it takes over from the launch site. */
const ORBIT: Key[] = [[3.6, 34], [5.5, 46], [8.5, 72], [10.5, 104], [12.5, 140], [13.5, 200]]
const THROTTLE: Key[] = [[1, 0], [1.25, 0.55], [1.9, 1], [8.75, 1], [8.9, 0], [9.2, 0], [9.5, 0.8], [12.6, 0.8], [13, 0.35], [18, 0.3], [18.38, 0.12], [18.66, 0.9], [19.2, 0.55], [19.3, 0]]
/** The Moon's centre on a wide screen (-1..1) and its radius as a share of half the screen height. */
const MOON_X: Key[] = [[12.6, 1.2], [13.5, 0.76], [15.5, 0.82], [17.8, 0.86], [18.3, 0.1]]
const MOON_Y: Key[] = [[12.6, -0.2], [13.5, -0.45], [14.5, -0.6], [16.6, -0.64], [17.4, -0.48], [17.8, -0.46], [18.3, -0.35]]
const MOON_SIZE: Key[] = [[12.6, 0.06], [13.5, 0.09], [15.5, 0.17], [17.3, 0.3], [17.7, 0.44], [18, 0.74], [18.3, 1.35]]

/**
 * It lies level for the crossing. As the Moon comes up it lifts its nose to about half past one on a clock face and turns
 * it away from the viewer, into the picture: that is what makes it head for the Moon and not past it. Close to the
 * surface it swings back and stands up to land on its engine. AWAY is in radians.
 */
const PITCH: Key[] = [[CLOCK.pitchOver, 0], [13.4, 1], [17.6, 1], [17.9, 0.9], [18.05, 0.84], [18.3, 0.74], [18.36, 0.62], [18.44, 0.4], [18.54, 0.19], [18.66, 0.06], [18.8, 0]]
const AWAY: Key[] = [[17.6, 0], [18, 0.95], [18.3, 1], [18.4, 0.7], [18.54, 0.12], [18.66, 0]]

/** Height above the landing site, all the way down from orbit. */
const DESCENT: Key[] = [[18.1, 345], [18.3, 215], [18.46, 200], [18.6, 180], [18.8, 84], [19, 24], [19.15, 6], [19.3, 0]]

/** Off the pad and up through the air. */
const climbAt = (clock: number) => ({
    climb: track(CLIMB, clock),
    orbit: track(ORBIT, clock),
    launchSite: clock < 3.7,
    throttle: track(THROTTLE, clock),
    /** The pad's smoke keeps rolling out after the rocket has gone. */
    smoke: clamp((clock - 1.05) / 1.9),
    /** 0 at sea level, 1 in vacuum: the plume widens and turns blue. */
    vacuum: ramp(clock, 4, 9),
    /** 1 = full atmosphere overhead, 0 = black sky. */
    air: 1 - ramp(clock, 3.2, 8.2),
    stars: ramp(clock, 5.5, 9.5),
    separation: clamp((clock - CLOCK.staging) / 1.1),
})

/** Through space, until the Moon fills the view. */
const cruiseAt = (clock: number) => ({
    /** 0 nose up, 1 nose pointing along the direction of travel. */
    pitch: track(PITCH, clock),
    /** How far the nose turns away from the viewer, toward the Moon. */
    away: track(AWAY, clock),
    moonX: track(MOON_X, clock),
    moonY: track(MOON_Y, clock),
    moonSize: track(MOON_SIZE, clock),
})

/** Down to the Moon's surface. */
const descentAt = (clock: number) => ({
    /** 0 out in space, 1 at the landing site: light, stars and the Moon itself change over along it. */
    arrival: ramp(clock, 18.13, 18.56),
    /** The landing site's own ground comes into focus over the Moon's map as it draws near. */
    ground: ramp(clock, 18.4, 18.74),
    /** The Earth climbs from behind the Moon's edge into the landing site's sky. */
    earthrise: ramp(clock, 18.56, 19.24),
    /** Quicker on a tall screen, where the hills come up right under it and would cover it again. */
    earthriseTall: ramp(clock, 18.56, 19.04),
    legs: ramp(clock, 18.74, 19.08),
    /** Height left above the landing site. */
    descent: track(DESCENT, clock),
    dust: ramp(clock, 18.95, 19.3),
    dustSettle: ramp(clock, 19.32, 19.62),
})

/** What the astronaut does once the ship is down. */
const moonwalkAt = (clock: number) => ({
    /** They move away from the window, just before the hatch opens. */
    leave: ramp(clock, 19.14, 19.31),
    /** The hatch swings open, the astronaut walks out to their spot, and the arm goes up to wave: each 0..1. */
    hatch: ramp(clock, 19.32, 19.46),
    walk: clamp((clock - 19.64) / 1.143, EXIT),
    wave: ramp(clock, 20.71, 20.87),
    /** The flag: its pole runs up, then the cloth is drawn out. */
    pole: ramp(clock, 19.52, 19.72),
    flag: clamp((clock - 19.68) / 0.21),
})

export const flightAt = (clock: number) => ({ ...climbAt(clock), ...cruiseAt(clock), ...descentAt(clock), ...moonwalkAt(clock) })
export type Flight = ReturnType<typeof flightAt>

const ALTITUDE: Key[] = [[1.95, 0], [2.5, 0.4], [3.5, 6], [4.5, 14], [5.5, 28], [6.5, 46], [7.5, 62], [8.5, 84], [9, 100], [10.5, 210], [12.5, 408], [13, 600]]
/** Where the crossing's countdown of kilometers starts and ends. It runs evenly in between, on the page's clock. */
const TO_MOON = { from: 384400, to: 270, start: SPACE, end: moonClock(0.46) }
const LANDING: Key[] = ([[0.46, TO_MOON.to], [0.6, 180], [0.8, 84], [1, 24], [1.15, 6], [1.3, 0]] as const).map(([part, km]) => [moonClock(part), km])
const leftAt = (page: number) => page > TO_MOON.end
    ? track(LANDING, page)
    : mix(TO_MOON.from, TO_MOON.to, (page - TO_MOON.start) / (TO_MOON.end - TO_MOON.start))
const LAYERS: readonly [until: number, name: string][] = [
    [12, "Troposphere"], [50, "Stratosphere"], [85, "Mesosphere"], [99.5, "Edge of space"], [Infinity, "Thermosphere"],
]

/**
 * The launch countdown: 10 from the first bit of scrolling, 0 as the engines light. Null before it starts and once the
 * fire has taken over.
 */
export function countdownAt(clock: number): number | null {
    const start = 0.015
    if (clock < start || clock > CLOCK.ignition + 0.1) return null
    return Math.max(0, Math.ceil(((CLOCK.ignition - clock) / (CLOCK.ignition - start)) * 10))
}

/** The instrument readout: what the flight computer would show. */
export function telemetryAt(page: number): { label: string; value: string } {
    const clock = planClock(page)
    if (clock < 1) return { label: "Launch pad", value: "Ready" }
    if (clock < CLOCK.liftoff) return { label: "Launch pad", value: "Ignition" }
    if (clock < 13) {
        const km = track(ALTITUDE, clock)
        return { label: LAYERS.find(([until]) => km < until)![1], value: `${km < 10 ? km.toFixed(1) : Math.round(km)} km` }
    }
    if (clock >= CLOCK.touchdown) return { label: "The Moon", value: "Landed" }
    const km = leftAt(page)
    return { label: "To the Moon", value: `${(km > 5000 ? Math.round(km / 100) * 100 : Math.round(km)).toLocaleString("en-US")} km` }
}
