/** Frames per reading. Long enough to shrug off a hiccup, short enough to react within a second or so. */
const SAMPLE = 40
/** Slower than this, a frame has missed a screen refresh. */
const SLOW = 24, QUICK = 19
/** Readings to sit out after an attempt that did not help. It doubles each time, so the picture settles. */
const PATIENCE = 24

type Trial = { from: number; time: number }

/** Fewer pixels must buy speed, and more pixels must not cost any. */
const failed = (trial: Trial, ratio: number, time: number) => (ratio < trial.from ? time > trial.time * 0.9 : time > SLOW)

/**
 * Collects frame times. Every `SAMPLE` frames it answers with one that a quarter of them are slower than, and with null in
 * between. The middle one would hide a device that misses four frames in ten, which already looks choppy.
 */
function createSampler() {
    let times: number[] = []
    return (dt: number) => {
        times.push(dt)
        if (times.length < SAMPLE) return null
        const typical = times.sort((a, b) => a - b)[Math.floor(times.length * 0.75)]
        times = []
        return typical
    }
}

/**
 * Picks how many pixels to draw. A device that cannot keep up gets fewer pixels rather than fewer frames, but only
 * while that makes it faster (a tablet saving power holds every page to 30 a second), and sharpness comes back
 * once there has been room for it for a while. Call the result with each frame's length in ms: it answers with the pixel ratio to use.
 */
export function createQuality(best: number, floor = Math.min(best, 1)) {
    const sample = createSampler()
    let ratio = best, waiting = 0, patience = PATIENCE, easy = 0, trial: Trial | null = null

    const attempt = (next: number, time: number) => {
        trial = { from: ratio, time }
        ratio = next
        easy = 0
    }
    /** Takes back an attempt that did not help, and waits longer before the next one. */
    const undo = ({ from }: Trial) => {
        ratio = from
        waiting = patience
        patience *= 2
    }
    const judge = (time: number) => {
        const last = trial
        trial = null
        if (last && failed(last, ratio, time)) undo(last)
        else if (waiting > 0) waiting--
        else retune(time)
    }
    const retune = (time: number) => {
        if (time > SLOW && ratio > floor) attempt(Math.max(floor, ratio * 0.8), time)
        else if (time < QUICK && ratio < best && ++easy > 5) attempt(Math.min(best, ratio * 1.25), time)
    }
    return (dt: number) => {
        const time = dt > 0 ? sample(dt) : null
        if (time !== null) judge(time)
        return ratio
    }
}
