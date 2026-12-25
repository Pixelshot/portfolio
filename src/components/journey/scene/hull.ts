import * as THREE from "three"
import { mix } from "@/lib/math"
import { lay, reshape, solid } from "./mesh"

/** The stack's measures, and the round pieces that both the booster and the ship are built from. */

export const RADIUS = 0.5
export const SHIP_BASE = 7.6
/** The ship's straight part. Its nose starts on top of it. */
export const SHIP_HEIGHT = 2.2

type Span = readonly [from: number, to: number]
const middle = ([from, to]: Span) => (from + to) / 2

export const tube = (top: number, bottom: number, height: number) => new THREE.CylinderGeometry(top, bottom, height, 96, 1, true)

/** The dark disc that closes the underside of a hull. */
export const underside = (radius: number, material: THREE.Material, y: number) => lay(solid(new THREE.CircleGeometry(radius, 64), material, 0, y))

/** Any patch of the ship's hull, between two angles and two heights. It keeps its place in the paintwork, so the joins do not show. */
export function patch(angle: Span, height: Span, material: THREE.Material) {
    const [from, to] = angle, [low, high] = height
    const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, high - low, Math.ceil((to - from) * 16), 1, true, from, to - from)
    const uv = geometry.getAttribute("uv")
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (from + uv.getX(i) * (to - from)) / (Math.PI * 2), mix(low, high, uv.getY(i)) / SHIP_HEIGHT)
    return solid(geometry, material, 0, middle(height))
}

/** A bar bent around the hull: between two angles, two heights and two distances from the middle. */
export function bent(angle: Span, height: Span, depth: Span, material: THREE.Material) {
    const width = angle[1] - angle[0]
    const straight = new THREE.BoxGeometry(width, height[1] - height[0], depth[1] - depth[0], Math.max(1, Math.ceil(width * 20)), 1, 1)
    const geometry = reshape(straight, (point) => {
        const turn = middle(angle) + point.x, r = middle(depth) + point.z
        point.set(Math.sin(turn) * r, point.y, Math.cos(turn) * r)
    })
    return solid(geometry, material, 0, middle(height))
}
