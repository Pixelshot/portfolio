import * as THREE from "three"
import { clamp, ease } from "@/lib/math"
import { fbm2, seeded } from "./noise"
import { groundTexture } from "./textures"

const box = new THREE.BoxGeometry(1, 1, 1)

/** Collects straight beams, then draws them all as one instanced mesh. */
function beams(material: THREE.Material, lines: readonly (readonly [THREE.Vector3, THREE.Vector3, number])[]) {
    const mesh = new THREE.InstancedMesh(box, material, lines.length)
    const up = new THREE.Vector3(0, 1, 0), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), dir = new THREE.Vector3()
    lines.forEach(([a, b, width], i) => {
        dir.subVectors(b, a)
        const length = dir.length()
        turn.setFromUnitVectors(up, dir.normalize())
        matrix.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), turn, new THREE.Vector3(width, length, width))
        mesh.setMatrixAt(i, matrix)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
}

/** The launch pad's surface, in stack height before lift-off. */
export const GROUND = -3.4

/** The launch complex: pad, mount over a flame trench, lattice tower, lightning masts and flat coast. */
export function createLaunchSite(glowMap: THREE.Texture) {
    const site = new THREE.Group()
    const steel = new THREE.MeshStandardMaterial({ color: "#59606c", roughness: 0.55, metalness: 0.6 })
    const concrete = new THREE.MeshStandardMaterial({ color: "#8d8b88", roughness: 0.95, map: groundTexture(16, 0.5, 256) })
    concrete.map!.repeat.set(3, 3)
    const land = new THREE.MeshStandardMaterial({ color: "#2a3226", roughness: 1, map: groundTexture(8, 1.3, 256) })
    land.map!.repeat.set(60, 60)
    const plane = (w: number, d: number, material: THREE.Material, y: number) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material)
        mesh.rotation.x = -Math.PI / 2
        mesh.position.y = y
        mesh.receiveShadow = true
        site.add(mesh)
        return mesh
    }
    plane(3000, 3000, land, GROUND - 0.12)
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.5, 0.5, 80), concrete)
    pad.position.y = GROUND - 0.25
    pad.receiveShadow = true
    site.add(pad)
    plane(5, 260, concrete, GROUND - 0.09).position.z = 140

    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    const lines: [THREE.Vector3, THREE.Vector3, number][] = []
    // Launch mount: four pylons outside the exhaust, each with an arm that clamps the booster's foot.
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.34, c = Math.cos(a), s = Math.sin(a)
        lines.push([v(c * 2.3, GROUND, s * 2.3), v(c * 1.7, 0.9, s * 1.7), 0.16])
        lines.push([v(c * 1.72, 0.75, s * 1.72), v(c * 0.52, 0.3, s * 0.52), 0.11], [v(c * 1.9, -0.4, s * 1.9), v(c * 0.95, 0.42, s * 0.95), 0.06])
    }
    // Service tower.
    const tx = 2.9, tz = -1.6, half = 0.72, levels = 14, step = 1.12
    const corner = (i: number, y: number) => v(tx + (i === 0 || i === 3 ? -half : half), y, tz + (i < 2 ? -half : half))
    for (let i = 0; i < 4; i++) lines.push([corner(i, GROUND), corner(i, GROUND + levels * step), 0.13])
    for (let l = 0; l < levels; l++) for (let i = 0; i < 4; i++) {
        const y = GROUND + l * step, next = (i + 1) % 4
        lines.push([corner(i, y + step), corner(next, y + step), 0.07])
        lines.push(l % 2 ? [corner(i, y), corner(next, y + step), 0.05] : [corner(next, y), corner(i, y + step), 0.05])
    }
    for (const y of [4.4, 9.1]) for (const side of [-0.16, 0.16]) {
        lines.push([v(tx - half, y, tz + half + side), v(0.62, y, 0.1 + side), 0.08], [v(tx - half, y + 0.4, tz + half + side), v(0.62, y + 0.1, 0.1 + side), 0.05])
    }
    lines.push([v(tx, GROUND + levels * step, tz), v(tx, GROUND + levels * step + 3.4, tz), 0.06])
    for (const [x, z] of [[-13, -15], [12, -13], [21, 4]]) {
        lines.push([v(x, GROUND, z), v(x, 12.5, z), 0.07], [v(x, 12.5, z), v(x, 15.5, z), 0.03])
    }
    site.add(beams(steel, lines))

    // The pad's floodlights.
    const lamp = new THREE.SpriteMaterial({ map: glowMap, color: "#ffdcae", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    const lamps = [1, 4, 7, 10, 13].map((l) => corner(l % 4, GROUND + l * step))
    for (let i = 0; i < 14; i++) lamps.push(v(Math.cos(i * 0.449) * 15.4, GROUND + 0.25, Math.sin(i * 0.449) * 15.4))
    for (const at of lamps) {
        const sprite = new THREE.Sprite(lamp)
        sprite.position.copy(at)
        sprite.scale.setScalar(1.1)
        site.add(sprite)
    }
    return site
}

/** The curve of the ground matches a ball of this radius, so the whole Moon can sit right underneath. */
export const MOON_RADIUS = 750

/** A flat landing spot among craters. Its centre is level at y = 0. */
export function createLandingSite(small: boolean) {
    const random = seeded(31)
    const craters = Array.from({ length: 130 }, () => {
        const angle = random() * Math.PI * 2, away = 7 + Math.pow(random(), 0.7) * 125, r = 0.7 + Math.pow(random(), 4) * 17
        return { x: Math.cos(angle) * (away + r * 1.3), z: Math.sin(angle) * (away + r * 1.3), r }
    })
    const heightAt = (x: number, z: number) => {
        const far = Math.hypot(x, z)
        let y = (fbm2(x * 0.035 + 40, z * 0.035 + 40, 5) - 0.5) * 9 * ease((far - 6) / 45) + (fbm2(x * 0.45, z * 0.45, 4) - 0.5) * 0.28 * ease((far - 1) / 7) * (1 - ease((far - 16) / 24))
        // Distant ridge, then the ground curves away: the Moon's horizon is close.
        y += Math.pow(fbm2(x * 0.016 + 9, z * 0.016 + 3, 5), 2) * 34 * ease((far - 55) / 85) - (far * far) / (2 * MOON_RADIUS)
        for (const c of craters) {
            const d = Math.hypot(x - c.x, z - c.z) / c.r
            if (d > 2) continue
            const bowl = d < 1 ? (d * d - 1) * 0.3 : 0
            const rim = Math.exp(-Math.pow((d - 1) / 0.24, 2)) * 0.13
            y += (bowl + rim) * c.r * (c.r > 5 ? 0.7 : 1)
        }
        return y
    }
    // Rows bunch up near the ship, where the camera is.
    const n = small ? 190 : 300
    const geometry = new THREE.PlaneGeometry(2, 2, n, n)
    geometry.rotateX(-Math.PI / 2)
    const position = geometry.getAttribute("position") as THREE.BufferAttribute
    const spread = (t: number) => Math.sign(t) * (Math.abs(t) * 16 + Math.pow(Math.abs(t), 2.6) * 150)
    for (let i = 0; i < position.count; i++) {
        const x = spread(position.getX(i)), z = spread(position.getZ(i))
        position.setXYZ(i, x, heightAt(x, z), z)
        geometry.getAttribute("uv").setXY(i, x / 7, z / 7)
    }
    geometry.computeVertexNormals()
    const grain = groundTexture(32, 0.75)
    const soil = new THREE.MeshStandardMaterial({ color: "#a09b95", roughness: 1, map: grain, bumpMap: grain, bumpScale: 2.6, envMapIntensity: 0.06, fog: false })
    // Fades in over the Moon's own map on the way down, and thins out at its rim, so it never shows an edge.
    const show = { value: 1 }
    soil.transparent = true
    soil.onBeforeCompile = (shader) => {
        shader.uniforms.uShow = show
        shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAway;").replace("#include <project_vertex>", `#include <project_vertex>
  vec4 spot = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vAway = length((modelMatrix * spot).xz);`)
        shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAway; uniform float uShow;")
            .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  gl_FragColor.a *= uShow * (1. - smoothstep(mix(30., 148., uShow), 165., vAway));")
    }
    const ground = new THREE.Mesh(geometry, soil)
    ground.receiveShadow = true
    ground.castShadow = true

    const count = 420
    const stone = new THREE.DodecahedronGeometry(1, 1)
    const corners = stone.getAttribute("position") as THREE.BufferAttribute
    for (let i = 0; i < corners.count; i++) {
        const x = corners.getX(i), y = corners.getY(i), z = corners.getZ(i), k = 0.72 + fbm2(x * 1.7 + 5, y * 1.7 + z * 2.3 + 5, 3) * 0.55
        corners.setXYZ(i, x * k, y * k * 0.72, z * k)
    }
    stone.computeVertexNormals()
    const rocks = new THREE.InstancedMesh(stone, soil, count)
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler()
    for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2, far = 2.6 + Math.pow(random(), 1.8) * 48
        const x = Math.cos(angle) * far, z = Math.sin(angle) * far, grown = clamp(0.03 + Math.pow(random(), 7) * 0.8, 0, 0.12 + far * 0.03)
        // Nothing where the astronaut stands, or just in front of their boots.
        const size = Math.hypot(x + 1.85, z - 2.9) < 1.25 ? 0 : grown
        turn.setFromEuler(euler.set(random() * 0.6, random() * 6.3, random() * 0.6))
        matrix.compose(new THREE.Vector3(x, heightAt(x, z) + size * 0.15, z), turn, new THREE.Vector3(size, size, size))
        rocks.setMatrixAt(i, matrix)
    }
    rocks.castShadow = rocks.receiveShadow = true
    rocks.frustumCulled = false
    for (const mesh of [ground, rocks]) {
        mesh.userData.solid = true
        // Under the engine's flame and the dust.
        mesh.renderOrder = -1
    }
    const site = new THREE.Group()
    site.add(ground, rocks)
    return { site, heightAt, show }
}
