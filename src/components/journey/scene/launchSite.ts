import * as THREE from "three"
import { createFloodlights } from "./floodlights"
import { createLaunchGround, GROUND, LAND } from "./launchGround"
import { createLaunchYard } from "./launchYard"
import { beams, blocks, cable, corner, latticeLines, v, type Block, type Lattice, type Line } from "./steel"

/** The service tower beside the rocket: where it stands, half its width, and its floors. */
const TOWER: Lattice = { x: 2.9, z: -1.6, half: 0.72, foot: GROUND, levels: 14, step: 1.12, thick: [0.13, 0.07, 0.05] }
const floorAt = (level: number) => GROUND + level * TOWER.step
const ROOF = floorAt(TOWER.levels)

/** Four pylons outside the exhaust, each with an arm that clamps the booster's foot. */
function mountLines(): Line[] {
    return Array.from({ length: 4 }, (_, i) => {
        const angle = (i / 4) * Math.PI * 2 + 0.34, out = (r: number, y: number) => v(Math.cos(angle) * r, y, Math.sin(angle) * r)
        return [[out(2.3, GROUND), out(1.7, 0.9), 0.16], [out(1.72, 0.75), out(0.52, 0.3), 0.11], [out(1.9, -0.4), out(0.95, 0.42), 0.06]] as Line[]
    }).flat()
}

/** What people and cables need: a stair winding up inside, handrails around every floor, and the pipes that feed the rocket. */
function fittingLines(): Line[] {
    const { x, z, half, levels, step } = TOWER, lines: Line[] = []
    for (let level = 0; level < levels; level++) {
        const y = floorAt(level), side = level % 2 ? 1 : -1, reach = half * 0.7
        for (const deep of [-0.12, 0.12]) lines.push([v(x - side * reach, y, z + side * 0.24 + deep), v(x + side * reach, y + step, z + side * 0.24 + deep), 0.03])
        for (let i = 0; i < 4; i++) lines.push([corner(TOWER, i, y + 0.3), corner(TOWER, (i + 1) % 4, y + 0.3), 0.018])
    }
    // Pipes up the corner next to the rocket, and from there a sagging hose to the ship and one to the booster.
    for (const i of [0, 1, 2]) lines.push([v(x - half - 0.08, GROUND, z + 0.1 + i * 0.13), v(x - half - 0.08, 9.4 - i * 2, z + 0.1 + i * 0.13), 0.055])
    for (const y of [4.75, 9.3]) lines.push(...cable(v(x - half - 0.08, y, z + half * 0.6), v(0.55, y - 0.15, -0.1), 0.5, 0.055))
    return lines
}

/** The grated floors. */
const decks = () => Array.from({ length: TOWER.levels }, (_, i): Block => [v(TOWER.x, floorAt(i + 1), TOWER.z), v(TOWER.half * 2, 0.045, TOWER.half * 2)])

/** The walkways to the rocket, and the crane on the roof. */
function armLines(): Line[] {
    const { x, z, half } = TOWER, lines: Line[] = []
    for (const y of [4.4, 9.1]) for (const side of [-0.16, 0.16]) {
        lines.push([v(x - half, y, z + half + side), v(0.62, y, 0.1 + side), 0.08], [v(x - half, y + 0.4, z + half + side), v(0.62, y + 0.1, 0.1 + side), 0.05])
    }
    // Its arm reaches out over the rocket's side, with a short, heavy tail.
    const low = ROOF + 0.35, high = ROOF + 0.62
    for (const side of [-0.13, 0.13]) lines.push([v(x - 1.9, low, z + side), v(x + 0.9, low, z + side), 0.045], [v(x - 1.7, high, z + side), v(x + 0.9, high, z + side), 0.045])
    for (let i = 0; i < 9; i++) lines.push([v(x - 1.8 + i * 0.3, low, z + 0.13), v(x - 1.65 + i * 0.3, high, z + 0.13), 0.025], [v(x - 1.65 + i * 0.3, high, z + 0.13), v(x - 1.5 + i * 0.3, low, z + 0.13), 0.025])
    lines.push([v(x + 0.75, low - 0.08, z), v(x + 0.75, high + 0.1, z), 0.38], [v(x, ROOF, z), v(x, low, z), 0.3], [v(x - 1.6, low, z), v(x - 1.6, low - 0.5, z), 0.02])
    return lines
}

/** One tall mast on the roof catches the lightning. Long cables lead it to the ground, well away from the rocket. */
function lightningLines(): Line[] {
    const { x, z } = TOWER, tip = v(x + 0.35, ROOF + 5.6, z - 0.4)
    return [...cable(tip, v(30, LAND, -76), 2.2, 0.03, 16), ...cable(tip, v(80, LAND, 12), 2.2, 0.03, 16)]
}

/** The launch complex: pad, mount, tower and everything that stands around them. */
export function createLaunchSite(glowMap: THREE.Texture, mottle: THREE.Texture, sky: THREE.Color) {
    const steel = new THREE.MeshStandardMaterial({ color: "#a3a6a8", roughness: 0.62, metalness: 0.25 }), grating = new THREE.MeshStandardMaterial({ color: "#4d5054", roughness: 0.8, metalness: 0.3 })
    const white = new THREE.MeshStandardMaterial({ color: "#e4e2dd", roughness: 0.5 })
    const lamps = [1, 4, 7, 10, 13].map((level) => corner(TOWER, level % 4, floorAt(level)))
    return new THREE.Group().add(
        ...createLaunchGround(mottle, sky), ...createLaunchYard(steel, mottle), ...createFloodlights(glowMap, steel, grating, lamps),
        beams(steel, [...mountLines(), ...latticeLines(TOWER), ...armLines()]), beams(grating, [...fittingLines(), ...lightningLines()]), blocks(grating, decks()),
        beams(white, [[v(TOWER.x + 0.35, ROOF, TOWER.z - 0.4), v(TOWER.x + 0.35, ROOF + 5.6, TOWER.z - 0.4), 0.09]]),
    )
}
