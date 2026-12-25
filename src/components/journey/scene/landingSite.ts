import * as THREE from "three"
import { clamp, ease } from "@/lib/math"
import { patchShader, reshape, solid } from "./mesh"
import { crater, fbm2, seeded } from "./noise"
import { groundTexture } from "./textures"

/** The curve of the ground matches a ball of this radius, so the whole Moon can sit right underneath. */
export const MOON_RADIUS = 750

type HeightAt = (x: number, z: number) => number

/** The Moon's surface around the ship: level at the landing spot, then rolling, cratered and curving away. */
function createTerrain(random: () => number): HeightAt {
    const craters = Array.from({ length: 130 }, () => {
        const angle = random() * Math.PI * 2, away = 7 + Math.pow(random(), 0.7) * 125, r = 0.7 + Math.pow(random(), 4) * 17
        return { x: Math.cos(angle) * (away + r * 1.3), z: Math.sin(angle) * (away + r * 1.3), r }
    })
    return (x, z) => {
        const far = Math.hypot(x, z)
        const hills = (fbm2(x * 0.035 + 40, z * 0.035 + 40, 5) - 0.5) * 9 * ease((far - 6) / 45)
        const bumps = (fbm2(x * 0.45, z * 0.45, 4) - 0.5) * 0.28 * ease((far - 1) / 7) * (1 - ease((far - 16) / 24))
        // Distant ridge, then the ground curves away: the Moon's horizon is close.
        const ridge = Math.pow(fbm2(x * 0.016 + 9, z * 0.016 + 3, 5), 2) * 34 * ease((far - 55) / 85) - (far * far) / (2 * MOON_RADIUS)
        const dug = craters.reduce((sum, c) => sum + crater(Math.hypot(x - c.x, z - c.z) / c.r, { depth: 0.3, rim: 0.13, width: 0.24 }) * c.r * (c.r > 5 ? 0.7 : 1), 0)
        return hills + bumps + ridge + dug
    }
}

/** Moon soil that fades in over the Moon's own map on the way down, and thins out at its rim, so it never shows an edge. */
function createSoil(show: { value: number }) {
    const grain = groundTexture(32, 0.75)
    const soil = new THREE.MeshStandardMaterial({ color: "#a09b95", roughness: 1, map: grain, bumpMap: grain, bumpScale: 2.6, envMapIntensity: 0.06, fog: false, transparent: true })
    patchShader(soil, {
        vertexShader: {
            common: "varying float vAway;",
            project_vertex: `  vec4 spot = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vAway = length((modelMatrix * spot).xz);`,
        },
        fragmentShader: {
            common: "varying float vAway; uniform float uShow;",
            opaque_fragment: "  gl_FragColor.a *= uShow * (1. - smoothstep(mix(30., 148., uShow), 165., vAway));",
        },
    }, { uShow: show })
    return soil
}

function createGround(detail: number, heightAt: HeightAt, soil: THREE.Material) {
    const geometry = new THREE.PlaneGeometry(2, 2, detail, detail).rotateX(-Math.PI / 2), uv = geometry.getAttribute("uv")
    // Rows bunch up near the ship, where the camera is.
    const spread = (t: number) => Math.sign(t) * (Math.abs(t) * 16 + Math.pow(Math.abs(t), 2.6) * 150)
    return solid(reshape(geometry, (point, i) => {
        const x = spread(point.x), z = spread(point.z)
        point.set(x, heightAt(x, z), z)
        uv.setXY(i, x / 7, z / 7)
    }), soil)
}

function createRocks(count: number, random: () => number, heightAt: HeightAt, soil: THREE.Material) {
    const stone = reshape(new THREE.DodecahedronGeometry(1, 1), (p) => {
        const k = 0.72 + fbm2(p.x * 1.7 + 5, p.y * 1.7 + p.z * 2.3 + 5, 3) * 0.55
        p.set(p.x * k, p.y * k * 0.72, p.z * k)
    })
    const rocks = new THREE.InstancedMesh(stone, soil, count)
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler()
    for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2, far = 2.6 + Math.pow(random(), 1.8) * 48
        const x = Math.cos(angle) * far, z = Math.sin(angle) * far, grown = clamp(0.03 + Math.pow(random(), 7) * 0.8, 0, 0.12 + far * 0.03)
        // Nothing where the astronaut stands, or just in front of their boots.
        const size = Math.hypot(x + 1.85, z - 2.9) < 1.25 ? 0 : grown
        turn.setFromEuler(euler.set(random() * 0.6, random() * 6.3, random() * 0.6))
        rocks.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, heightAt(x, z) + size * 0.15, z), turn, new THREE.Vector3(size, size, size)))
    }
    rocks.castShadow = rocks.receiveShadow = true
    rocks.frustumCulled = false
    return rocks
}

/** A flat landing spot among craters. Its centre is level at y = 0. */
export function createLandingSite(small: boolean) {
    const random = seeded(31), heightAt = createTerrain(random)
    /** How far the ground has come into view, 0..1. */
    const show = { value: 1 }, soil = createSoil(show)
    const parts = [createGround(small ? 190 : 300, heightAt, soil), createRocks(420, random, heightAt, soil)]
    for (const mesh of parts) {
        mesh.userData.solid = true
        // Under the engine's flame and the dust.
        mesh.renderOrder = -1
    }
    return { site: new THREE.Group().add(...parts), heightAt, show }
}
