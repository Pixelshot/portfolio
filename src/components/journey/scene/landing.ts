import type * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import { footAt } from "../footsteps"
import { HATCH, strollAt } from "../stroll"
import { createAstronaut } from "./astronaut"
import { markSolid } from "./depth"
import { createFlag, FLAG_WIDTH } from "./flag"
import { createFootShadows } from "./footShadows"
import { createLandingSite } from "./landingSite"
import { FOOT_LEVEL } from "./rocket"
import { SUN, type Moment } from "./view"

/** The drop from the hatch to the ground. */
const SILL = HATCH.sill - FOOT_LEVEL

/** The astronaut's walk to a spot fixed on the ground, chosen so the last shot shows it beside the ship. */
function posesFor(camera: THREE.PerspectiveCamera, tall: boolean) {
    const spot = tall ? { x: -1.5, z: 2 } : { x: -1.7 - 0.25 * Math.min(camera.aspect, 1.8), z: 3 }
    return (walk: number) => {
        const step = strollAt(walk, SILL, spot), facing = Math.atan2(camera.position.x - step.x, camera.position.z - step.z)
        return { ...step, heading: mix(step.way * step.turn, facing, step.face) }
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
            const poseAt = posesFor(camera, tall), { x, z, lift, size, heading, going } = poseAt(walk)
            group.position.set(x, heightAt(x, z) + lift, z)
            group.scale.setScalar(size)
            group.rotation.y = heading
            const feet = ([-1, 1] as const).map((side) => footAt(walk, side, { poseAt, heightAt, sill: SILL }))
            astronaut.update(time, going, wave, feet)
            shadows.update(feet, size, heightAt)
        },
        /** The Malaysian flag goes up on the open side of the ship while the astronaut walks out on the other. */
        raise({ flight: { pole, flag: open }, view: { camera: { aspect }, tall } }: Moment) {
            // As far out as the last shot has room for, with the cloth clear of the edge of the picture.
            const edge = (tall ? 4.5 : 2.5) * aspect - 0.36, size = tall ? mix(0.66, 0.85, ramp(aspect, 0.5, 0.75)) : mix(0.75, 1, ramp(aspect, 1, 1.6))
            const x = Math.min(tall ? 1.55 : 1.9, edge - FLAG_WIDTH * size - 0.12), z = 2.3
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
