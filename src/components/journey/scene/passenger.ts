import * as THREE from "three"
import { band, cloth, createHelmet, mesh, mirrorOf } from "./suit"
import { groundTexture } from "./textures"

/** What lights the cabin and shows in the visor: lamps overhead, dim panels and a console of screens. */
function cabinView() {
    const el = document.createElement("canvas")
    el.width = 512
    el.height = 256
    const ctx = el.getContext("2d")!
    const wall = ctx.createLinearGradient(0, 0, 0, 256)
    for (const [at, color] of [[0, "#fff1da"], [0.16, "#e8d3b4"], [0.3, "#6d6457"], [0.55, "#3a3835"], [1, "#16171b"]] as const) wall.addColorStop(at, color)
    ctx.fillStyle = wall
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = "rgba(10,11,14,.55)"
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 70, 5, 186)
    ctx.fillRect(0, 124, 512, 4)
    // A console of screens in front, which is three quarters along the picture, and two lamps over it.
    for (const [x, y, w, h, color] of [
        [318, 150, 34, 20, "#6fc4f2"], [356, 153, 22, 17, "#ffb35c"], [382, 150, 40, 20, "#a8e4ff"], [426, 153, 20, 17, "#8dffb0"], [450, 150, 30, 20, "#6fc4f2"],
        [300, 66, 74, 9, "#ffffff"], [396, 66, 74, 9, "#ffffff"],
    ] as const) {
        ctx.fillStyle = color
        ctx.fillRect(x, y, w, h)
    }
    return mirrorOf(el)
}

/** Head and shoulders of the astronaut, for the ship's window: same suit as on the Moon, facing +z, helmet at y = 0. */
export function createPassenger() {
    const view = cabinView(), weave = groundTexture(48, 0.8, 256)
    const lit = { envMap: view, envMapIntensity: 1.5, fog: false }
    const suit = new THREE.MeshStandardMaterial({ ...lit, vertexColors: true, roughness: 0.92, bumpMap: weave, bumpScale: 0.7 })
    const painted = new THREE.MeshPhysicalMaterial({ ...lit, color: "#e4e2dc", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 })
    const gold = new THREE.MeshPhysicalMaterial({ ...lit, color: "#e0a04a", metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 })
    const metal = new THREE.MeshStandardMaterial({ ...lit, color: "#a5a7ad", roughness: 0.3, metalness: 1 })
    const helmet = createHelmet(painted, gold)
    const group = new THREE.Group().add(
        helmet, band(metal, 0.158, 0.152, 0.035, -0.165), band(painted, 0.172, 0.165, 0.02, -0.19),
        mesh(cloth([[-0.15, 0.13, 0.12], [-0.21, 0.22, 0.16], [-0.3, 0.33, 0.19], [-0.45, 0.36, 0.2], [-0.62, 0.34, 0.19]], 0.026, 4, 0.05), suit),
    )
    return {
        group,
        /** Mostly watches the visitor, with a slow look around and a nod now and then. */
        update(time: number) {
            helmet.rotation.y = -0.22 + Math.sin(time * 0.37) * 0.3 + Math.sin(time * 0.83) * 0.08
            helmet.rotation.x = 0.02 + Math.sin(time * 0.53) * 0.07
            group.rotation.y = -0.12 + Math.sin(time * 0.37 - 0.4) * 0.08
        },
    }
}
