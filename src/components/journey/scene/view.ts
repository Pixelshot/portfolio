import * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import { cameraAt, flightAt, planClock, travelAt, type Flight } from "../flight"

/** Low morning sun from the left, a little in front of the rocket. */
export const SUN = new THREE.Vector3(-0.78, 0.36, 0.5).normalize()

const FOV = 34
/** Half the height of the picture, one unit away from the camera. */
export const LENS = Math.tan(THREE.MathUtils.degToRad(FOV / 2))

/** A point on screen: -1..1 from the centre, across and up. */
export type Spot = readonly [x: number, y: number]

/** Everything the pieces of the scene need to know to draw one frame. */
export type Moment = {
    /** The page's own clock, which the ship's course follows. All the rest follows `clock`, the flight plan's. */
    at: number
    clock: number
    /** Seconds, for flames and drift. */
    time: number
    flight: Flight
    /** How far along the crossing it is, 0..1. */
    travel: number
    /** How hard the launch shakes everything. */
    rumble: number
    view: View
    /** Which way the sun is, seen from the camera. */
    sunView: THREE.Vector3
}

/** How far the landed ship moves aside, as a share of half the width: on a narrow phone the astronaut and the flag need the room next to it. */
export const asideFor = (aspect: number) => 0.08 * (1 - ramp(aspect, 0.5, 0.75))

/** The camera, and the sums that turn a place on screen into a place in the world. */
export class View {
    readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000)
    shot = cameraAt(0, false)
    /** True on a screen that is taller than it is wide. */
    tall = false
    /** The part of the picture's height that the browser's bars never cover. */
    visible = 1
    private readonly size = { width: 1, height: 1 }
    private readonly focus = new THREE.Vector3()
    private readonly point = new THREE.Vector3()

    resize(width: number, height: number, visible: number) {
        this.visible = visible
        this.size.width = width
        this.size.height = height
        this.camera.aspect = width / height
    }

    /** Points the camera for this moment of the flight. */
    aim(clock: number, time: number, shake: number) {
        const { camera, focus, size: { width, height } } = this
        this.tall = width / height < 0.9
        const shot = this.shot = cameraAt(clock, this.tall)
        shot.x -= asideFor(camera.aspect) * ramp(clock, 19.3, 20)
        // A slow sway keeps still moments alive. It rests on the way down, so the Earth rises against a steady sky.
        const sway = 1 - ramp(clock, 18.2, 18.5) * (1 - ramp(clock, 19.3, 20))
        const az = THREE.MathUtils.degToRad(shot.az + Math.sin(time * 0.21) * 0.7 * sway), el = THREE.MathUtils.degToRad(shot.el + Math.sin(time * 0.17) * 0.35 * sway)
        focus.set(0, shot.focus, 0)
        camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(shot.dist).add(focus)
        camera.lookAt(focus)
        camera.position.x += Math.sin(time * 71) * shake
        camera.position.y += Math.sin(time * 89) * shake
        // Shift the picture, not the camera, so the rocket keeps its perspective beside the text.
        camera.setViewOffset(width, height, (-shot.x * width) / 2, (shot.y * height) / 2, width, height)
        camera.updateMatrixWorld()
    }

    /** Puts something far away at a point on screen, undoing the shot's picture shift. Returns half the screen's height at that depth. */
    place(out: THREE.Vector3, [x, y]: Spot, depth: number) {
        const reach = LENS * depth
        out.copy(this.camera.localToWorld(this.point.set((x - this.shot.x) * reach * this.camera.aspect, (y - this.shot.y) * reach, -depth)))
        return reach
    }

    /** A place in the world as the camera sees it. */
    seen(place: THREE.Vector3) {
        return this.camera.worldToLocal(place.clone())
    }

    /**
     * A wide lens stretches a ball near the edge of the picture; squash it by the same amount. `toward` is its direction
     * from the camera, and `letGo` 1 leaves it a true ball.
     */
    keepRound(frame: THREE.Object3D, toward: THREE.Vector3, letGo: number) {
        const outward = new THREE.Vector3(toward.x, toward.y, 0)
        if (outward.lengthSq() < 1e-6) return
        outward.addScaledVector(toward, -outward.dot(toward)).normalize()
        const across = new THREE.Vector3().crossVectors(toward, outward)
        frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(outward, across.negate(), toward.clone().negate())).premultiply(this.camera.quaternion)
        frame.scale.set(mix(Math.max(0.2, -toward.z), 1, letGo), 1, 1)
    }

    /** The left side of the standing rocket on screen, in pixels. */
    rocketEdge() {
        // Seen from below the hull leans, so take the furthest point out along it.
        const sides = [2, 6, 10].map((y) => {
            const side = this.point.set(-0.62, 0, 0).applyQuaternion(this.camera.quaternion)
            side.y += y
            return side.project(this.camera).x
        })
        return ((Math.min(...sides) + 1) / 2) * this.size.width
    }
}

/** Works out one moment of the flight and points the camera at it. */
export function momentAt(view: View, at: number, time: number): Moment {
    const clock = planClock(at), flight = flightAt(clock), rumble = flight.throttle * (1 - ramp(clock, 2.4, 4)) * 0.012
    view.aim(clock, time, rumble)
    return { at, clock, time, flight, travel: travelAt(at), rumble, view, sunView: SUN.clone().transformDirection(view.camera.matrixWorldInverse) }
}
