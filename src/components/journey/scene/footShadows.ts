import * as THREE from "three"
import { ramp } from "@/lib/math"
import type { Foot } from "./legs"

/** The boot is this far off the ground when its shadow is gone. */
const GONE = 0.4

/** A soft dark spot, longer than it is wide. */
function createSpot() {
    const shape = new THREE.RingGeometry(0, 1, 32, 2), corners = shape.attributes.position
    // Dark as far as the boot covers it, halfway, and gone at the rim.
    const colors = Array.from({ length: corners.count }, (_, i) => [0, 0, 0, Math.hypot(corners.getX(i), corners.getY(i)) > 0.6 ? 0 : 1]).flat()
    shape.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4))
    shape.scale(0.22, 0.34, 1).translate(0, -0.045, 0).rotateX(-Math.PI / 2)
    const spot = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }))
    spot.renderOrder = 1
    return spot
}

/** Where a boot comes near the ground, less light gets under it. Without this the Sun, low at the side, makes boots seem to float. */
export function createFootShadows() {
    const spots = [createSpot(), createSpot()]
    return {
        group: new THREE.Group().add(...spots),
        update(feet: readonly Foot[], size: number, heightAt: (x: number, z: number) => number) {
            spots.forEach((spot, i) => {
                const { x, y, z, heading } = feet[i], ground = heightAt(x, z)
                spot.position.set(x, ground + 0.015, z)
                spot.rotation.y = heading
                // The higher the boot, the wider and fainter.
                const high = ramp(y - ground, 0, GONE)
                spot.scale.setScalar(size * (1 + high))
                spot.material.opacity = 0.8 * (1 - high) ** 2
            })
        },
    }
}
