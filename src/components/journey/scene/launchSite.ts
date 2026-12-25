import * as THREE from "three"
import { lay } from "./mesh"
import { groundTexture } from "./textures"

/** The launch pad's surface, in stack height before lift-off. */
export const GROUND = -3.4

type Line = readonly [from: THREE.Vector3, to: THREE.Vector3, width: number]
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Draws any number of straight beams as one instanced mesh. */
function beams(material: THREE.Material, lines: readonly Line[]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, lines.length)
    const up = v(0, 1, 0), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), dir = new THREE.Vector3()
    lines.forEach(([a, b, width], i) => {
        dir.subVectors(b, a)
        const length = dir.length()
        turn.setFromUnitVectors(up, dir.normalize())
        matrix.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), turn, v(width, length, width))
        mesh.setMatrixAt(i, matrix)
    })
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
}

/** The service tower beside the rocket: where it stands, half its width, and its floors. */
const TOWER = { x: 2.9, z: -1.6, half: 0.72, levels: 14, step: 1.12 }
const floorAt = (level: number) => GROUND + level * TOWER.step
const corner = (i: number, y: number) => v(TOWER.x + (i === 0 || i === 3 ? -TOWER.half : TOWER.half), y, TOWER.z + (i < 2 ? -TOWER.half : TOWER.half))

/** Four pylons outside the exhaust, each with an arm that clamps the booster's foot. */
function mountLines(): Line[] {
    return Array.from({ length: 4 }, (_, i) => {
        const angle = (i / 4) * Math.PI * 2 + 0.34, out = (r: number, y: number) => v(Math.cos(angle) * r, y, Math.sin(angle) * r)
        return [[out(2.3, GROUND), out(1.7, 0.9), 0.16], [out(1.72, 0.75), out(0.52, 0.3), 0.11], [out(1.9, -0.4), out(0.95, 0.42), 0.06]] as Line[]
    }).flat()
}

/** The tower's lattice: four posts, then a ring and a diagonal on every side of every floor. */
function towerLines(): Line[] {
    const { levels } = TOWER, lines: Line[] = []
    for (let i = 0; i < 4; i++) lines.push([corner(i, GROUND), corner(i, floorAt(levels)), 0.13])
    for (let level = 0; level < levels; level++) for (let i = 0; i < 4; i++) {
        const y = floorAt(level), top = y + TOWER.step, next = (i + 1) % 4
        // The diagonals change direction from floor to floor.
        const [from, to] = level % 2 ? [i, next] : [next, i]
        lines.push([corner(i, top), corner(next, top), 0.07], [corner(from, y), corner(to, top), 0.05])
    }
    return lines
}

/** The walkways to the rocket, the tower's mast and the lightning masts around the pad. */
function mastLines(): Line[] {
    const { x, z, half, levels } = TOWER, lines: Line[] = []
    for (const y of [4.4, 9.1]) for (const side of [-0.16, 0.16]) {
        lines.push([v(x - half, y, z + half + side), v(0.62, y, 0.1 + side), 0.08], [v(x - half, y + 0.4, z + half + side), v(0.62, y + 0.1, 0.1 + side), 0.05])
    }
    lines.push([v(x, floorAt(levels), z), v(x, floorAt(levels) + 3.4, z), 0.06])
    for (const [a, b] of [[-13, -15], [12, -13], [21, 4]]) lines.push([v(a, GROUND, b), v(a, 12.5, b), 0.07], [v(a, 12.5, b), v(a, 15.5, b), 0.03])
    return lines
}

/** A rough, tiling surface. `repeat` is how often its picture fits across. */
function surface(color: string, roughness: number, map: THREE.Texture, repeat: number) {
    map.repeat.set(repeat, repeat)
    return new THREE.MeshStandardMaterial({ color, roughness, map })
}

/** The flat coast, the round pad on it and the road that leads there. */
function createGround() {
    const concrete = surface("#8d8b88", 0.95, groundTexture(16, 0.5, 256), 3), land = surface("#2a3226", 1, groundTexture(8, 1.3, 256), 60)
    const coast = lay(new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), land), "up")
    coast.position.y = GROUND - 0.12
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.5, 0.5, 80), concrete)
    pad.position.y = GROUND - 0.25
    const road = lay(new THREE.Mesh(new THREE.PlaneGeometry(5, 260), concrete), "up")
    road.position.set(0, GROUND - 0.09, 140)
    for (const mesh of [coast, pad, road]) mesh.receiveShadow = true
    return [coast, pad, road]
}

/** The pad's floodlights: up the tower and around the edge. */
function createLamps(glowMap: THREE.Texture) {
    const material = new THREE.SpriteMaterial({ map: glowMap, color: "#ffdcae", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    const spots = [
        ...[1, 4, 7, 10, 13].map((level) => corner(level % 4, floorAt(level))),
        ...Array.from({ length: 14 }, (_, i) => v(Math.cos(i * 0.449) * 15.4, GROUND + 0.25, Math.sin(i * 0.449) * 15.4)),
    ]
    return spots.map((spot) => {
        const lamp = new THREE.Sprite(material)
        lamp.position.copy(spot)
        lamp.scale.setScalar(1.1)
        return lamp
    })
}

/** The launch complex: pad, mount over a flame trench, lattice tower, lightning masts and flat coast. */
export function createLaunchSite(glowMap: THREE.Texture) {
    const steel = new THREE.MeshStandardMaterial({ color: "#59606c", roughness: 0.55, metalness: 0.6 })
    return new THREE.Group().add(...createGround(), beams(steel, [...mountLines(), ...towerLines(), ...mastLines()]), ...createLamps(glowMap))
}
