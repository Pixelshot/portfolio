import * as THREE from "three"
import { ball, band, box, cloth } from "./suit"
import { lay, solid } from "./mesh"

/** Where a boot is on the ground around the ship, which way it points, and how far its toes point down. */
export type Foot = { x: number; y: number; z: number; heading: number; pitch: number }

/** From the hip to the knee, from there to the ankle, and from the ankle down to the sole. */
const THIGH = 0.43, SHIN = 0.4, ANKLE = 0.12
/** A leg is never quite straight in a stiff suit. */
const LONGEST = (THIGH + SHIN) * 0.998
const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0)

type Cloths = Record<"suit" | "boot" | "strap" | "stripe" | "sole", THREE.Material>

export function createLeg({ suit, boot, strap, stripe, sole }: Cloths, side: -1 | 1) {
    const hip = new THREE.Group(), knee = new THREE.Group(), ankle = new THREE.Group()
    hip.position.set(side * 0.115, THIGH + SHIN + ANKLE, 0)
    knee.position.y = -THIGH
    ankle.position.y = -SHIN
    const upper = solid(cloth([[0.06, 0.09, 0.1], [0, 0.122, 0.135], [-0.14, 0.12, 0.132], [-0.3, 0.104, 0.114], [-0.46, 0.094, 0.1]], 0.023, 23 + side, 0.25), suit)
    const lower = solid(cloth([[0.05, 0.075, 0.08], [0, 0.1, 0.106], [-0.12, 0.1, 0.106], [-0.26, 0.09, 0.096], [-0.37, 0.088, 0.094]], 0.022, 31 + side, 0.95), suit)
    ankle.add(ball(boot, 0.09, 0.075, 0.155, 0, -0.04, 0.05), lay(box(sole, 0.175, 0.33, 0.045, 0, -0.097, 0.045, 0.07)))
    knee.add(lower, band(boot, 0.093, 0.1, 0.13, -0.385), band(strap, 0.097, 0.104, 0.022, -0.35), ankle)
    hip.add(upper, band(stripe, 0.123, 0.134, 0.028, -0.17), box(strap, 0.11, 0.15, 0.035, side * 0.02, -0.27, 0.115, 0.016), knee)
    return { hip, knee, ankle }
}

/** Bends a leg so that its boot is exactly at `foot`. `toBody` turns places on the ground into places on the body. */
export function poseLeg({ hip, knee, ankle }: ReturnType<typeof createLeg>, foot: Foot, size: number, toBody: THREE.Matrix4) {
    // The figure is smaller than life, and a rotation read from a scaled matrix comes out bent. So the scale has to go first.
    const boot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(toBody))
        .multiply(new THREE.Quaternion().setFromAxisAngle(UP, foot.heading))
    const reach = new THREE.Vector3(foot.x, foot.y + ANKLE * size, foot.z).applyMatrix4(toBody).sub(hip.position)
    const far = Math.min(reach.length(), LONGEST)
    // How far the knee has to bend for the ankle to be that far from the hip.
    const bend = Math.PI - Math.acos((THIGH ** 2 + SHIN ** 2 - far ** 2) / (2 * THIGH * SHIN))
    knee.rotation.x = bend
    // Then the whole leg turns from where the ankle is now to where it should be, with the knee over the toes.
    const now = new THREE.Vector3(0, -THIGH - SHIN * Math.cos(bend), -SHIN * Math.sin(bend)).normalize().applyQuaternion(boot)
    hip.quaternion.setFromUnitVectors(now, reach.normalize()).multiply(boot)
    boot.multiply(new THREE.Quaternion().setFromAxisAngle(RIGHT, foot.pitch))
    ankle.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(boot)
}
