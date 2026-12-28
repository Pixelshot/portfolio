import * as THREE from "three"
import { createCladding } from "./cladding"
import { GROUND, LAND } from "./launchGround"
import { solid, withoutShadows } from "./mesh"
import { beams, blocks, latticeLines, v, type Block, type Lattice, type Line } from "./steel"

/**
 * What stands around a launch pad at Kennedy Space Center, modelled on Launch Complex 39A in the Shuttle years and scaled to
 * this rocket, about 14 feet to a unit: the platform, the rotating service building, the water tower, the fuel tanks and the
 * assembly building on the skyline.
 */

/** The steel platform under the rocket, open in the middle for the flames, with a box of pipes on either side of the engines. */
const PLATFORM = { long: 11.4, deep: 9.6, high: 0.95, hole: 2.5 }

function platformBlocks(): Block[] {
    const { long, deep, high, hole } = PLATFORM, y = GROUND + 0.35 + high / 2, side = (long - hole * 2) / 2, end = (deep - hole * 2) / 2
    return [
        ...[-1, 1].map((s): Block => [v(s * (hole + side / 2), y, 0), v(side, high, deep)]),
        ...[-1, 1].map((s): Block => [v(0, y, s * (hole + end / 2)), v(hole * 2, high, end)]),
        // Ribs down its flanks, and the feet it stands on.
        ...Array.from({ length: 13 }, (_, i): Block[] => [-1, 1].map((s) => [v((i / 6 - 1) * (long / 2 - 0.1), y, s * (deep / 2 + 0.05)), v(0.09, high, 0.1)])).flat(),
        ...[-1, 1].flatMap((s) => [-1, 0, 1].map((t): Block => [v(s * 4.6, GROUND + 0.18, t * 3.8), v(0.8, 0.36, 0.8)])),
        ...[-1, 1].map((s): Block => [v(s * 3.4, GROUND + 0.35 + high + 0.75, -1.2), v(0.55, 1.5, 0.8)]),
    ]
}

/** A handrail around the platform. */
function railLines(): Line[] {
    const { long, deep, high } = PLATFORM, foot = GROUND + 0.35 + high, x = long / 2 - 0.08, z = deep / 2 - 0.08
    const corners = [v(-x, foot, -z), v(x, foot, -z), v(x, foot, z), v(-x, foot, z)]
    return corners.flatMap((from, i): Line[] => {
        const to = corners[(i + 1) % 4], raised = (point: THREE.Vector3, by: number) => point.clone().setY(foot + by)
        const posts = Array.from({ length: 9 }, (_, n): Line => {
            const at = from.clone().lerp(to, n / 9)
            return [at, raised(at, 0.3), 0.025]
        })
        return [[raised(from, 0.3), raised(to, 0.3), 0.025], [raised(from, 0.16), raised(to, 0.16), 0.018], ...posts]
    })
}

/** The rotating service building, swung away from the rocket: a tall clad room carried high up in a steel frame. */
const ROOM = { x: 9.6, z: -7.4 }
const FRAME: Lattice = { ...ROOM, half: 1.9, foot: GROUND, levels: 7, step: 1.95, thick: [0.17, 0.1, 0.07] }

function roomBlocks(): Block[] {
    const { x, z } = ROOM, middle = GROUND + 8.7
    return [
        [v(x, middle, z), v(3.3, 7.6, 3.3)], [v(x - 0.6, middle + 4.4, z), v(1.6, 1.2, 2)],
        ...[0, 1, 2, 3].map((i): Block => [v(x, GROUND + 5 + i * 2.45, z), v(3.95, 0.09, 3.95)]),
        // The doors that closed around the ship.
        ...[-1, 1].map((s): Block => [v(x - 1.7, middle, z + s * 0.78), v(0.12, 7, 1.4)]),
    ]
}

/** The bridge on which it swings, from the tower. */
const bridgeLines = (): Line[] => [2.2, 6.1, 10].flatMap((y): Line[] => {
    const from = v(3.6, GROUND + y, -1.8), to = v(ROOM.x - 1.9, GROUND + y, ROOM.z + 1.4), up = v(0, 0.7, 0)
    return [[from, to, 0.12], [from.clone().add(up), to.clone().add(up), 0.09], [from, to.clone().add(up), 0.06]]
})

/** The water that dampens the noise of the launch waits in a round tank on tall legs. */
function createWaterTower(steel: THREE.Material, white: THREE.Material) {
    const legs = 6, foot = LAND, top = foot + 14.8, at = (i: number, r: number, y: number) => v(Math.cos((i / legs) * Math.PI * 2) * r, y, Math.sin((i / legs) * Math.PI * 2) * r)
    const lines = Array.from({ length: legs }, (_, i): Line[] => [
        [at(i, 3, foot), at(i, 2.3, top), 0.2],
        ...[0, 1, 2].flatMap((n): Line[] => {
            const y = (t: number) => foot + (top - foot) * t / 3, r = (t: number) => 3 - 0.7 * t / 3
            return [[at(i, r(n + 1), y(n + 1)), at(i + 1, r(n + 1), y(n + 1)), 0.09], [at(i, r(n), y(n)), at(i + 1, r(n + 1), y(n + 1)), 0.05]]
        }),
    ]).flat()
    const tank = solid(new THREE.SphereGeometry(2.7, 32, 20), white, 0, top + 1.2)
    tank.scale.y = 0.78
    const tower = new THREE.Group().add(beams(steel, lines), tank, solid(new THREE.CylinderGeometry(0.42, 0.42, top - foot, 16), white, 0, (top + foot) / 2), solid(new THREE.TorusGeometry(2.85, 0.07, 6, 48).rotateX(Math.PI / 2), steel, 0, top + 1))
    tower.position.set(16, 0, -75)
    return tower
}

/** A round tank for super-cold fuel, on short legs, with a pipe on trestles toward the pad. */
function createFuelTank(steel: THREE.Material, white: THREE.Material, radius: number, { x, z }: { x: number; z: number }) {
    const middle = LAND + radius + 1.2, lines: Line[] = Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2, out = radius * 0.94
        return [v(x + Math.cos(angle) * out, LAND, z + Math.sin(angle) * out), v(x + Math.cos(angle) * out, middle, z + Math.sin(angle) * out), 0.16]
    })
    const from = v(x, LAND + 0.9, z), to = v(x * 0.45, LAND + 0.9, z * 0.45)
    lines.push([from, to, 0.16], ...Array.from({ length: 9 }, (_, i): Line => {
        const at = from.clone().lerp(to, (i + 1) / 9)
        return [at.clone().setY(LAND), at, 0.1]
    }))
    return [beams(steel, lines), solid(new THREE.SphereGeometry(radius, 32, 20), white, x, middle, z)]
}

/**
 * The building where rockets are put together, far off in the haze: white, with gray bands, four tall doors made of
 * stacked panels, a lower wing, and the control center beside it.
 */
function skyline(): { walls: Block[]; bands: Block[]; doors: Block[] } {
    const x = -24, z = -146, block = (dx: number, dz: number, w: number, h: number, d: number, up = 0): Block => [v(x + dx, LAND + up + h / 2, z + dz), v(w, h, d)]
    return {
        walls: [block(0, 0, 14.5, 16, 12), block(1, 8.4, 10, 6.2, 6), block(13, 5, 7, 2.6, 5), block(12, 5, 4, 1, 3, 2.6)],
        bands: [...[-5.4, 5.4].map((dx) => block(dx, 6.02, 2.9, 14.9, 0.3)), block(0, 6.02, 2.2, 9.5, 0.2, 6.3), block(0, 0, 14.7, 0.4, 12.2, 15.7)],
        doors: [-5.4, 5.4].flatMap((dx) => Array.from({ length: 7 }, (_, i) => block(dx, 6.2, 1.9, 1.75, 0.3, 0.2 + i * 1.95))),
    }
}

export function createLaunchYard(steel: THREE.Material, mottle: THREE.Texture) {
    const gray = createCladding(mottle, "#8d9093", [1.5, 0.95], 0.6), white = createCladding(mottle, "#dad8d2", [1.1, 1.22], 0.55), tank = createCladding(mottle, "#eeece7", [1.7, 1.1], 0.14)
    const wall = createCladding(mottle, "#d9d7d2", [2.4, 1.6], 0.3), dark = createCladding(mottle, "#5b5f65", [2, 0.65], 0.3)
    const { walls, bands, doors } = skyline(), distant = new THREE.Group().add(
        blocks(wall, walls), blocks(gray, bands), blocks(dark, doors), createWaterTower(steel, tank),
        ...createFuelTank(steel, tank, 3.1, { x: -11, z: -76 }), ...createFuelTank(steel, tank, 2.5, { x: 15.5, z: -54 }),
    )
    return [
        blocks(gray, platformBlocks()), beams(steel, [...railLines(), ...latticeLines(FRAME), ...bridgeLines()]), blocks(white, roomBlocks()),
        withoutShadows(distant),
    ]
}
