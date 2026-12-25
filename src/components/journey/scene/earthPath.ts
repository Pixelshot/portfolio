import * as THREE from "three"
import { ease, mix, ramp } from "@/lib/math"
import { CLOCK, type Flight } from "../flight"
import type { MoonPath } from "./moonPath"
import { faceOut, LAUNCH, type createEarth } from "./planets"
import { LENS, SUN, type Moment, type View } from "./view"

const RADIUS = 400
/** The side of the Earth that looks down on the landing: Malaysia, a little below the middle. */
const HOME = faceOut(12, 106)
/** Seconds for the Earth over the landing site to turn once. Lower it for a faster turn. */
const EARTH_DAY = 150
/** How far short of home it is when it first shows, in radians, so that Malaysia comes round as the ship lands. */
const EARTH_START = -0.35
/** The line from pole to pole on the Earth's own map. */
const POLES = new THREE.Vector3(0, 1, 0)
/** Where it hangs over the landing site, how big and how far away. */
const OVERHEAD = { depth: 900, wide: { x: -0.12, y: 0.62, radius: 38 }, tall: { x: -0.42, y: 0.72, radius: 26 } }

type Earth = ReturnType<typeof createEarth>

/** Under the ship: the ground of the launch, falling away and left behind on the way out. */
function passBelow({ group, surface, uniforms }: Earth, clock: number, { orbit }: Flight) {
    const leave = ease((clock - 12.8) / 1.9)
    uniforms.uAlpha.value = ramp(clock, 3.6, 4.6)
    uniforms.uSun.value.copy(SUN)
    group.position.set(-1050 * leave, -(RADIUS + orbit) + 190 * leave, -760 * leave)
    group.scale.setScalar(RADIUS)
    group.quaternion.identity()
    surface.quaternion.copy(LAUNCH)
    group.visible = leave < 1
}

/** A round, nearly full disc over the landing site, whatever corner of the picture it is in. `turned` 0 has home in view. */
function faceViewer({ group, surface, uniforms }: Earth, view: View, radius: number, turned: number) {
    const toward = view.seen(group.position).normalize()
    view.keepRound(group, toward, 0)
    group.scale.multiplyScalar(radius)
    const back = toward.transformDirection(view.camera.matrixWorld).negate()
    // Lit mostly from the viewer's side. Lit like the ground it would be a lopsided half, not a globe.
    uniforms.uSun.value.copy(SUN).multiplyScalar(0.45).add(back).normalize()
    const right = new THREE.Vector3(0, 1, 0).transformDirection(view.camera.matrixWorld).cross(back).normalize()
    surface.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, back.clone().cross(right), back))
        .multiply(HOME).multiply(new THREE.Quaternion().setFromAxisAngle(POLES, turned)).premultiply(group.quaternion.clone().invert())
}

/** Counts up while the Earth is in the landing site's sky, slowly and the way the real one turns. */
function createSpin() {
    let angle = EARTH_START, last: number | undefined
    return (time: number, turning: boolean) => {
        angle = turning ? angle + ((time - (last ?? time)) * Math.PI * 2) / EARTH_DAY : EARTH_START
        last = time
        return angle
    }
}

/** The Earth's part of the flight: first the ground below, at the end a small, full globe that rises from behind the Moon. */
export function createEarthPath(earth: Earth, loaded: () => boolean) {
    const { group, uniforms } = earth, spin = createSpin()

    const riseOver = ({ flight, view }: Moment, moon: MoonPath | undefined, turned: number) => {
        const { x, y, radius } = view.tall ? OVERHEAD.tall : OVERHEAD.wide, rise = riseAt(flight, view)
        const edge = moon?.edgeAt(x, view) ?? null
        uniforms.uAlpha.value = edge === null ? rise : 1
        group.visible = rise > 0
        const hidden = edge === null ? y : edge - (1.15 * radius) / (OVERHEAD.depth * LENS)
        view.place(group.position, [x, mix(hidden, y, rise)], OVERHEAD.depth)
        faceViewer(earth, view, radius, turned)
    }
    return {
        group,
        /** `haze` is the colour the ground fades into toward the horizon. */
        update(moment: Moment, haze: THREE.Color, moon: MoonPath | undefined) {
            const { clock, time, flight, view } = moment, landing = clock > CLOCK.arrival
            const turned = spin(time, landing && riseAt(flight, view) > 0)
            group.visible = clock > 3.6 && loaded()
            if (!group.visible) return
            uniforms.uTime.value = time
            uniforms.uAir.value = flight.air
            uniforms.uHaze.value.copy(haze).multiplyScalar(flight.air)
            if (landing) riseOver(moment, moon, turned)
            else passBelow(earth, clock, flight)
        },
    }
}

/** How far it has risen, 0..1. */
const riseAt = (flight: Flight, view: View) => (view.tall ? flight.earthriseTall : flight.earthrise)
