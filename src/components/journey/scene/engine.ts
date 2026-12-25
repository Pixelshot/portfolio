import * as THREE from "three"
import { lay, solid, turned } from "./mesh"
import type { Materials } from "./rocketMaterials"

/** One engine: a flared bell, its throat, and the plumbing above it. `glow` lights up the throat. */
export function createEngine(scale: number, { bell, metal }: Materials, glow: THREE.Material) {
    const ring = (radius: number, thickness: number, y: number, sides: number, segments: number) =>
        lay(solid(new THREE.TorusGeometry(scale * radius, scale * thickness, sides, segments), metal, 0, y * scale))
    const throat = lay(new THREE.Mesh(new THREE.CircleGeometry(scale * 0.9, 40), glow))
    throat.position.y = -scale * 1.45
    return new THREE.Group().add(
        solid(turned(24, 56, (t) => [scale * (0.32 + 0.68 * Math.pow(t, 0.62)), -t * scale * 2.1]), bell),
        ring(1, 0.045, -2.1, 10, 56), ring(0.68, 0.04, -0.35, 8, 48), ring(0.86, 0.04, -0.95, 8, 48),
        solid(new THREE.SphereGeometry(scale * 0.4, 24, 16), metal, 0, scale * 0.15),
        solid(new THREE.CylinderGeometry(scale * 0.16, scale * 0.16, scale * 1.1, 12), metal, 0, scale * 0.6),
        throat,
    )
}
