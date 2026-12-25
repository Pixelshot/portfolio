import { ramp } from "@/lib/math"
import { COURSE, headingAt, shipAt } from "../course"
import { CLOCK } from "../flight"
import { createStunts } from "../stunts"
import type { createRocket } from "./rocket"
import { SHIP_CENTRE } from "./ship"
import type { Moment } from "./view"

/** Flies the rocket: it stands still while the world moves past, except in the asteroid belt. */
export function createCruise({ stack, update }: ReturnType<typeof createRocket>) {
    const stuntAt = createStunts()
    return ({ at, clock, time, flight, rumble, view }: Moment) => {
        // In the asteroid belt the camera holds still and the ship flies its course across the picture.
        const weaving = at > COURSE.from && clock < CLOCK.arrival, stunt = stuntAt(weaving ? at : 0)
        update(time, flight, weaving ? headingAt(at, view.tall, view.camera.aspect) : 0, stunt)
        stack.position.set(Math.sin(time * 63) * rumble * 0.4, 0, 0)
        if (!weaving) return
        const { x, y } = shipAt(at, view.tall)
        // A corkscrew also swings above and below the path, and nearer the viewer halfway round.
        const lift = Math.sin(time * 0.9) * 0.008 * (1 - ramp(clock, 18, CLOCK.arrival)) + Math.sin(stunt.roll) * stunt.swing * 0.09
        view.place(stack.position, [x, y + lift], view.shot.dist * (1 - 0.13 * stunt.swing * (1 - Math.cos(stunt.roll))))
        stack.position.y -= SHIP_CENTRE
    }
}
