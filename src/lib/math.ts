/** Small pure helpers shared by the scroll drive and the 3D scene. */
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
export const mix = (from: number, to: number, t: number) => from + (to - from) * t
/** Smoothstep: eases in and out over 0..1. */
export const ease = (value: number) => {
    const t = clamp(value)
    return t * t * (3 - 2 * t)
}
/** An eased 0..1 ramp while `value` crosses [from, to]. */
export const ramp = (value: number, from: number, to: number) => ease((value - from) / (to - from))

export type Key = readonly [at: number, value: number]

/** How far something gets by `at` when its speed changes evenly from key to key and then stays as it is. */
export function distance(speeds: readonly Key[], at: number): number {
    return speeds.reduce((sum, [from, speed], i) => {
        const [to, next] = speeds[i + 1] ?? [Infinity, speed], time = Math.max(0, Math.min(at, to) - from)
        return sum + time * (time ? mix(speed, next, time / (to - from) / 2) : 0)
    }, 0)
}

/**
 * Reads a keyframe table at `at`. Monotone cubic: the motion flows through each key without
 * stopping, and never overshoots the values either side of it.
 */
export function track(keys: readonly Key[], at: number): number {
    const last = keys.length - 1
    if (at <= keys[0][0]) return keys[0][1]
    if (at >= keys[last][0]) return keys[last][1]
    let i = 0
    while (at > keys[i + 1][0]) i++
    const slope = (j: number) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0])
    const tangent = (j: number) => {
        if (j === 0 || j === last) return 0
        const before = slope(j - 1), after = slope(j)
        return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
    }
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1]
    const span = t1 - t0, t = (at - t0) / span, t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * span * tangent(i)
        + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * span * tangent(i + 1)
}
