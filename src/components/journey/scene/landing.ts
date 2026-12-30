import type * as THREE from "three"
import { clamp, mix, ramp } from "@/lib/math"
import { footAt } from "../footsteps"
import { HATCH, strollAt } from "../stroll"
import { createAstronaut } from "./astronaut"
import { markSolid } from "./depth"
import { createFlag, FLAG_WIDTH } from "./flag"
import { createFootShadows } from "./footShadows"
import { createLandingSite } from "./landingSite"
import { FOOT_LEVEL } from "./rocket"
import { asideFor, SUN, type Moment } from "./view"

/** The drop from the hatch to the ground. */
const SILL = HATCH.sill - FOOT_LEVEL

/** Where the flag stands and how big it is: as far out as the last shot has room for, with the cloth clear of the edge of the picture. */
function flagSpot(aspect: number, tall: boolean) {
    const edge = (tall ? 4.5 : 2.5) * aspect * (1 + asideFor(aspect)) - 0.36, size = tall ? mix(0.66, 0.85, ramp(aspect, 0.5, 0.75)) : mix(0.75, 1, ramp(aspect, 1, 1.6))
    return { x: Math.min(tall ? 1.75 : 2.05, edge - FLAG_WIDTH * size - 0.12), z: 2.3, size }
}

/** How far the head can turn in the suit, in radians. */
const NECK = 0.45

/** The astronaut's walk to their spot next to the flag, on the ship's side of it. A narrow screen has them close to the pole. */
function posesFor(camera: THREE.PerspectiveCamera, tall: boolean) {
    const flag = flagSpot(camera.aspect, tall), beside = tall ? mix(0.38, 0.6, ramp(camera.aspect, 0.5, 0.75)) : 0.66
    const spot = { x: flag.x - beside, z: flag.z + (tall ? 0.05 : 0.2) }
    return (walk: number) => {
        const step = strollAt(walk, SILL, spot), facing = Math.atan2(camera.position.x - step.x, camera.position.z - step.z)
        const heading = mix(step.heading, facing, step.face)
        return { ...step, heading, look: clamp(facing - heading, -NECK, NECK) * step.looks }
    }
}

/** The astronaut and the flag, both standing on ground whose height is `heightAt`. */
function createCrew(heightAt: (x: number, z: number) => number) {
    const astronaut = createAstronaut(SUN), shadows = createFootShadows(), flag = createFlag()
    return {
        groups: [astronaut.group, shadows.group, flag.group],
        /** The astronaut climbs out of the hatch, lopes to a spot in the open, then waves at the visitor. */
        walk({ time, flight: { hatch, walk, wave }, view: { camera, tall } }: Moment) {
            const { group } = astronaut
            shadows.group.visible = group.visible = hatch > 0
            if (!group.visible) return
            const poseAt = posesFor(camera, tall), { x, z, lift, size, heading, look, going } = poseAt(walk)
            group.position.set(x, heightAt(x, z) + lift, z)
            group.scale.setScalar(size)
            group.rotation.y = heading
            const feet = ([-1, 1] as const).map((side) => footAt(walk, side, { poseAt, heightAt, sill: SILL }))
            astronaut.update(time, { going, wave, look }, feet)
            shadows.update(feet, size, heightAt)
        },
        /** The Malaysian flag goes up while the astronaut is still at the hatch, and flies by the time they get to it. */
        raise({ flight: { pole, flag: open }, view: { camera, tall } }: Moment) {
            const { x, z, size } = flagSpot(camera.aspect, tall)
            flag.group.position.set(x, heightAt(x, z), z)
            flag.group.rotation.y = -0.12
            flag.update(pole, open, size)
        },
    }
}

/** The landing site and what happens on it. `scatter` adds the stones and `populate` the crew later, as each takes a while to build. */
export function createLanding(small: boolean, rubble: THREE.Texture) {
    const { site, heightAt, show, scatter } = createLandingSite(small, rubble)
    let crew: ReturnType<typeof createCrew> | undefined
    markSolid(site)
    return {
        site,
        scatter() {
            scatter()
            markSolid(site)
        },
        populate() {
            crew = createCrew(heightAt)
            crew.groups.forEach(markSolid)
            site.add(...crew.groups)
        },
        update(moment: Moment) {
            const { ground, descent } = moment.flight
            site.visible = ground > 0
            show(ground)
            site.position.y = FOOT_LEVEL - 0.03 - descent
            if (!site.visible) return
            crew?.walk(moment)
            crew?.raise(moment)
        },
    }
}
