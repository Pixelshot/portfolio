import * as THREE from "three"
import { HATCH } from "../stroll"
import { bent, patch, RADIUS, SHIP_BASE, SHIP_HEIGHT, tube } from "./hull"
import { lay, solid } from "./mesh"
import type { Materials } from "./rocketMaterials"

const LOW = HATCH.sill - SHIP_BASE, HIGH = HATCH.top - SHIP_BASE, { half: HALF } = HATCH
/** The inside of the cabin wall, and how thick the door is. */
const INNER = RADIUS - 0.05, WALL = 0.035

/** The hull around the opening, and the dark frame that lines it. */
function createDoorway({ ship, dark }: Materials) {
    const round = Math.PI * 2, lip = 0.035, depth = [INNER, RADIUS + 0.008] as const
    return [
        patch([0, round], [0, LOW], ship), patch([0, round], [HIGH, SHIP_HEIGHT], ship), patch([HALF, round - HALF], [LOW, HIGH], ship),
        bent([-HALF - lip, HALF + lip], [LOW - 0.03, LOW], depth, dark), bent([-HALF - lip, HALF + lip], [HIGH, HIGH + 0.03], depth, dark),
        bent([-HALF - lip, -HALF], [LOW, HIGH], depth, dark), bent([HALF, HALF + lip], [LOW, HIGH], depth, dark),
    ]
}

/** Padded walls lit by strip lights, seen only through the open doorway. */
function createCabin({ dark, metal }: Materials) {
    const lining = new THREE.MeshStandardMaterial({ color: "#c9c3b8", roughness: 0.9, side: THREE.BackSide, emissive: "#ffcf94", emissiveIntensity: 0.32, fog: false })
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2b8").multiplyScalar(1.6), fog: false })
    const walls = new THREE.Mesh(tube(INNER, INNER, HIGH - LOW), lining)
    walls.position.y = (LOW + HIGH) / 2
    walls.receiveShadow = true
    const ceiling = lay(new THREE.Mesh(new THREE.CircleGeometry(INNER, 48), lamp))
    ceiling.position.y = HIGH - 0.002
    return new THREE.Group().add(
        walls, lay(solid(new THREE.CircleGeometry(INNER, 48), dark, 0, LOW + 0.002), "up"), ceiling,
        ...[2.3, Math.PI, 3.98].map((angle) => bent([angle - 0.035, angle + 0.035], [LOW + 0.15, HIGH - 0.12], [INNER - 0.02, INNER - 0.004], lamp)),
        ...[0.32, 0.62, 0.92].map((y) => bent([2.42, 3.86], [LOW + y, LOW + y + 0.02], [INNER - 0.018, INNER - 0.002], metal)),
    )
}

/** A piece of the hull itself, hung on its right edge so that it swings outward. */
function createDoor({ ship, lining, dark, metal }: Materials) {
    const door = new THREE.Group(), leaf = new THREE.Group(), gap = 0.008
    door.position.set(Math.sin(HALF) * RADIUS, 0, Math.cos(HALF) * RADIUS)
    leaf.position.copy(door.position).negate()
    const angle = [-HALF + gap, HALF - gap] as const, height = [LOW + gap, HIGH - gap] as const
    leaf.add(
        patch(angle, height, ship), bent(angle, height, [RADIUS - WALL, RADIUS - 0.002], lining),
        bent([-HALF + 0.1, HALF - 0.1], [LOW + 0.12, HIGH - 0.12], [RADIUS - WALL - 0.012, RADIUS - WALL], dark),
        bent([-HALF + 0.07, -HALF + 0.13], [LOW + 0.6, LOW + 0.82], [RADIUS, RADIUS + 0.022], metal),
    )
    return door.add(leaf)
}

/** The ship's straight hull with its hatch, and a lit cabin behind it. */
export function createHatch(materials: Materials) {
    const cabin = createCabin(materials), door = createDoor(materials)
    return {
        hull: new THREE.Group().add(...createDoorway(materials), cabin, door),
        open(amount: number) {
            cabin.visible = amount > 0
            // Wide enough to be out of the way: the astronaut leaves on this side.
            door.rotation.y = amount * 2.35
        },
    }
}
