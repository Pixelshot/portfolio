import * as THREE from "three"
import { createCladding } from "./cladding"
import { AMBER, createLamps, lightUp } from "./lamplight"
import { GROUND } from "./launchGround"
import { seeded } from "./noise"
import { beams, blocks, latticeLines, v, type Block, type Lattice, type Line } from "./steel"

/**
 * The rotating service building, swung away from the rocket: open steel floors full of equipment around a tall white room,
 * which held the cargo until it went into the ship.
 */

const PLACE = { x: 9.6, z: -7.4 }
const FLOOR = 1.3
const FRAME: Lattice = { ...PLACE, half: 1.9, foot: GROUND, levels: 10, step: FLOOR, thick: [0.17, 0.09, 0.06] }
/** The first floor in use. Below it the building stands on open legs. */
const LOWEST = 3

const heightOf = (level: number) => GROUND + level * FLOOR
const levels = Array.from({ length: FRAME.levels - LOWEST + 1 }, (_, i) => LOWEST + i)

/** The white room with its two doors, and the lower house at its side. */
function roomBlocks(): Block[] {
    const { x, z } = PLACE, middle = heightOf(LOWEST) + 4.6
    return [
        [v(x - 0.75, middle, z + 0.55), v(1.7, 9.4, 1.8)], ...[-1, 1].map((s): Block => [v(x - 0.75 + s * 0.44, middle - 0.2, z + 1.5), v(0.8, 8.4, 0.12)]),
        [v(x + 1.7, heightOf(LOWEST) + 1.35, z + 1.1), v(1.9, 2.5, 2.2)], [v(x + 0.9, heightOf(7) + 0.7, z - 0.4), v(1.3, 1.3, 1.6)],
    ]
}

/** Grated floors, sticking out a little further here and there, with cabinets, tanks and ducts standing on them. */
function floorBlocks(): Block[] {
    const { x, z } = PLACE, random = seeded(39), across = () => (random() - 0.5) * 3.4
    return levels.flatMap((level): Block[] => [
        [v(x + (random() - 0.5) * 0.5, heightOf(level), z + random() * 0.3), v(4 + random() * 0.5, 0.06, 4 + random() * 0.4)],
        ...(level === FRAME.levels ? [] : Array.from({ length: 5 }, (): Block => {
            const high = 0.35 + random() * 0.7
            return [v(x + across(), heightOf(level) + high / 2, z + across()), v(0.25 + random() * 0.5, high, 0.25 + random() * 0.5)]
        })),
    ])
}

/** Handrails around the floors, and pipes from top to bottom. */
function railLines(): Line[] {
    const { x, z } = PLACE, out = 2.05, corners = [v(-out, 0, -out), v(out, 0, -out), v(out, 0, out), v(-out, 0, out)]
    const at = (i: number, y: number) => corners[i % 4].clone().add(v(x, y, z))
    return [
        ...levels.flatMap((level) => [0.18, 0.36].flatMap((up) => corners.map((_, i): Line => [at(i, heightOf(level) + up), at(i + 1, heightOf(level) + up), 0.022]))),
        ...[0.5, 0.75, 1.5, 1.7].map((dx): Line => [v(x + dx, heightOf(LOWEST - 1), z + 1.95), v(x + dx, heightOf(9), z + 1.95), 0.07]),
    ]
}

/** The bridge on which it swings, from the tower. */
const bridgeLines = (): Line[] => [3, 5, 8].flatMap((level): Line[] => {
    const from = v(3.6, heightOf(level), -1.8), to = v(PLACE.x - 1.9, heightOf(level), PLACE.z + 1.4), up = v(0, 0.7, 0)
    return [[from, to, 0.12], [from.clone().add(up), to.clone().add(up), 0.09], [from, to.clone().add(up), 0.06]]
})

/** Under every floor, along the sides that face the rocket and the visitor. */
function lampSpots() {
    const { x, z } = PLACE, random = seeded(7)
    return levels.flatMap((level) => [-1.7, -0.6, 0.6, 1.7].flatMap((along) => [
        v(x + along + random() * 0.4, heightOf(level) - 0.16, z + 2.02), v(x - 2.02, heightOf(level) - 0.16, z + along + random() * 0.4),
    ])).filter(() => random() < 0.72)
}

export function createServiceBuilding(glowMap: THREE.Texture, mottle: THREE.Texture) {
    const steel = lightUp(new THREE.MeshStandardMaterial({ color: "#8f9496", roughness: 0.65, metalness: 0.2 }), mottle, FLOOR)
    const white = createCladding(mottle, "#e2e0da", [0.85, 1.05], 0.4, FLOOR)
    return [
        beams(steel, [...latticeLines(FRAME), ...railLines(), ...bridgeLines()]), blocks(steel, floorBlocks()), blocks(white, roomBlocks()),
        createLamps(glowMap, AMBER, 0.62, lampSpots()),
    ]
}
