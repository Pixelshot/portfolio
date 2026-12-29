import { ease, mix, ramp, track } from "@/lib/math"

/** The hatch, in stack heights, and half its width as an angle around the hull. It faces the way the ship lands: +z. */
export const HATCH = { sill: 8.02, top: 9.44, half: 0.56 }

type Place = { x: number; z: number }

/** Up and down again, 0..1..0, leaving the ground softly and touching it softly. */
const bound = (t: number) => Math.sin(t * Math.PI) ** 2

/**
 * The astronaut's way out, 0..1: a step to the open hatch, a slow jump down to the ground, then three
 * calm, low strides to their spot. Higher or quicker ones look like bouncing. Pure numbers; `sill` is the drop from the hatch to the ground.
 */
export function strollAt(walk: number, sill: number, spot: Place) {
    const landing = { x: -0.12, z: 1.5 }
    const onward = (part: number) => ({ x: mix(landing.x, spot.x, part), z: mix(landing.z, spot.z, part) })
    const legs = [
        { until: 0.14, to: { x: 0, z: 0.42 }, rise: 0, swing: 0.35 },
        { until: 0.43, to: landing, rise: 0.08, swing: 0.8 },
        { until: 0.62, to: onward(0.36), rise: 0.09, swing: 0.6 },
        { until: 0.81, to: onward(0.76), rise: 0.09, swing: 0.6 },
        { until: 1, to: spot, rise: 0.05, swing: 0.4 },
    ]
    // One flowing line through all of it: they never stop or change speed at once between two steps.
    const along = (axis: keyof Place, start: number) => track([[0, start], ...legs.map(({ until, to }) => [until, to[axis]] as const)], walk)
    const now = Math.max(0, walk < 1 ? legs.findIndex((leg) => walk < leg.until) : legs.length - 1)
    const start = now ? legs[now - 1].until : 0, t = (walk - start) / (legs[now].until - start), { rise, swing } = legs[now]
    return {
        x: along("x", 0),
        z: along("z", -0.06),
        lift: bound(t) * rise + (now === 0 ? sill : now === 1 ? sill * (1 - ease(t)) : 0),
        /** How far the arms and legs swing, 0 with both feet down; and which foot leads. */
        air: bound(t) * swing,
        lead: now % 2 ? 1 : -1,
        /** The cabin is small, so the figure starts small and reaches full size on the way to the camera. */
        size: mix(0.64, 0.92, ramp(walk, 0.14, 0.9)),
        /** Turned toward the spot during the first strides (1), then toward the visitor (`face` 1). */
        turn: ramp(walk, 0.36, 0.6),
        face: ramp(walk, 0.68, 1),
    }
}
