import * as THREE from "three"
import { mix } from "@/lib/math"
import type { Flight } from "../flight"
import type { Stunt } from "../stunts"
import { markSolid } from "./depth"
import { createEngine } from "./engine"
import { createHatch } from "./hatch"
import { RADIUS, SHIP_BASE, SHIP_HEIGHT, underside } from "./hull"
import { fourAround, solid, turned } from "./mesh"
import { createPassenger } from "./passenger"
import { createCabin, cutPorthole, PORTHOLE } from "./porthole"
import type { Materials } from "./rocketMaterials"

/** The ship turns about its middle; this height in the stack is the pivot. */
export const SHIP_CENTRE = 9.4
/** From a height in the stack to one from the pivot, which everything here is built about. */
export const fromPivot = (stackHeight: number) => stackHeight - SHIP_CENTRE

const LEG_SWING = THREE.MathUtils.degToRad(141)

/** The curved nose with a window on its front. */
function createNose({ nose }: Materials) {
    cutPorthole(nose)
    return solid(turned(40, 96, (t) => [RADIUS * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.9))), t * 1.5]), nose, 0, fromPivot(SHIP_BASE + SHIP_HEIGHT))
}

/** Three round windows. The front one is a real opening with a cabin behind it; the other two are dark glass. */
function createWindows({ metal, glass, dark }: Materials) {
    const y = fromPivot(SHIP_BASE + SHIP_HEIGHT + PORTHOLE.y), porthole = createCabin(dark)
    porthole.position.y = y
    const windows = [0, 2.1, 4.2].map((angle) => {
        const mount = new THREE.Group().add(solid(new THREE.TorusGeometry(PORTHOLE.r + 0.01, 0.03, 14, 64), metal, 0, y, RADIUS * 0.95))
        mount.rotation.y = angle
        if (angle === 0) return mount.add(porthole)
        const pane = solid(new THREE.SphereGeometry(PORTHOLE.r, 40, 24), glass, 0, y, RADIUS * 0.95)
        pane.scale.z = 0.18
        return mount.add(pane)
    })
    return { porthole, windows }
}

/** Four legs that fold flat against the hull. `unfold` 0..1 brings them down. */
function createLegs({ ship, metal }: Materials) {
    const legs: THREE.Group[] = [], pads: THREE.Mesh[] = []
    const mounts = fourAround((mount) => {
        const leg = new THREE.Group(), pad = solid(new THREE.CylinderGeometry(0.13, 0.17, 0.05, 28), metal, 0, 1.62)
        leg.position.set(0, fromPivot(SHIP_BASE + 0.28), RADIUS * 0.98)
        leg.add(solid(new THREE.BoxGeometry(0.17, 1.62, 0.075), ship, 0, 0.81), solid(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 10), metal, 0, 0.62, 0.07), pad)
        mount.add(leg)
        legs.push(leg)
        pads.push(pad)
    })
    return {
        mounts,
        unfold(amount: number) {
            for (const leg of legs) leg.rotation.x = amount * LEG_SWING
            // Pads lie flat against the hull until the legs come down, then sit level.
            for (const pad of pads) {
                pad.rotation.x = mix(-Math.PI / 2, -LEG_SWING, amount)
                pad.scale.setScalar(mix(0.5, 1, amount))
            }
        },
    }
}

/** The astronaut behind the front window. They board later, because nobody can see that far in at first. */
function createSeat(porthole: THREE.Group) {
    let passenger: ReturnType<typeof createPassenger> | undefined
    return {
        board() {
            passenger = createPassenger()
            passenger.group.scale.setScalar(0.62)
            markSolid(passenger.group)
            porthole.add(passenger.group)
            return passenger.group
        },
        /** `leave` 0..1: down on the Moon they leave the window and head for the hatch. */
        update(time: number, leave: number) {
            if (!passenger) return
            passenger.group.visible = leave < 1
            passenger.group.position.set(0.06, -0.02 - 0.45 * leave, 0.17 - 0.1 * leave)
            passenger.update(time)
        },
    }
}

/** The upper stage: hull with a hatch, nose with a window, vacuum engine and four folding legs. */
export function createShip(materials: Materials, glow: THREE.Material) {
    const hatch = createHatch(materials), legs = createLegs(materials), { porthole, windows } = createWindows(materials)
    const seat = createSeat(porthole), engine = createEngine(0.25, materials, glow)
    hatch.hull.position.y = fromPivot(SHIP_BASE)
    engine.position.y = fromPivot(SHIP_BASE) - 0.02
    const group = new THREE.Group().add(hatch.hull, createNose(materials), underside(RADIUS, materials.dark, fromPivot(SHIP_BASE)), ...windows, engine, ...legs.mounts)
    group.position.y = SHIP_CENTRE
    const aim = new THREE.Quaternion(), nose = new THREE.Euler()
    return {
        group,
        board: seat.board,
        /** `heading` tips the nose up or down from level flight, in radians; a stunt spins the ship on top of that. */
        update(time: number, flight: Flight, heading: number, stunt: Stunt) {
            // A slow roll about the ship's own long axis keeps light moving over the hull in cruise.
            group.rotation.set(stunt.swing * 0.4, flight.pitch * Math.sin(time * 0.11) * 1.5 + stunt.roll, 0, "ZYX")
            // Then the nose: up or down on screen, and away from the viewer.
            group.quaternion.premultiply(aim.setFromEuler(nose.set(-flight.away, 0, (-Math.PI / 2) * flight.pitch + heading, "ZXY")))
            hatch.open(flight.hatch)
            seat.update(time, flight.leave)
            legs.unfold(flight.legs)
        },
    }
}
