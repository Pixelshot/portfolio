import * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import { MOON_RADIUS } from "./landingSite"
import type { createMoon } from "./planets"
import { FOOT_LEVEL } from "./rocket"
import { LENS, type Moment, type View } from "./view"

/** How far away the Moon hangs while it is only a picture in the sky. */
const DEPTH = 1200

type Sight = { toward: THREE.Vector3; distance: number; size: number }

/** A ball hung at a point on screen: its direction, its distance and how big it looks, as an angle. */
function hungAt({ clock, flight, view }: Moment): Sight {
    const { moonX, moonY, moonSize } = flight, place = new THREE.Vector3()
    view.place(place, view.tall ? [moonX * 0.85, mix(0.7, moonY, ramp(clock, 17.8, 18.3))] : [moonX, moonY], DEPTH)
    const toward = view.seen(place), distance = toward.length()
    const size = Math.asin(Math.min(0.99, (moonSize * LENS * DEPTH * (view.tall ? 0.6 : 1)) / distance))
    return { toward: toward.divideScalar(distance), distance, size }
}

/** The same for solid ground: a ball right under the landing site. */
function underfoot({ flight, view }: Moment): Sight {
    // Sunk a little, clear of the deepest crater in the landing site's own ground.
    const toward = view.seen(new THREE.Vector3(0, FOOT_LEVEL - flight.descent - 9 - MOON_RADIUS, 0)), distance = toward.length()
    return { toward: toward.divideScalar(distance), distance, size: Math.asin(MOON_RADIUS / distance) }
}

/**
 * The Moon starts as a picture hung at a point on screen, and ends as solid ground. In between, its direction, apparent
 * size and distance all slide from one to the other.
 */
export function createMoonPath(ball: ReturnType<typeof createMoon>, loaded: () => boolean) {
    const frame = new THREE.Group().add(ball), turn = new THREE.Euler()
    frame.visible = false
    return {
        frame,
        update(moment: Moment) {
            const { clock, flight: { arrival: t, travel }, view } = moment
            frame.visible = clock > 12.6 && loaded()
            if (!frame.visible) return
            const hung = hungAt(moment), under = underfoot(moment)
            const distance = Math.exp(mix(Math.log(hung.distance), Math.log(under.distance), t))
            const toward = hung.toward.lerp(under.toward, t).normalize()
            frame.position.copy(view.camera.localToWorld(toward.clone().multiplyScalar(distance)))
            ball.scale.setScalar(distance * Math.sin(mix(hung.size, under.size, t)))
            // Its maps are too coarse for a close look: ease off their relief, and lean toward the soil's own colour.
            ball.material.bumpScale = mix(9, 0.4, t)
            ball.material.color.setRGB(mix(1.75, 1.95, t), 1.86, mix(2.05, 1.76, t))
            view.keepRound(frame, toward, t)
            ball.quaternion.setFromEuler(turn.set(0.1, -1.75 + travel * 0.35, 0)).premultiply(frame.quaternion.clone().invert())
        },
        /** How high its upper edge is on screen (-1..1) at `x`, or null where it does not reach. */
        edgeAt(x: number, view: View) {
            if (!frame.visible) return null
            const c = view.seen(frame.position)
            // Sight lines (across, up, -1) that just touch the ball: a quadratic in `up`.
            const across = (x - view.shot.x) * LENS * view.camera.aspect, k = c.lengthSq() - ball.scale.x ** 2, along = across * c.x - c.z
            const a = c.y ** 2 - k, b = along * c.y, d = b * b - a * (along ** 2 - (across ** 2 + 1) * k)
            if (k <= 0 || !a || d < 0) return null
            return (-b - Math.sqrt(d)) / a / LENS + view.shot.y
        },
    }
}
export type MoonPath = ReturnType<typeof createMoonPath>
