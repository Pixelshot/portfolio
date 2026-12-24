import { ease, mix, ramp } from "@/lib/math"

/** The hatch, in stack heights, and half its width as an angle around the hull. It faces the way the ship lands: +z. */
export const HATCH = { sill: 8.02, top: 9.44, half: 0.56 }

type Place = { x: number; z: number }

/**
 * The astronaut's way out, 0..1: a step to the open hatch, a slow jump down to the ground, then two
 * low-gravity bounds to their spot. Pure numbers; `sill` is the drop from the hatch to the ground.
 */
export function strollAt(walk: number, sill: number, spot: Place) {
    const landing = { x: -0.12, z: 1.5 }, middle = { x: mix(landing.x, spot.x, 0.52), z: mix(landing.z, spot.z, 0.6) }
    const legs = [
        { until: 0.2, from: { x: 0, z: -0.06 }, to: { x: 0, z: 0.42 }, rise: 0 },
        { until: 0.56, from: { x: 0, z: 0.42 }, to: landing, rise: 0.22 },
        { until: 0.8, from: landing, to: middle, rise: 0.42 },
        { until: 1, from: middle, to: spot, rise: 0.26 },
    ]
    const now = Math.max(0, walk < 1 ? legs.findIndex((leg) => walk < leg.until) : legs.length - 1)
    const start = now ? legs[now - 1].until : 0, t = (walk - start) / (legs[now].until - start), { from, to, rise } = legs[now]
    const along = now === 0 ? ease(t) : t
    return {
        x: mix(from.x, to.x, along),
        z: mix(from.z, to.z, along),
        lift: 4 * t * (1 - t) * rise + (now === 0 ? sill : now === 1 ? sill * (1 - t * t) : 0),
        /** 0 on the ground, 1 at the top of a bound; and which foot leads. */
        air: now === 0 ? Math.sin(t * Math.PI) * 0.35 : Math.sin(t * Math.PI),
        lead: now % 2 ? 1 : -1,
        /** The cabin is small, so the figure starts small and reaches full size on the way to the camera. */
        size: mix(0.64, 0.92, ramp(walk, 0.2, 0.92)),
        /** Turned toward the spot during the middle bound (1), then toward the visitor (`face` 1). */
        turn: ramp(walk, 0.5, 0.68),
        face: ramp(walk, 0.78, 1),
    }
}
