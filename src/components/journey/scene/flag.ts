import * as THREE from "three"
import { ease } from "@/lib/math"

export const FLAG_WIDTH = 1.5
const HEIGHT = FLAG_WIDTH / 2, POLE = 2.35, COLUMNS = 60, ROWS = 20

/** The Jalur Gemilang, drawn to its official 2:1 layout: 14 stripes, the canton, the crescent and the 14-point star. */
function jalurGemilang() {
    const el = document.createElement("canvas")
    el.width = 1400
    el.height = 700
    const ctx = el.getContext("2d")!
    ctx.scale(0.5, 0.5)
    for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 ? "#fff" : "#cc0001"
        ctx.fillRect(0, i * 100, 2800, 100)
    }
    ctx.fillStyle = "#010066"
    ctx.fillRect(0, 0, 1400, 800)
    ctx.fillStyle = "#fc0"
    ctx.fill(new Path2D("M576 100C409.9 100 275 234.4 275 400S409.9 700 576 700C636 700 692 682.4 738.9 652.2C711.6 661.7 682.2 666.8 651.7 666.8C504.3 666.8 384.8 547.6 384.8 400.8S504.3 134.8 651.7 134.8C684.2 134.8 715.4 140.6 744.3 151.3C696.2 118.9 638.3 100 576 100Z"))
    // Fourteen points about the star's centre, long and thin, one of them straight up.
    ctx.beginPath()
    for (let i = 0; i < 28; i++) {
        const angle = (i * Math.PI) / 14, r = i % 2 ? 250 : 115.6
        ctx.lineTo(875 + Math.cos(angle) * r, 400 + Math.sin(angle) * r)
    }
    ctx.closePath()
    ctx.fill()
    const texture = new THREE.CanvasTexture(el)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
}

/** A Malaysian flag on a pole, held out by a rod along its top as on the real Moon landings: there is no wind to fly it. */
export function createFlag() {
    const group = new THREE.Group()
    const metal = new THREE.MeshStandardMaterial({ color: "#c9ccd2", roughness: 0.35, metalness: 0.9, fog: false })
    const solid = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
        const mesh = new THREE.Mesh(geometry, material)
        mesh.castShadow = mesh.receiveShadow = true
        return mesh
    }
    const pole = solid(new THREE.CylinderGeometry(0.016, 0.02, POLE, 20).translate(0, POLE / 2, 0), metal)
    const foot = solid(new THREE.CylinderGeometry(0.035, 0.07, 0.1, 24).translate(0, 0.03, 0), metal)
    const tip = solid(new THREE.SphereGeometry(0.032, 24, 16), metal)
    const rod = solid(new THREE.CylinderGeometry(0.009, 0.009, FLAG_WIDTH, 12).rotateZ(Math.PI / 2).translate(FLAG_WIDTH / 2, 0, 0), metal)
    const map = jalurGemilang()
    const geometry = new THREE.PlaneGeometry(FLAG_WIDTH, HEIGHT, COLUMNS, ROWS)
    // A little light shines through thin cloth.
    const cloth = solid(geometry, new THREE.MeshStandardMaterial({ map, emissive: "#fff", emissiveMap: map, emissiveIntensity: 0.12, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.6, fog: false }))
    const head = new THREE.Group().add(tip, rod, cloth)
    group.add(pole, foot, head)

    const position = geometry.getAttribute("position") as THREE.BufferAttribute
    let shown = -1
    /** Gathered against the pole at 0, drawn out along the rod at 1. The folds left at the end are packing creases. */
    function drape(open: number) {
        if (open === shown) return
        shown = open
        const reach = 0.06 + 0.94 * open, slack = 0.018 + 0.05 * (1 - open)
        for (let row = 0; row <= ROWS; row++) for (let column = 0; column <= COLUMNS; column++) {
            const u = column / COLUMNS, v = row / ROWS
            // Held flat by the rod and the pole, looser toward the free lower corner.
            const loose = Math.sqrt(v) * (0.35 + 0.65 * u)
            const fold = Math.sin(u * 17 + v * 1.6) * 0.7 + Math.sin(u * 41 - v * 3) * 0.3
            position.setXYZ(row * (COLUMNS + 1) + column, 0.015 + u * FLAG_WIDTH * reach, -v * HEIGHT - loose * u * 0.03, fold * slack * (0.25 + loose * 1.5))
        }
        position.needsUpdate = true
        geometry.computeVertexNormals()
        rod.scale.x = reach
    }
    return {
        group,
        /** `raise` 0..1 runs the pole up out of the ground, `open` 0..1 draws the flag out along its rod, `size` fits it to the picture. */
        update(raise: number, open: number, size: number) {
            group.visible = raise > 0
            if (!group.visible) return
            pole.scale.y = Math.max(0.05, raise)
            head.scale.setScalar(size)
            head.position.y = POLE * Math.max(0.05, raise)
            cloth.visible = rod.visible = open > 0 || raise > 0.5
            cloth.position.y = -0.012
            drape(ease(open))
        },
    }
}
