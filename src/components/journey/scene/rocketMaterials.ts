import * as THREE from "three"
import { hullTextures, ribTexture } from "./textures"

export type Materials = ReturnType<typeof createMaterials>

/** Everything the rocket is made of. */
export function createMaterials() {
    const paint = (textures: ReturnType<typeof hullTextures>) => new THREE.MeshPhysicalMaterial({
        ...textures, bumpScale: 1.1, roughness: 1, metalness: 0.08, clearcoat: 0.55, clearcoatRoughness: 0.28, fog: false,
    })
    // Painted, not raised: raised ribs this fine shimmer from a distance.
    const ribs = ribTexture(72)
    return {
        booster: paint(hullTextures({ seed: 4, soot: 0.34, label: "CYBER ECONOMIST", bands: [{ from: 0.965, to: 1, color: "#14171f" }, { from: 0, to: 0.06, color: "#1a1c22" }] })),
        ship: paint(hullTextures({ seed: 9, soot: 0.1, stripe: "#e8935a", rollMark: { from: 0.36, to: 0.61 }, bands: [{ from: 0, to: 0.1, color: "#14171f" }, { from: 0.9, to: 0.93, color: "#e8935a" }] })),
        nose: paint(hullTextures({ seed: 12, soot: 0, size: 1024, bands: [{ from: 0.72, to: 1, color: "#14171f" }] })),
        dark: new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.55, metalness: 0.35, fog: false }),
        lining: new THREE.MeshStandardMaterial({ color: "#b9b6ae", roughness: 0.75, fog: false }),
        metal: new THREE.MeshStandardMaterial({ color: "#9a9ca3", roughness: 0.32, metalness: 1, fog: false }),
        bell: new THREE.MeshStandardMaterial({ color: "#c9bdb4", roughness: 0.34, metalness: 1, map: ribs, side: THREE.DoubleSide, fog: false }),
        glass: new THREE.MeshPhysicalMaterial({ color: "#0a1220", roughness: 0.06, metalness: 0.2, clearcoat: 1, fog: false }),
    }
}
