import * as THREE from "three"
import { clamp, ease } from "@/lib/math"
import { ball, boulder, stones } from "./boulder"
import { patchShader, reshape, solid } from "./mesh"
import { crater, fbm2, seeded } from "./noise"

/** The curve of the ground matches a ball of this radius, so the whole Moon can sit right underneath. */
export const MOON_RADIUS = 750

type Random = () => number
type HeightAt = (x: number, z: number) => number
type Pit = { x: number; z: number; r: number }

/** A crater whose rim stays at least `away` from the ship, on any side of it. */
function pitAt(random: Random, away: number, r: number): Pit {
    const angle = random() * Math.PI * 2, far = away + r * 1.8
    return { x: Math.cos(angle) * far, z: Math.sin(angle) * far, r }
}

/** How far a crater's rim reaches, in times its radius. */
const REACH = 2

function digAll(pits: readonly Pit[], x: number, z: number, depth: number) {
    let height = 0
    for (const pit of pits) {
        const far = Math.hypot(x - pit.x, z - pit.z) / pit.r
        // Most are nowhere near, and this runs for every corner of the ground.
        if (far < REACH) height += crater(far, { depth, rim: 0.12, width: 0.24 }) * pit.r * (pit.r > 5 ? 0.7 : 1)
    }
    return height
}

/** The Moon's surface around the ship: level at the landing spot, then rolling, cratered and curving away. */
function createTerrain(random: Random): HeightAt {
    // Far away only the large ones: the ground is too coarse there for the rest, which would show as stripes.
    const large = Array.from({ length: 130 }, () => {
        const away = 6 + Math.pow(random(), 0.7) * 125
        return pitAt(random, away, Math.max(0.7 + Math.pow(random(), 4) * 17, away * 0.035))
    })
    const close = Array.from({ length: 90 }, () => pitAt(random, 2.7 + Math.pow(random(), 0.8) * 17, 0.28 + Math.pow(random(), 3) * 1.1))
    return (x, z) => {
        const far = Math.hypot(x, z)
        const hills = (fbm2(x * 0.035 + 40, z * 0.035 + 40, 3) - 0.5) * 9 * ease((far - 6) / 45)
        const bumps = (fbm2(x * 0.45, z * 0.45, 4) - 0.5) * 0.3 * ease((far - 1) / 7) * (1 - ease((far - 16) / 24))
        // Distant ridge, then the ground curves away: the Moon's horizon is close.
        const ridge = Math.pow(fbm2(x * 0.016 + 9, z * 0.016 + 3, 4), 2) * 34 * ease((far - 55) / 85) - (far * far) / (2 * MOON_RADIUS)
        return hills + bumps + ridge + digAll(large, x, z, 0.3) + (far < 24 ? digAll(close, x, z, 0.24) : 0)
    }
}

/**
 * Moon dust. The stony surface is laid over it at three sizes, turned against each other, so it is crisp up close, full of
 * small craters further out, and never seen to repeat. Around the ship the engine has swept it into rays.
 */
const DUST = {
    vertexShader: {
        common: "varying float vAway; varying vec2 vSpot; varying vec3 vUp;",
        project_vertex: "  vAway = length((modelMatrix * vec4(transformed, 1.)).xz); vSpot = position.xz; vUp = normal;",
    },
    fragmentShader: {
        common: "varying float vAway; varying vec2 vSpot; varying vec3 vUp; uniform float uShow; uniform sampler2D uRubble; uniform mat3 normalMatrix;",
        color_fragment: /* glsl */ `
            const mat2 TURN = mat2(.8, .6, -.6, .8);
            vec3 fine = texture2D(uRubble, vSpot * .55).xyz, middle = texture2D(uRubble, TURN * vSpot * .125).xyz, wide = texture2D(uRubble, TURN * TURN * vSpot * .021 + .4).xyz;
            vec3 rays = texture2D(uRubble, vec2(atan(vSpot.x, vSpot.y) * 1.27324, vAway * .05)).xyz;
            float swept = 1. - smoothstep(1.2, 5.5, vAway), near = 1. - smoothstep(6., 30., vAway);
            diffuseColor.rgb *= mix(1., fine.z * 1.35, .5 * near) * mix(1., middle.z * 1.35, .5) * mix(1., wide.z * 1.35, .6) * (1. + swept * (rays.z - .55) * .5);`,
        normal_fragment_maps: /* glsl */ `
            vec2 slope = (fine.xy * 2. - 1.) * .42 * near + (middle.xy * 2. - 1.) * TURN * .34 * (1. - swept * .4) + (wide.xy * 2. - 1.) * TURN * TURN * .3;
            normal = normalize(normalMatrix * (normalize(vUp) - vec3(slope.x, 0., slope.y)));`,
        opaque_fragment: "  gl_FragColor.a *= uShow * (1. - smoothstep(mix(30., 148., uShow), 165., vAway));",
    },
}

/** Moon soil that fades in over the Moon's own map on the way down, and thins out at its rim, so it never shows an edge. */
function createSoil(rubble: THREE.Texture, uShow: { value: number }) {
    const soil = new THREE.MeshStandardMaterial({ color: "#a8a5a1", roughness: 1, envMapIntensity: 0.06, fog: false, transparent: true })
    patchShader(soil, DUST, { uShow, uRubble: { value: rubble } })
    return soil
}

function createGround(detail: number, heightAt: HeightAt, soil: THREE.Material) {
    const geometry = new THREE.PlaneGeometry(2, 2, detail, detail).rotateX(-Math.PI / 2)
    // Rows bunch up near the ship, where the camera is.
    const spread = (t: number) => Math.sign(t) * (Math.abs(t) * 16 + Math.pow(Math.abs(t), 2.6) * 150)
    return solid(reshape(geometry, (point) => {
        const x = spread(point.x), z = spread(point.z)
        point.set(x, heightAt(x, z), z)
    }), soil)
}

/** Kept clear of stones: where the astronaut stands and walks, and the foot of the flag. */
const CLEAR = [{ x: -1.85, z: 2.9, r: 1.25 }, { x: -0.9, z: 1.9, r: 0.8 }, { x: 1.9, z: 2.3, r: 0.5 }]

/** Stones of one shape, sunk into the dust. `sizes` turns chance, 0..1, into a radius. */
function scatterStones(shape: THREE.BufferGeometry, stone: THREE.Material, count: number, random: Random, heightAt: HeightAt, sizes: (chance: number, far: number) => number) {
    const rocks = new THREE.InstancedMesh(shape, stone, count)
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler()
    for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2, far = 2.7 + Math.pow(random(), 1.7) * 46, x = Math.cos(angle) * far, z = Math.sin(angle) * far
        const size = CLEAR.some((spot) => Math.hypot(x - spot.x, z - spot.z) < spot.r) ? 0 : sizes(random(), far)
        turn.setFromEuler(euler.set(random() * 6.3, random() * 6.3, random() * 6.3))
        rocks.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, heightAt(x, z) + size * (random() * 0.5 - 0.15), z), turn, new THREE.Vector3(size, size, size)))
    }
    rocks.castShadow = rocks.receiveShadow = true
    rocks.frustumCulled = false
    return rocks
}

/** A few boulders, and pebbles everywhere between them. */
function createStones(small: boolean, random: Random, heightAt: HeightAt, materials: readonly THREE.Material[]) {
    const round = ball(small ? 5 : 8), rough = ball(1)
    return materials.flatMap((stone, i) => [
        scatterStones(boulder(round, 21 + i), stone, 26, random, heightAt, (chance, far) => clamp(0.09 + Math.pow(chance, 3) * 0.75, 0, 0.1 + far * 0.026)),
        scatterStones(boulder(rough, 31 + i), stone, small ? 110 : 220, random, heightAt, (chance, far) => (0.012 + Math.pow(chance, 4) * 0.06) * (1 + far * 0.04)),
    ])
}

/** A flat landing spot among craters. Its centre is level at y = 0. */
export function createLandingSite(small: boolean, rubble: THREE.Texture) {
    const random = seeded(31), heightAt = createTerrain(random)
    const uShow = { value: 1 }, soil = createSoil(rubble, uShow), materials = stones(rubble)
    const site = new THREE.Group()
    const put = (...parts: THREE.Mesh[]) => {
        for (const mesh of parts) {
            mesh.userData.solid = true
            // Under the engine's flame and the dust.
            mesh.renderOrder = -1
        }
        site.add(...parts)
    }
    for (const stone of materials) stone.transparent = true
    put(createGround(small ? 170 : 260, heightAt, soil))
    return {
        site, heightAt,
        /** Adds the stones. Apart from the ground, as each takes a while. */
        scatter: () => put(...createStones(small, random, heightAt, materials)),
        /** How far the ground has come into view, 0..1. */
        show(amount: number) {
            uShow.value = amount
            for (const stone of materials) stone.opacity = amount
        },
    }
}
