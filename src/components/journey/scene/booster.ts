import * as THREE from "three"
import { ease } from "@/lib/math"
import { createEngine } from "./engine"
import { RADIUS, tube, underside } from "./hull"
import { fourAround, solid } from "./mesh"
import type { Materials } from "./rocketMaterials"

/** A lattice of thin bars that steers the booster on its way back. */
function gridFin({ dark }: Materials) {
    const width = 0.42, height = 0.52, bars = 5, fin = new THREE.Group()
    for (let i = 0; i <= bars; i++) fin.add(
        solid(new THREE.BoxGeometry(width, 0.018, 0.07), dark, 0, (i / bars) * height),
        solid(new THREE.BoxGeometry(0.018, height, 0.07), dark, (i / bars - 0.5) * width, height / 2),
    )
    fin.position.set(0, 6.72, RADIUS + 0.06)
    return fin
}

/** Nine engines: eight in a ring and one in the middle. */
function engines(materials: Materials, glow: THREE.Material) {
    return Array.from({ length: 9 }, (_, i) => {
        const engine = createEngine(0.125, materials, glow), angle = (i / 8) * Math.PI * 2
        if (i < 8) engine.position.set(Math.cos(angle) * 0.345, 0, Math.sin(angle) * 0.345)
        return engine
    })
}

/** The lower stage: hull, engines on a thrust plate, a black interstage and four grid fins. */
export function createBooster(materials: Materials, glow: THREE.Material) {
    const { booster: painted, dark } = materials
    const group = new THREE.Group().add(
        solid(tube(RADIUS, RADIUS, 6.3), painted, 0, 3.45), solid(tube(RADIUS, RADIUS * 1.06, 0.34), dark, 0, 0.17),
        underside(RADIUS * 1.05, dark, 0.06), solid(tube(RADIUS, RADIUS, 0.98), dark, 0, 7.1),
        ...engines(materials, glow),
        ...fourAround((mount, i) => {
            mount.add(gridFin(materials))
            // The covered pipes run down two sides only.
            if (i % 2 === 0) mount.add(solid(new THREE.BoxGeometry(0.09, 5.7, 0.06), painted, 0, 3.4, RADIUS + 0.01))
        }),
    )
    return {
        group,
        /** Falls away and tumbles as the ship flies on. */
        separate(separation: number) {
            const fall = ease(separation)
            group.visible = separation < 1
            group.position.set(-3.2 * fall * fall, -0.5 * separation - 24 * separation * separation, 1.6 * fall * fall)
            group.rotation.set(0.5 * fall, 0, 0.75 * fall)
        },
    }
}
