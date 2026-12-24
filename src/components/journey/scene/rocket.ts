import * as THREE from "three"
import { ease, mix } from "@/lib/math"
import type { Flight } from "../flight"
import { HATCH } from "../stroll"
import type { Stunt } from "../stunts"
import { createPlume } from "./plume"
import { hullTextures, ribTexture } from "./textures"
import { markSolid } from "./depth"
import { createPassenger } from "./passenger"
import { createCabin, cutPorthole, PORTHOLE } from "./porthole"

const RADIUS = 0.5
const SHIP_BASE = 7.6
/** The ship turns about its middle; this height in the stack is the pivot. */
export const SHIP_CENTRE = 9.4
/** Where the landing pads touch the ground, in stack height. */
export const FOOT_LEVEL = 6.55

type Material = THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial
const part = (geometry: THREE.BufferGeometry, material: Material, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.y = y
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
}
const tube = (top: number, bottom: number, height: number, segments = 96) => new THREE.CylinderGeometry(top, bottom, height, segments, 1, true)

function createMaterials() {
    const paint = (textures: ReturnType<typeof hullTextures>) => new THREE.MeshPhysicalMaterial({
        ...textures, bumpScale: 1.1, roughness: 1, metalness: 0.08, clearcoat: 0.55, clearcoatRoughness: 0.28, fog: false,
    })
    const ribs = ribTexture(120)
    return {
        booster: paint(hullTextures({ seed: 4, soot: 0.34, label: "CYBER ECONOMIST", bands: [{ from: 0.965, to: 1, color: "#14171f" }, { from: 0, to: 0.06, color: "#1a1c22" }] })),
        ship: paint(hullTextures({ seed: 9, soot: 0.1, stripe: "#e8935a", rollMark: { from: 0.36, to: 0.61 }, bands: [{ from: 0, to: 0.1, color: "#14171f" }, { from: 0.9, to: 0.93, color: "#e8935a" }] })),
        nose: paint(hullTextures({ seed: 12, soot: 0, size: 1024, bands: [{ from: 0.72, to: 1, color: "#14171f" }] })),
        dark: new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.55, metalness: 0.35, fog: false }),
        lining: new THREE.MeshStandardMaterial({ color: "#b9b6ae", roughness: 0.75, fog: false }),
        metal: new THREE.MeshStandardMaterial({ color: "#9a9ca3", roughness: 0.32, metalness: 1, fog: false }),
        bell: new THREE.MeshStandardMaterial({ color: "#8b817a", roughness: 0.34, metalness: 1, bumpMap: ribs, bumpScale: 2.4, side: THREE.DoubleSide, fog: false }),
        glass: new THREE.MeshPhysicalMaterial({ color: "#0a1220", roughness: 0.06, metalness: 0.2, clearcoat: 1, fog: false }),
    }
}
type Materials = ReturnType<typeof createMaterials>

/** One engine: a flared bell, its throat, and the plumbing above it. */
function engine(scale: number, materials: Materials, throats: THREE.MeshBasicMaterial) {
    const group = new THREE.Group()
    const profile: THREE.Vector2[] = []
    for (let i = 0; i <= 24; i++) {
        const t = i / 24
        profile.push(new THREE.Vector2(scale * (0.32 + 0.68 * Math.pow(t, 0.62)), -t * scale * 2.1))
    }
    group.add(part(new THREE.LatheGeometry(profile, 56), materials.bell))
    const lip = part(new THREE.TorusGeometry(scale, scale * 0.045, 10, 56), materials.metal, -scale * 2.1)
    lip.rotation.x = Math.PI / 2
    group.add(lip)
    for (const [y, r] of [[-0.35, 0.68], [-0.95, 0.86]] as const) {
        const ring = part(new THREE.TorusGeometry(scale * r, scale * 0.04, 8, 48), materials.metal, y * scale)
        ring.rotation.x = Math.PI / 2
        group.add(ring)
    }
    group.add(part(new THREE.SphereGeometry(scale * 0.4, 24, 16), materials.metal, scale * 0.15))
    group.add(part(new THREE.CylinderGeometry(scale * 0.16, scale * 0.16, scale * 1.1, 12), materials.metal, scale * 0.6))
    const throat = new THREE.Mesh(new THREE.CircleGeometry(scale * 0.9, 40), throats)
    throat.rotation.x = Math.PI / 2
    throat.position.y = -scale * 1.45
    group.add(throat)
    return group
}

function gridFin(materials: Materials) {
    const fin = new THREE.Group()
    const w = 0.42, h = 0.52, bars = 5
    for (let i = 0; i <= bars; i++) {
        const across = part(new THREE.BoxGeometry(w, 0.018, 0.07), materials.dark, (i / bars) * h)
        const up = part(new THREE.BoxGeometry(0.018, h, 0.07), materials.dark, h / 2)
        up.position.x = (i / bars - 0.5) * w
        fin.add(across, up)
    }
    return fin
}

/** The ship's straight hull with its hatch: a door that is a piece of the hull itself, and a lit cabin behind it. */
function shipHull(materials: Materials) {
    const height = 2.2, low = HATCH.sill - SHIP_BASE, high = HATCH.top - SHIP_BASE, { half } = HATCH, wall = 0.035
    const hull = new THREE.Group()
    // Any patch of the hull, keeping its place in the paintwork so the joins do not show.
    const patch = (from: number, to: number, y0: number, y1: number) => {
        const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, y1 - y0, Math.ceil((to - from) * 16), 1, true, from, to - from)
        const uv = geometry.getAttribute("uv")
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (from + uv.getX(i) * (to - from)) / (Math.PI * 2), mix(y0, y1, uv.getY(i)) / height)
        return part(geometry, materials.ship, (y0 + y1) / 2)
    }
    const round = Math.PI * 2
    hull.add(patch(0, round, 0, low), patch(0, round, high, height), patch(half, round - half, low, high))

    // Bars bent around the hull: the frame of the doorway, and the edges of the door.
    const bent = (from: number, to: number, y0: number, y1: number, inner: number, outer: number, material: THREE.Material) => {
        const geometry = new THREE.BoxGeometry(to - from, y1 - y0, outer - inner, Math.max(1, Math.ceil((to - from) * 20)), 1, 1)
        const p = geometry.getAttribute("position")
        for (let i = 0; i < p.count; i++) {
            const angle = (from + to) / 2 + p.getX(i), r = (inner + outer) / 2 + p.getZ(i)
            p.setXYZ(i, Math.sin(angle) * r, p.getY(i), Math.cos(angle) * r)
        }
        geometry.computeVertexNormals()
        const made = new THREE.Mesh(geometry, material)
        made.position.y = (y0 + y1) / 2
        made.castShadow = made.receiveShadow = true
        return made
    }
    const lip = 0.035, inner = RADIUS - 0.05, outer = RADIUS + 0.008
    hull.add(
        bent(-half - lip, half + lip, low - 0.03, low, inner, outer, materials.dark), bent(-half - lip, half + lip, high, high + 0.03, inner, outer, materials.dark),
        bent(-half - lip, -half, low, high, inner, outer, materials.dark), bent(half, half + lip, low, high, inner, outer, materials.dark),
    )

    // Cabin: padded walls lit by strip lights, seen only through the open doorway.
    const cabin = new THREE.Group()
    const lining = new THREE.MeshStandardMaterial({ color: "#c9c3b8", roughness: 0.9, side: THREE.BackSide, emissive: "#ffcf94", emissiveIntensity: 0.32, fog: false })
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2b8").multiplyScalar(1.6), fog: false })
    const walls = new THREE.Mesh(tube(inner, inner, high - low), lining)
    walls.position.y = (low + high) / 2
    walls.receiveShadow = true
    const floor = part(new THREE.CircleGeometry(inner, 48), materials.dark, low + 0.002), ceiling = new THREE.Mesh(new THREE.CircleGeometry(inner, 48), lamp)
    floor.rotation.x = -Math.PI / 2
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.y = high - 0.002
    cabin.add(walls, floor, ceiling)
    for (const angle of [2.3, Math.PI, 3.98]) cabin.add(bent(angle - 0.035, angle + 0.035, low + 0.15, high - 0.12, inner - 0.02, inner - 0.004, lamp))
    for (const y of [0.32, 0.62, 0.92]) cabin.add(bent(2.42, 3.86, low + y, low + y + 0.02, inner - 0.018, inner - 0.002, materials.metal))
    hull.add(cabin)

    // The door hangs on its right edge and swings outward.
    const door = new THREE.Group(), leaf = new THREE.Group(), gap = 0.008
    door.position.set(Math.sin(half) * RADIUS, 0, Math.cos(half) * RADIUS)
    leaf.position.copy(door.position).negate()
    const skin = patch(-half + gap, half - gap, low + gap, high - gap)
    leaf.add(skin, bent(-half + gap, half - gap, low + gap, high - gap, RADIUS - wall, RADIUS - 0.002, materials.lining))
    leaf.add(bent(-half + 0.1, half - 0.1, low + 0.12, high - 0.12, RADIUS - wall - 0.012, RADIUS - wall, materials.dark))
    leaf.add(bent(-half + 0.07, -half + 0.13, low + 0.6, low + 0.82, RADIUS, RADIUS + 0.022, materials.metal))
    door.add(leaf)
    hull.add(door)
    return {
        hull,
        open(amount: number) {
            cabin.visible = amount > 0
            door.rotation.y = amount * 1.95
        },
    }
}

export function createRocket(glowMap: THREE.Texture) {
    const materials = createMaterials()
    const throats = new THREE.MeshBasicMaterial({ color: "#000", side: THREE.DoubleSide, transparent: true, fog: false })
    const shipThroat = throats.clone()
    const stack = new THREE.Group()

    // Booster: hull, nine engines on a thrust plate, a black interstage and four grid fins.
    const booster = new THREE.Group()
    booster.add(part(tube(RADIUS, RADIUS, 6.3), materials.booster, 3.45))
    booster.add(part(tube(RADIUS, RADIUS * 1.06, 0.34), materials.dark, 0.17))
    const plate = part(new THREE.CircleGeometry(RADIUS * 1.05, 64), materials.dark, 0.06)
    plate.rotation.x = Math.PI / 2
    booster.add(plate)
    booster.add(part(tube(RADIUS, RADIUS, 0.98), materials.dark, 7.1))
    for (let i = 0; i < 9; i++) {
        const nozzle = engine(0.125, materials, throats)
        const angle = (i / 8) * Math.PI * 2
        if (i < 8) nozzle.position.set(Math.cos(angle) * 0.345, 0, Math.sin(angle) * 0.345)
        booster.add(nozzle)
    }
    for (let i = 0; i < 4; i++) {
        const mount = new THREE.Group()
        mount.rotation.y = Math.PI / 4 + (i * Math.PI) / 2
        const fin = gridFin(materials)
        fin.position.set(0, 6.72, RADIUS + 0.06)
        const raceway = part(new THREE.BoxGeometry(0.09, 5.7, 0.06), materials.booster, 3.4)
        raceway.position.z = RADIUS + 0.01
        mount.add(fin)
        if (i % 2 === 0) mount.add(raceway)
        booster.add(mount)
    }
    const boosterPlume = createPlume(0.52, 15, glowMap)
    boosterPlume.group.position.y = -0.24
    // After the smoke, which would otherwise cover the fire everywhere except in front of the engines.
    boosterPlume.group.renderOrder = 1
    booster.add(boosterPlume.group)

    // Ship: hull, ogive nose with a window, vacuum engine and four folding legs. Built about its pivot.
    const ship = new THREE.Group()
    ship.position.y = SHIP_CENTRE
    const at = (stackHeight: number) => stackHeight - SHIP_CENTRE
    const hatch = shipHull(materials)
    hatch.hull.position.y = at(SHIP_BASE)
    ship.add(hatch.hull)
    const ogive: THREE.Vector2[] = []
    for (let i = 0; i <= 40; i++) {
        const t = i / 40
        ogive.push(new THREE.Vector2(RADIUS * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.9))), t * 1.5))
    }
    ship.add(part(new THREE.LatheGeometry(ogive, 96), materials.nose, at(SHIP_BASE + 2.2)))
    const base = part(new THREE.CircleGeometry(RADIUS, 64), materials.dark, at(SHIP_BASE))
    base.rotation.x = Math.PI / 2
    ship.add(base)
    cutPorthole(materials.nose)
    const porthole = createCabin(materials.dark)
    let passenger: ReturnType<typeof createPassenger> | undefined
    for (const angle of [0, 2.1, 4.2]) {
        const mount = new THREE.Group()
        mount.rotation.y = angle
        const frame = part(new THREE.TorusGeometry(PORTHOLE.r + 0.01, 0.03, 14, 64), materials.metal)
        frame.position.set(0, at(SHIP_BASE + 2.2 + PORTHOLE.y), RADIUS * 0.95)
        mount.add(frame)
        // The front window is a real opening with a cabin behind it; the other two are dark glass.
        if (angle === 0) {
            porthole.position.y = frame.position.y
            mount.add(porthole)
        } else {
            const pane = part(new THREE.SphereGeometry(PORTHOLE.r, 40, 24), materials.glass)
            pane.scale.z = 0.18
            pane.position.copy(frame.position)
            mount.add(pane)
        }
        ship.add(mount)
    }
    const shipEngine = engine(0.25, materials, shipThroat)
    shipEngine.position.y = at(SHIP_BASE) - 0.02
    ship.add(shipEngine)
    const shipPlume = createPlume(0.3, 5.5, glowMap)
    shipPlume.group.position.y = at(SHIP_BASE) - 0.5
    ship.add(shipPlume.group)

    const legs: THREE.Group[] = [], pads: THREE.Mesh[] = []
    for (let i = 0; i < 4; i++) {
        const mount = new THREE.Group()
        mount.rotation.y = Math.PI / 4 + (i * Math.PI) / 2
        const leg = new THREE.Group()
        leg.position.set(0, at(SHIP_BASE + 0.28), RADIUS * 0.98)
        const beam = part(new THREE.BoxGeometry(0.17, 1.62, 0.075), materials.ship, 0.81)
        const strut = part(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 10), materials.metal, 0.62)
        strut.position.z = 0.07
        const pad = part(new THREE.CylinderGeometry(0.13, 0.17, 0.05, 28), materials.metal, 1.62)
        leg.add(beam, strut, pad)
        mount.add(leg)
        ship.add(mount)
        legs.push(leg)
        pads.push(pad)
    }
    stack.add(booster, ship)

    const engineLight = new THREE.PointLight("#ff9a4a", 0, 40, 1.6)
    engineLight.position.y = -2.2
    stack.add(engineLight)
    const bank = new THREE.Quaternion(), dive = new THREE.Euler()
    const hot = new THREE.Color("#ffd9a0"), blue = new THREE.Color("#cfe0ff")

    return {
        stack,
        /** Seats the astronaut behind the front porthole. Separate, because nobody can see that far in at first. */
        board() {
            passenger = createPassenger()
            passenger.group.scale.setScalar(0.62)
            markSolid(passenger.group)
            porthole.add(passenger.group)
            return passenger.group
        },
        /** `heading` tips the nose up or down from level flight, in radians; a stunt spins the ship on top of that. */
        update(time: number, flight: Flight, heading: number, stunt: Stunt) {
            const { separation, throttle, vacuum } = flight
            // Until staging the booster burns; afterwards the ship's own engine takes over.
            const staged = separation > 0
            const boost = staged ? 0 : throttle, cruise = staged ? throttle : 0
            // Softer on the pad, where the view is right under it and the fire would burn out to flat white.
            boosterPlume.update(time, boost, vacuum, vacuum * 0.12, mix(0.36, 1, flight.smoke))
            shipPlume.update(time, cruise, 0.55, 1)
            throats.color.copy(hot).multiplyScalar(boost * 1.1)
            throats.opacity = boost
            shipThroat.color.copy(blue).multiplyScalar(cruise * 1.4)
            shipThroat.opacity = cruise

            const fall = ease(separation)
            booster.visible = separation < 1
            booster.position.set(-3.2 * fall * fall, -0.5 * separation - 24 * separation * separation, 1.6 * fall * fall)
            booster.rotation.set(0.5 * fall, 0, 0.75 * fall)

            ship.rotation.z = (-Math.PI / 2) * flight.pitch + heading
            // A slow roll about the ship's own long axis keeps light moving over the hull in cruise.
            ship.rotation.order = "ZYX"
            ship.rotation.y = flight.pitch * Math.sin(time * 0.11) * 1.5 + stunt.roll
            ship.rotation.x = stunt.swing * 0.4
            ship.quaternion.premultiply(bank.setFromEuler(dive.set(0, 0.4 * flight.dive, 0.62 * flight.dive)))
            hatch.open(flight.hatch)
            if (passenger) {
                // Down on the Moon they leave the window and head for the hatch.
                passenger.group.visible = flight.leave < 1
                passenger.group.position.set(0.06, -0.02 - 0.45 * flight.leave, 0.17 - 0.1 * flight.leave)
                passenger.update(time)
            }
            const swing = THREE.MathUtils.degToRad(141)
            for (const leg of legs) leg.rotation.x = flight.legs * swing
            // Pads lie flat against the hull until the legs come down, then sit level.
            for (const pad of pads) {
                pad.rotation.x = mix(-Math.PI / 2, -swing, flight.legs)
                pad.scale.setScalar(mix(0.5, 1, flight.legs))
            }

            engineLight.color.copy(staged ? blue : hot)
            engineLight.intensity = throttle * (staged ? 14 : 70) * (1 + Math.sin(time * 61) * 0.06)
            engineLight.position.y = staged ? SHIP_BASE - 1.1 : -2.2
            // Only light the surroundings from below while upright; in cruise the light would sit off-axis.
            if (flight.pitch > 0) engineLight.intensity *= 1 - flight.pitch
        },
    }
}
