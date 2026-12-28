import * as THREE from "three"
import { clamp, mix, ramp } from "@/lib/math"
import { CLOCK } from "../flight"
import { beams, cable, moveBeams, v, type Lattice, type Line } from "./steel"
import type { Moment } from "./view"

/**
 * Everything that holds the rocket or feeds it, and lets go at lift-off: clamps, walkways and hoses. All of it follows
 * the clock, so it closes again when the page is scrolled back.
 */

const UP = v(0, 1, 0)
/** How far a hose is pulled along before its plug comes out. */
const TUG = 0.45

/** When each lets go, in frames after lift-off. The clamps come first: nothing may hold the rocket when it moves. */
const LETS_GO = { clamps: [-0.13, 0.06], walkways: [-0.02, 0.5], hoses: [0, 0.62] } as const
const letGo = (clock: number, [from, to]: readonly [number, number]) => ramp(clock, CLOCK.liftoff + from, CLOCK.liftoff + to)

/** Four arms on the pylons, each with a piston, that clamp the booster's foot and fold down out of the way. */
function clampLines(open: number): Line[] {
    return Array.from({ length: 4 }, (_, i): Line[] => {
        const angle = (i / 4) * Math.PI * 2 + 0.34, out = (r: number, y: number) => v(Math.cos(angle) * r, y, Math.sin(angle) * r)
        const down = 3.5 + open * 1.1, along = (far: number) => out(1.72 + Math.cos(down) * far, 0.75 + Math.sin(down) * far)
        return [[out(1.72, 0.75), along(1.28), 0.11], [out(1.9, -0.4), along(0.85), 0.06]]
    }).flat()
}

/** A walkway from the tower to the rocket's side. It turns away on its hinge. */
function walkwayLines({ x, z, half }: Lattice, y: number, open: number): Line[] {
    const hinge = v(x - half, y, z + half), turned = (point: THREE.Vector3) => point.sub(hinge).applyAxisAngle(UP, open * 1.35).add(hinge)
    return [-0.16, 0.16].flatMap((side): Line[] => [
        [turned(v(x - half, y, z + half + side)), turned(v(0.62, y, 0.1 + side)), 0.08],
        [turned(v(x - half, y + 0.4, z + half + side)), turned(v(0.62, y + 0.1, 0.1 + side)), 0.05],
    ])
}

/** A sagging hose. The rocket pulls it along a little, then it drops and swings out against the tower. */
function hoseLines({ x, z, half }: Lattice, y: number, open: number, climb: number): Line[] {
    const from = v(x - half - 0.08, y, z + half * 0.6), reach = v(0.55, y, -0.1).sub(from), long = reach.length()
    const pulled = Math.atan2(clamp(climb, 0, TUG) - 0.15, long), swing = Math.sin(open * 11) * (1 - open) * open * 0.9
    const angle = mix(pulled, -1.45, open) + swing, far = reach.normalize().multiplyScalar(Math.cos(angle) * long)
    return cable(from, from.clone().add(far).setY(y + Math.sin(angle) * long), mix(0.5, 0.04, clamp(open * 1.6)), 0.055)
}

export function createBreakaway(tower: Lattice, steel: THREE.Material, dark: THREE.Material) {
    const arms = (clock: number) => [...clampLines(letGo(clock, LETS_GO.clamps)), ...[4.4, 9.1].flatMap((y) => walkwayLines(tower, y, letGo(clock, LETS_GO.walkways)))]
    const hoses = (clock: number, climb: number) => [4.75, 9.3].flatMap((y) => hoseLines(tower, y, letGo(clock, LETS_GO.hoses), climb))
    const solid = beams(steel, arms(0)), loose = beams(dark, hoses(0, 0))
    let shown = 0
    return {
        parts: [solid, loose],
        update({ clock, flight }: Moment) {
            // Nothing moves before or after, so there is nothing to work out.
            const now = clamp(clock, CLOCK.liftoff - 0.2, CLOCK.liftoff + 0.8)
            if (now === shown) return
            shown = now
            moveBeams(solid, arms(now))
            moveBeams(loose, hoses(now, flight.climb))
        },
    }
}
