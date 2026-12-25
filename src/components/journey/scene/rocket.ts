import * as THREE from "three"
import { mix } from "@/lib/math"
import type { Flight } from "../flight"
import type { Stunt } from "../stunts"
import { createBooster } from "./booster"
import { SHIP_BASE } from "./hull"
import { createPlume } from "./plume"
import { createMaterials } from "./rocketMaterials"
import { createShip, fromPivot } from "./ship"

/** Where the landing pads touch the ground, in stack height. */
export const FOOT_LEVEL = 6.55

const HOT = new THREE.Color("#ffd9a0"), BLUE = new THREE.Color("#cfe0ff")

/** The fire of both stages: their flames, the glow inside the engines and the light they throw. */
function createFire(glowMap: THREE.Texture) {
    const boosterGlow = new THREE.MeshBasicMaterial({ color: "#000", side: THREE.DoubleSide, transparent: true, fog: false }), shipGlow = boosterGlow.clone()
    const boosterPlume = createPlume(0.52, 15, glowMap), shipPlume = createPlume(0.3, 5.5, glowMap)
    boosterPlume.group.position.y = -0.24
    // After the smoke, which would otherwise cover the fire everywhere except in front of the engines.
    boosterPlume.group.renderOrder = 1
    shipPlume.group.position.y = fromPivot(SHIP_BASE) - 0.5
    const light = new THREE.PointLight("#ff9a4a", 0, 40, 1.6)

    const shine = (time: number, throttle: number, pitch: number, staged: boolean) => {
        light.color.copy(staged ? BLUE : HOT)
        light.position.y = staged ? SHIP_BASE - 1.1 : -2.2
        // Only light the surroundings from below while upright; in cruise the light would sit off-axis.
        light.intensity = throttle * (staged ? 14 : 70) * (1 + Math.sin(time * 61) * 0.06) * (1 - Math.max(0, pitch))
    }
    return {
        boosterGlow, shipGlow, boosterPlume, shipPlume, light,
        update(time: number, { separation, throttle, vacuum, smoke, pitch }: Flight) {
            // Until staging the booster burns; afterwards the ship's own engine takes over.
            const staged = separation > 0, boost = staged ? 0 : throttle, cruise = staged ? throttle : 0
            // Softer on the pad, where the view is right under it and the fire would burn out to flat white.
            boosterPlume.update(time, boost, vacuum, vacuum * 0.12, mix(0.36, 1, smoke))
            shipPlume.update(time, cruise, 0.55, 1)
            boosterGlow.color.copy(HOT).multiplyScalar(boost * 1.1)
            boosterGlow.opacity = boost
            shipGlow.color.copy(BLUE).multiplyScalar(cruise * 1.4)
            shipGlow.opacity = cruise
            shine(time, throttle, pitch, staged)
        },
    }
}

/** The whole stack: booster, ship and their fire. */
export function createRocket(glowMap: THREE.Texture) {
    const materials = createMaterials(), fire = createFire(glowMap)
    const booster = createBooster(materials, fire.boosterGlow), ship = createShip(materials, fire.shipGlow)
    booster.group.add(fire.boosterPlume.group)
    ship.group.add(fire.shipPlume.group)
    return {
        stack: new THREE.Group().add(booster.group, ship.group, fire.light),
        board: ship.board,
        update(time: number, flight: Flight, heading: number, stunt: Stunt) {
            fire.update(time, flight)
            booster.separate(flight.separation)
            ship.update(time, flight, heading, stunt)
        },
    }
}
