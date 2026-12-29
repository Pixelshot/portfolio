import { mix, ramp, track, type Key } from "@/lib/math"

/** The hatch, in stack heights, and half its width as an angle around the hull. It faces the way the ship lands: +z. */
export const HATCH = { sill: 8.02, top: 9.44, half: 0.56 }

type Place = { x: number; z: number }
/** The astronaut at one moment: where they are, which way they face, how big they are, and how far they are into a bound. */
export type Pose = Place & { heading: number; size: number; air: number; lead: number }

/**
 * The astronaut's way out, 0..1: a step to the open hatch, a slow jump down to the ground, then two low-gravity bounds to
 * their spot. A bound takes about a second. Quicker looks funny, and much lower looks like no Moon at all.
 *
 * These are the moments the feet stand: `under` is when the body is right above them, and `split` how far one is ahead.
 */
const STANDS = [
    { at: 0, under: 0, split: 0 }, { at: 0.13, under: 0.13, split: 0.03 }, { at: 0.42, under: 0.42, split: 0.06 },
    { at: 0.69, under: 0.69, split: 0.1 }, { at: 0.92, under: 1, split: 0.03 },
]
/** The feet hold their spot for this part of the way to the next stand: a little longer than they are on the ground. */
const HOLDS = 0.14
/** Before this the feet are still over the floor of the ship. */
const JUMP = 0.2

/** The body sinks as the knees take its weight at every landing, and rises again. `sill` is the drop from the hatch to the ground. */
const liftAt = (walk: number, sill: number) => track([
    [0, sill], [0.13, sill - 0.05], [0.17, sill], [0.42, -0.12], [0.555, 0.42], [0.69, -0.1], [0.805, 0.26], [0.92, -0.09], [1, 0],
], walk)

/** 0 while standing, 1 at the top of a bound. */
const AIR: Key[] = [[0, 0], [0.065, 0.35], [0.13, 0], [0.275, 1], [0.42, 0], [0.555, 1], [0.69, 0], [0.805, 1], [0.92, 0]]

export function strollAt(walk: number, sill: number, spot: Place) {
    const landing = { x: -0.12, z: 1.5 }, middle = { x: mix(landing.x, spot.x, 0.52), z: mix(landing.z, spot.z, 0.6) }
    // One flowing line through all of it: the body never stops or changes speed at once between two steps.
    const along = (axis: keyof Place, start: number, hatch: number) =>
        track([[0, start], [0.13, hatch], [0.42, landing[axis]], [0.69, middle[axis]], [1, spot[axis]]], walk)
    return {
        x: along("x", 0, 0),
        z: along("z", -0.06, 0.42),
        lift: liftAt(walk, sill),
        air: track(AIR, walk),
        /** Which foot goes first. They take turns. */
        lead: STANDS.filter(({ at }) => walk >= at).length % 2 ? -1 : 1,
        /** The cabin is small, so the figure starts small and reaches full size on the way to the camera. */
        size: mix(0.64, 0.92, ramp(walk, 0.14, 0.9)),
        /** Turned toward the spot during the first bound (1), then toward the visitor (`face` 1). Always in the air, never on the feet. */
        turn: ramp(walk, 0.45, 0.66),
        face: ramp(walk, 0.72, 0.89),
    }
}

/** The stand nearest to this moment, and how firmly the feet are on it: 1 while they carry the weight, 0 halfway a bound. */
function standAt(walk: number) {
    const i = STANDS.reduce((best, { at }, j) => (Math.abs(walk - at) < Math.abs(walk - STANDS[best].at) ? j : best), 0)
    const stand = STANDS[i], next = STANDS[walk < stand.at ? i - 1 : i + 1]
    return { stand, hold: next ? 1 - ramp(Math.abs(walk - stand.at) / Math.abs(next.at - stand.at), HOLDS, 0.42) : 1 }
}

/** The spot under one leg, `ahead` of the body. */
const under = ({ x, z, heading, size }: Pose, side: number, ahead: number) => ({
    x: x + size * (Math.cos(heading) * side * 0.14 + Math.sin(heading) * ahead),
    z: z + size * (Math.cos(heading) * ahead - Math.sin(heading) * side * 0.14),
})

type Walker = { poseAt: (walk: number) => Pose; heightAt: (x: number, z: number) => number; sill: number }

/** Where one boot is. On the ground it stays exactly where it came down, and the body moves on over it. In the air it swings along. */
export function footAt(walk: number, side: number, { poseAt, heightAt, sill }: Walker) {
    const { stand, hold } = standAt(walk), pose = poseAt(walk), before = walk < stand.at, planted = poseAt(stand.under)
    // The leg that swings forward now is the one that lands in front.
    const ahead = side * pose.lead < 0, front = side * poseAt(stand.at - 0.01).lead < 0
    const down = under(planted, side, front ? stand.split : -stand.split), swung = under(pose, side, pose.air * (ahead ? 0.4 : -0.24))
    const floor = heightAt(down.x, down.z) + (walk < JUMP ? sill : 0)
    // It hangs from the body with the knee drawn up, and is on the ground as soon as the leg can reach. The front one is there first.
    const hanging = heightAt(pose.x, pose.z) + liftAt(walk, sill) + (ahead ? 0.14 : 0.19) * Math.sqrt(pose.air) * pose.size
    // Off over the toes, and down on the heel.
    const pitch = 4 * hold * (1 - hold) * (before ? -0.2 : 0.55)
    return {
        x: mix(swung.x, down.x, hold), z: mix(swung.z, down.z, hold),
        y: Math.max(floor, hanging) + Math.abs(pitch) * 0.2 * pose.size,
        heading: mix(pose.heading, planted.heading, hold), pitch,
    }
}
