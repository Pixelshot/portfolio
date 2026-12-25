import { clamp, ease } from "@/lib/math"
import { CROSSINGS } from "./course"

/** How far through a lane change the ship is, and which one; null while it holds a lane. */
export function crossingAt(clock: number) {
    const index = CROSSINGS.findIndex(([from, to]) => clock > from && clock < to)
    if (index < 0) return null
    const [from, to] = CROSSINGS[index]
    return { index, progress: (clock - from) / (to - from) }
}

export type Stunt = {
    /** Turn about the ship's long axis, in radians. A whole number of turns, so it ends as it began. */
    roll: number
    /** 0..1: how far the ship swings out around its path and tips its nose. With the roll it flies a corkscrew. */
    swing: number
}
const LEVEL: Stunt = { roll: 0, swing: 0 }

/** A 360-degree roll (or two) through the middle of a lane change. `turns` below 0 rolls the other way. */
export function rollAt(progress: number, turns: number): Stunt {
    const t = clamp((progress - 0.1) / 0.8)
    return { roll: ease(t) * turns * Math.PI * 2, swing: Math.sin(t * Math.PI) ** 2 }
}

/**
 * Decides, each time a lane change begins, whether to show off. About half of them get a spin:
 * less often straight after one, and never more than two plain changes in a row. The way out toward the Moon never does:
 * a spin swings the nose, and there it has to stay on the Moon.
 */
export function createStunts(random: () => number = Math.random) {
    let current = -1, turns = 0, plain = 1
    return (clock: number): Stunt => {
        const crossing = crossingAt(clock)
        if (!crossing || crossing.index === CROSSINGS.length - 1) {
            current = -1
            return LEVEL
        }
        if (crossing.index !== current) {
            current = crossing.index
            const spin = plain >= 2 || random() < (plain ? 0.6 : 0.25)
            plain = spin ? 0 : plain + 1
            turns = spin ? (random() < 0.5 ? -1 : 1) * (random() < 0.3 ? 2 : 1) : 0
        }
        return turns ? rollAt(crossing.progress, turns) : LEVEL
    }
}
