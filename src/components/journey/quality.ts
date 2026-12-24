/** Frames per reading. Long enough to shrug off a hiccup, short enough to react within a second or so. */
const SAMPLE = 40
/** A frame slower than this misses more than one screen refresh in two. */
const SLOW = 24, QUICK = 19
/** Readings to sit out after an attempt that did not help. It doubles each time, so the picture settles. */
const PATIENCE = 24

/**
 * Picks how many pixels to draw. A device that cannot keep up gets fewer pixels rather than fewer frames, but only
 * while that makes it faster (a tablet saving power holds every page to 30 a second), and sharpness comes back
 * once there has been room for it for a while. Feed `next` each frame's length in ms; it answers with the pixel ratio to use.
 */
export function createQuality(best: number, floor = Math.min(best, 1)) {
    let ratio = best, times: number[] = [], waiting = 0, patience = PATIENCE, easy = 0
    let trial: { from: number; time: number } | null = null
    const middle = () => times.sort((a, b) => a - b)[times.length >> 1]
    return {
        next(dt: number) {
            if (dt <= 0) return ratio
            times.push(dt)
            if (times.length < SAMPLE) return ratio
            const time = middle()
            times = []
            if (trial) {
                const { from, time: before } = trial
                trial = null
                const lowered = ratio < from
                // Fewer pixels must buy speed, and more pixels must not cost any.
                if (lowered ? time > before * 0.9 : time > SLOW) {
                    ratio = from
                    waiting = patience
                    patience *= 2
                    return ratio
                }
            }
            if (waiting > 0) waiting--
            else if (time > SLOW && ratio > floor) {
                trial = { from: ratio, time }
                ratio = Math.max(floor, ratio * 0.8)
                easy = 0
            } else if (time < QUICK && ratio < best && ++easy > 5) {
                easy = 0
                trial = { from: ratio, time }
                ratio = Math.min(best, ratio * 1.25)
            }
            return ratio
        },
    }
}
