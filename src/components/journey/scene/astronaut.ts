import * as THREE from "three"
import { clamp, mix, ramp } from "@/lib/math"
import { fbm2 } from "./noise"
import { groundTexture } from "./textures"

const ACCENT = "#c9683a"
const HELMET_Y = 1.79

/** What the visor mirrors: black sky, sunlit ground, the sun, the Earth and the ship close by. */
function visorView(sun: THREE.Vector3) {
    const el = document.createElement("canvas")
    el.width = 1024
    el.height = 512
    const ctx = el.getContext("2d")!
    const sky = ctx.createLinearGradient(0, 0, 0, 512)
    for (const [at, color] of [[0, "#020308"], [0.49, "#05070d"], [0.505, "#b9b2a8"], [0.6, "#8b857d"], [0.8, "#5d5954"], [1, "#2b2927"]] as const) sky.addColorStop(at, color)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 1024, 512)
    // Ridges on the skyline and a scatter of boulders with long shadows.
    ctx.fillStyle = "#a39c92"
    ctx.beginPath()
    ctx.moveTo(0, 262)
    for (let x = 0; x <= 1024; x += 8) ctx.lineTo(x, 256 - Math.pow(fbm2(x / 128, 3, 4, 8), 2) * 46)
    ctx.lineTo(1024, 262)
    ctx.fill()
    for (let i = 0; i < 26; i++) {
        const x = (i * 397) % 1024, y = 262 + ((i * 211) % 60), r = 1 + ((y - 256) / 60) * ((i * 53) % 4)
        ctx.fillStyle = "#2e2c2a"
        ctx.fillRect(x, y, r * 4, r * 0.8)
        ctx.fillStyle = "#c4bdb2"
        ctx.beginPath()
        ctx.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2)
        ctx.fill()
    }
    // A direction in the world, to a point on the wrapped picture.
    const spot = (x: number, y: number, z: number): [number, number] => [(Math.atan2(z, x) / (Math.PI * 2) + 0.5) * 1024, (0.5 - Math.asin(y) / Math.PI) * 512]
    const disc = ([x, y]: [number, number], r: number, stops: [number, string][]) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        for (const [at, color] of stops) g.addColorStop(at, color)
        ctx.fillStyle = g
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    disc(spot(sun.x, sun.y, sun.z), 70, [[0, "#fff"], [0.16, "#fff"], [0.2, "rgba(255,240,215,.5)"], [1, "rgba(255,240,215,0)"]])
    disc(spot(0.42, 0.45, 0.79), 11, [[0, "#dfeaff"], [0.6, "#4f86cf"], [0.95, "#1c3f86"], [1, "rgba(28,63,134,0)"]])
    const texture = new THREE.CanvasTexture(el)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.EquirectangularReflectionMapping
    return texture
}

type Ring = readonly [y: number, width: number, depth: number]

/** Pressurised cloth around a line of rings (top to bottom), creased across and gathered at both ends. */
function cloth(rings: readonly Ring[], crease: number, seed: number, dust = 0) {
    const around = 72, down = 110, top = rings[0][0], bottom = rings[rings.length - 1][0]
    const spline = new THREE.CatmullRomCurve3(rings.map(([y, w, d]) => new THREE.Vector3(y, w, d)))
    const positions: number[] = [], colors: number[] = [], index: number[] = []
    const point = new THREE.Vector3(), white = new THREE.Color("#e6e3dc"), soil = new THREE.Color("#8d867c"), color = new THREE.Color()
    for (let j = 0; j <= down; j++) {
        const t = j / down
        spline.getPoint(t, point)
        const { x: y, y: w, z: d } = point
        for (let i = 0; i <= around; i++) {
            const angle = (i / around) * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle)
            // Long folds that wander around the limb, plus finer crumpling between them.
            const warp = fbm2(c * 1.1 + seed, s * 1.1 + y * 2 + seed, 3)
            const ridge = 1 - Math.abs(2 * fbm2(y * 15 + warp * 5 + seed * 3, c * 0.8 + s * 0.6 + seed, 2) - 1)
            const fine = fbm2(c * 5 + seed + y * 9, s * 5 + y * 13 + seed, 3) - 0.5
            const ends = 0.45 + Math.pow(Math.abs(2 * t - 1), 2) * 0.85
            const push = ((Math.pow(ridge, 3) - 0.45) * ends + fine * 0.55) * crease
            positions.push(c * (w + push), y, s * (d + push))
            const dirty = clamp(dust * ramp(t, 0.1, 1) * (0.55 + fine * 1.5) + (1 - ridge) * 0.12)
            color.copy(white).lerp(soil, dirty)
            colors.push(color.r, color.g, color.b)
            if (i < around && j < down) {
                const a = j * (around + 1) + i, b = a + around + 1
                index.push(a, a + 1, b, b, a + 1, b + 1)
            }
        }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(positions.flatMap((_, i) => (i % 3 ? [] : [((i / 3) % (around + 1)) / around * 2, (positions[i + 1] - bottom) / (top - bottom) * 2])), 2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    return geometry
}

/** An astronaut in a full surface suit with the gold visor down: about 2 units tall, facing +z, boots at y = 0. */
export function createAstronaut(sun: THREE.Vector3) {
    const weave = groundTexture(48, 0.8)
    const standard = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, fog: false })
    const suit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: weave, bumpScale: 0.7, envMapIntensity: 0.7, fog: false })
    const plain = standard("#d2cfc7", 0.92)
    const painted = new THREE.MeshPhysicalMaterial({ color: "#e4e2dc", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, fog: false })
    const strap = standard("#bdb9b0", 0.9), stripe = standard(ACCENT, 0.9), glove = standard("#8f9196", 0.85), grip = standard("#4b525e", 0.75)
    const boot = standard("#77726a", 0.95), sole = standard("#4d4a46", 0.95), dark = standard("#1c1e23", 0.5, 0.3), metal = standard("#a5a7ad", 0.3, 1)
    for (const material of [plain, strap, glove, boot]) Object.assign(material, { bumpMap: weave, bumpScale: 1 })
    const gold = new THREE.MeshPhysicalMaterial({ color: "#e0a04a", metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMap: visorView(sun), envMapIntensity: 1.25, fog: false })

    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
        const made = new THREE.Mesh(geometry, material)
        made.position.set(x, y, z)
        made.castShadow = made.receiveShadow = true
        return made
    }
    const ball = (material: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) => {
        const made = mesh(new THREE.SphereGeometry(1, 40, 28), material, x, y, z)
        made.scale.set(w, h, d)
        return made
    }
    const band = (material: THREE.Material, w: number, d: number, height: number, y: number) => {
        const made = mesh(new THREE.CylinderGeometry(1, 1, height, 56), material, 0, y)
        made.scale.set(w, 1, d)
        return made
    }
    /** A box with softened edges. */
    const box = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.02) => {
        const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r
        s.absarc(a, b, r * 0.6, 0, Math.PI / 2, false)
        s.absarc(-a, b, r * 0.6, Math.PI / 2, Math.PI, false)
        s.absarc(-a, -b, r * 0.6, Math.PI, Math.PI * 1.5, false)
        s.absarc(a, -b, r * 0.6, Math.PI * 1.5, Math.PI * 2, false)
        const lip = r * 0.4
        const geometry = new THREE.ExtrudeGeometry(s, { depth: d - lip * 2, bevelSize: lip, bevelThickness: lip, bevelSegments: 4, curveSegments: 8 })
        return mesh(geometry.translate(0, 0, lip - d / 2), material, x, y, z)
    }
    const hose = (points: [number, number, number][], radius: number, material: THREE.Material) =>
        mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, radius, 14), material)

    const group = new THREE.Group(), body = new THREE.Group()
    group.scale.setScalar(0.92)
    group.add(body)

    // Torso and hips, the harness, the life-support backpack and the control unit on the chest.
    body.add(
        mesh(cloth([[1.64, 0.13, 0.12], [1.58, 0.2, 0.15], [1.48, 0.262, 0.178], [1.34, 0.262, 0.19], [1.2, 0.238, 0.178], [1.08, 0.228, 0.172], [0.98, 0.235, 0.178], [0.9, 0.2, 0.16], [0.86, 0.1, 0.1]], 0.026, 4, 0.12), suit),
        band(strap, 0.243, 0.186, 0.035, 1.115),
        box(painted, 0.5, 0.72, 0.2, 0, 1.38, -0.3, 0.05), box(painted, 0.44, 0.15, 0.17, 0, 1.79, -0.3, 0.04), box(strap, 0.3, 0.26, 0.03, 0, 1.36, -0.41, 0.03),
        box(painted, 0.215, 0.15, 0.09, 0, 1.33, 0.225, 0.02), box(dark, 0.09, 0.04, 0.02, -0.045, 1.365, 0.272, 0.006), box(strap, 0.17, 0.09, 0.05, 0, 1.2, 0.2, 0.014),
        mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.34, 8), metal, 0.19, 1.98, -0.32),
    )
    for (const [i, color] of ["#b8402c", "#c7a23f", "#d9d7d1"].entries()) {
        const knob = mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.026, 20), standard(color, 0.5), -0.065 + i * 0.05, 1.295, 0.278)
        knob.rotation.x = Math.PI / 2
        body.add(knob)
    }
    for (const side of [-1, 1]) {
        body.add(
            hose([[0.09 * side, 1.31, 0.25], [0.2 * side, 1.22, 0.25], [0.285 * side, 1.22, 0.06], [0.23 * side, 1.27, -0.22]], 0.0165, side < 0 ? grip : strap),
            // Shoulder straps run from the backpack over to the chest unit.
            hose([[0.15 * side, 1.6, -0.22], [0.155 * side, 1.635, -0.04], [0.15 * side, 1.56, 0.13], [0.1 * side, 1.4, 0.205]], 0.019, strap),
        )
    }

    // Helmet: a hard shell, the gold sun visor, and a lamp on each side.
    const helmet = new THREE.Group(), R = 0.2, open = 1.22
    helmet.position.set(0, HELMET_Y, 0.015)
    const bubble = new THREE.Group()
    bubble.scale.set(1, 1.1, 1.08)
    const back = new THREE.SphereGeometry(R * 1.05, 72, 48, 0, Math.PI * 2, 0, Math.PI - open).rotateX(-Math.PI / 2)
    const visor = mesh(new THREE.SphereGeometry(R, 96, 64), gold)
    visor.receiveShadow = false
    const rim = mesh(new THREE.TorusGeometry(R * 1.05 * Math.sin(open), 0.009, 14, 80), painted, 0, 0, R * 1.05 * Math.cos(open))
    bubble.add(mesh(back, painted), visor, rim)
    helmet.add(bubble)
    for (const side of [-1, 1]) {
        const lens = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 24), new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff3d8", emissiveIntensity: 2.2, fog: false }), side * 0.222, 0.1, 0.088)
        lens.rotation.x = Math.PI / 2
        helmet.add(box(painted, 0.055, 0.075, 0.13, side * 0.222, 0.09, 0.02, 0.012), lens)
    }
    body.add(helmet, band(metal, 0.158, 0.152, 0.035, 1.625), band(painted, 0.172, 0.165, 0.02, 1.6))

    const arm = (side: -1 | 1) => {
        const shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = new THREE.Group()
        shoulder.position.set(side * 0.262, 1.495, 0)
        elbow.position.y = -0.3
        wrist.position.y = -0.265
        shoulder.add(ball(plain, 0.104, 0.104, 0.104), mesh(cloth([[0.05, 0.075, 0.075], [0, 0.1, 0.103], [-0.1, 0.098, 0.1], [-0.2, 0.088, 0.09], [-0.32, 0.08, 0.083]], 0.02, 11 + side), suit), band(stripe, 0.101, 0.103, 0.028, -0.13), elbow)
        elbow.add(mesh(cloth([[0.05, 0.06, 0.063], [0.01, 0.084, 0.087], [-0.08, 0.083, 0.085], [-0.17, 0.073, 0.074], [-0.25, 0.062, 0.062]], 0.018, 17 + side, 0.2), suit), wrist)
        // Glove: locking ring, gauntlet, a cupped palm and jointed fingers, relaxed rather than straight.
        wrist.add(band(metal, 0.063, 0.063, 0.024, 0.01), band(glove, 0.058, 0.052, 0.05, -0.028), ball(glove, 0.052, 0.066, 0.03, 0, -0.085, 0))
        const curl = side < 0 ? 0.12 : 0.55
        for (const [turn, x, y, length] of [[-0.17, -0.036, -0.13, 0.036], [-0.05, -0.012, -0.143, 0.042], [0.06, 0.013, -0.141, 0.04], [0.19, 0.037, -0.127, 0.031], [side * -0.85, side * 0.043, -0.068, 0.034]]) {
            const finger = new THREE.Group(), tip = new THREE.Group()
            finger.position.set(x, y, 0)
            finger.rotation.set(-curl, 0, side > 0 && Math.abs(turn) > 0.5 ? -turn : Math.abs(turn) > 0.5 ? turn : turn)
            tip.position.y = -length - 0.006
            tip.rotation.x = -curl * 1.3
            tip.add(mesh(new THREE.CapsuleGeometry(0.0128, length * 0.75, 8, 16).translate(0, -length * 0.4, 0), grip))
            finger.add(mesh(new THREE.CapsuleGeometry(0.0145, length, 8, 16).translate(0, -length / 2, 0), glove), tip)
            wrist.add(finger)
        }
        body.add(shoulder)
        return { shoulder, elbow, wrist }
    }
    const waving = arm(-1), resting = arm(1)

    const legs = ([-1, 1] as const).map((side) => {
        const hip = new THREE.Group(), knee = new THREE.Group()
        hip.position.set(side * 0.115, 0.95, 0)
        knee.position.y = -0.43
        const upper = mesh(cloth([[0.06, 0.09, 0.1], [0, 0.122, 0.135], [-0.14, 0.12, 0.132], [-0.3, 0.104, 0.114], [-0.46, 0.094, 0.1]], 0.023, 23 + side, 0.25), suit)
        const lower = mesh(cloth([[0.05, 0.075, 0.08], [0, 0.1, 0.106], [-0.12, 0.1, 0.106], [-0.26, 0.09, 0.096], [-0.37, 0.088, 0.094]], 0.022, 31 + side, 0.95), suit)
        const tread = box(sole, 0.175, 0.33, 0.045, 0, -0.497, 0.045, 0.07)
        tread.rotation.x = Math.PI / 2
        knee.add(lower, band(boot, 0.093, 0.1, 0.13, -0.385), ball(boot, 0.09, 0.075, 0.155, 0, -0.44, 0.05), band(strap, 0.097, 0.104, 0.022, -0.35), tread)
        hip.add(upper, band(stripe, 0.123, 0.134, 0.028, -0.17), box(strap, 0.11, 0.15, 0.035, side * 0.02, -0.27, 0.115, 0.016), knee)
        body.add(hip)
        return { hip, knee }
    })

    return {
        group,
        /** `walk` 0..1 takes three slow bounds out from the ship; `wave` 0..1 raises the arm. */
        update(time: number, walk: number, wave: number) {
            // Each bound is a low-gravity arc. The first starts high, as a jump down from the ship.
            const bounds = [[0, 0.42, 0.9], [0.42, 0.74, 0.6], [0.74, 1, 0.34]]
            const now = bounds.findIndex(([, to]) => walk < to)
            let lift = 0, air = 0
            if (now >= 0) {
                const [from, to, height] = bounds[now], t = (walk - from) / (to - from)
                air = Math.sin(t * Math.PI)
                lift = 4 * t * (1 - t) * height + (now === 0 ? 1.1 * (1 - t * t) : 0)
            }
            const swing = now === 1 ? -1 : 1
            // A heavy backpack: the wearer leans forward a little to stay balanced.
            body.position.y = lift
            body.rotation.set(0.05 + air * 0.14 + Math.sin(time * 1.3) * 0.005, 0, Math.sin(time * 0.9) * 0.008 * wave)
            legs.forEach(({ hip, knee }, i) => {
                const lead = i === 0 ? swing : -swing
                hip.rotation.set(-0.1 - air * (0.3 + lead * 0.4), (i === 0 ? -1 : 1) * 0.16, (i === 0 ? -1 : 1) * 0.075)
                knee.rotation.x = 0.07 + air * (0.6 - lead * 0.25)
            })
            // A suit is stiff: the wave is slow, mostly from the elbow.
            const beat = Math.sin(time * 3.4)
            waving.shoulder.rotation.set(mix(-0.12 - air * 0.4, -0.12, wave), 0, mix(-0.3 - air * 0.45, -1.95 + beat * 0.03, wave))
            waving.elbow.rotation.set(mix(-0.4, -0.05, wave), 0, mix(-0.1, -0.92 + beat * 0.26, wave))
            waving.wrist.rotation.z = beat * 0.1 * wave
            resting.shoulder.rotation.set(-0.08 + air * 0.3, 0, 0.27 + air * 0.45)
            resting.elbow.rotation.set(-0.42, 0, -0.1)
            helmet.rotation.y = Math.sin(time * 0.6) * 0.04
        },
    }
}
