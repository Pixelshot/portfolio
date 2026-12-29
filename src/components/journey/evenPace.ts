import { mix, ramp, type Key } from "@/lib/math"
import { chapterStart, LAST_OF_CLIMB } from "./chapters"
import { planClock } from "./flight"

/**
 * A frame of the crossing takes four times the scrolling of one of the climb. Whoever scrolls passes from one to the other
 * without noticing, but a flight that counts frames would turn the ship four times as fast from one moment to the next.
 * So whatever flies by itself counts in even time: the same as the clock, except around that change. There the turn runs
 * at one gentle speed, a little slower than the rest of the flight.
 */
const CHANGE = chapterStart("space"), FROM = CHANGE - LAST_OF_CLIMB.length, TO = CHANGE + 0.6

/** How fast the view moves in the middle of the turn, against the rest of the flight. */
const GENTLE = 0.53
const STEP = 0.02

const wantedSpeed = (clock: number) => 1 - (1 - GENTLE) * ramp(clock, FROM, CHANGE) * (1 - ramp(clock, CHANGE, TO))

/** The even time at each point of the clock, all along the change. */
const TIMES = Array.from({ length: Math.round((TO - FROM) / STEP) }, (_, i) => FROM + i * STEP).reduce<Key[]>((times, from) => {
    const to = from + STEP, takes = (planClock(to) - planClock(from)) / wantedSpeed(from + STEP / 2)
    return [...times, [to, times[times.length - 1][1] + takes]]
}, [[FROM, FROM]])

/** Reads the table from the clock (0) to even time (1), or the other way. On either side of it both run alike. */
function convert(at: number, by: 0 | 1) {
    const into = by ? 0 : 1, last = TIMES[TIMES.length - 1]
    if (at <= FROM) return at
    if (at >= last[by]) return at - last[by] + last[into]
    const next = TIMES.findIndex((key) => key[by] > at), before = TIMES[next - 1], after = TIMES[next]
    return mix(before[into], after[into], (at - before[by]) / (after[by] - before[by]))
}

export const evenTime = (clock: number) => convert(clock, 0)
export const clockOf = (even: number) => convert(even, 1)
