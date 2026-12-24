import * as THREE from "three"
import { ease, mix } from "@/lib/math"
import type { Flight } from "../flight"
import { createPlume } from "./plume"
import { hullTextures, ribTexture } from "./textures"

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
        ship: paint(hullTextures({ seed: 9, soot: 0.1, stripe: "#e8935a", bands: [{ from: 0, to: 0.1, color: "#14171f" }, { from: 0.9, to: 0.93, color: "#e8935a" }] })),
        nose: paint(hullTextures({ seed: 12, soot: 0, bands: [{ from: 0.72, to: 1, color: "#14171f" }] })),
        dark: new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.55, metalness: 0.35, fog: false }),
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
    booster.add(boosterPlume.group)

    // Ship: hull, ogive nose with a window, vacuum engine and four folding legs. Built about its pivot.
    const ship = new THREE.Group()
    ship.position.y = SHIP_CENTRE
    const at = (stackHeight: number) => stackHeight - SHIP_CENTRE
    ship.add(part(tube(RADIUS, RADIUS, 2.2), materials.ship, at(SHIP_BASE + 1.1)))
    const ogive: THREE.Vector2[] = []
    for (let i = 0; i <= 40; i++) {
        const t = i / 40
        ogive.push(new THREE.Vector2(RADIUS * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.9))), t * 1.5))
    }
    ship.add(part(new THREE.LatheGeometry(ogive, 96), materials.nose, at(SHIP_BASE + 2.2)))
    const base = part(new THREE.CircleGeometry(RADIUS, 64), materials.dark, at(SHIP_BASE))
    base.rotation.x = Math.PI / 2
    ship.add(base)
    for (const angle of [0, 2.1, 4.2]) {
        const mount = new THREE.Group()
        mount.rotation.y = angle
        const pane = part(new THREE.SphereGeometry(0.15, 40, 24), materials.glass)
        pane.scale.z = 0.24
        pane.position.set(0, at(9.95), RADIUS * 0.965)
        const frame = part(new THREE.TorusGeometry(0.16, 0.026, 12, 48), materials.metal)
        frame.position.copy(pane.position)
        mount.add(pane, frame)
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
    const hot = new THREE.Color("#ffd9a0"), blue = new THREE.Color("#cfe0ff")

    return {
        stack,
        /** `heading` tips the nose up or down from level flight, in radians. */
        update(time: number, flight: Flight, heading: number) {
            const { separation, throttle, vacuum } = flight
            // Until staging the booster burns; afterwards the ship's own engine takes over.
            const staged = separation > 0
            const boost = staged ? 0 : throttle, cruise = staged ? throttle : 0
            boosterPlume.update(time, boost, vacuum, vacuum * 0.12)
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
            ship.rotation.y = flight.pitch * time * 0.12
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
