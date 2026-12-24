import * as THREE from "three"
import { clamp, ramp } from "@/lib/math"
import { fbm2 } from "./noise"
import { groundTexture } from "./textures"

const SKIN = "#d9a27c", HAIR = "#17120f", ACCENT = "#e8935a"
const HEAD = 0.27, HEAD_Y = 1.8

/** The face, painted around the head: brows, eyes, an easy smile and a short beard. */
function faceTexture() {
    const el = document.createElement("canvas")
    el.width = 2048
    el.height = 1024
    const ctx = el.getContext("2d")!
    // Degrees right of and above the nose, to pixels. The front of a sphere's map is a quarter of the way in.
    const px = (deg: number) => 512 + deg * (2048 / 360), py = (deg: number) => 512 - deg * (1024 / 180)
    ctx.fillStyle = SKIN
    ctx.fillRect(0, 0, 2048, 1024)
    const blur = (amount: number, color: string, draw: () => void) => {
        ctx.save()
        // Drawn off the canvas so only its soft shadow lands on it: Safari has no canvas blur filter.
        ctx.shadowColor = color
        ctx.shadowBlur = amount * 2
        ctx.shadowOffsetX = el.width * 2
        ctx.translate(-el.width * 2, 0)
        ctx.fillStyle = ctx.strokeStyle = "#000"
        ctx.lineCap = "round"
        ctx.beginPath()
        draw()
        ctx.restore()
    }
    const oval = (x: number, y: number, w: number, h: number) => ctx.ellipse(px(x), py(y), w * 5.69, h * 5.69, 0, 0, Math.PI * 2)
    for (const side of [-1, 1]) blur(20, "rgba(205,110,85,.32)", () => { oval(side * 33, -14, 13, 9); ctx.fill() })
    // Stubble along the jaw, denser on the chin and lip.
    blur(16, "rgba(38,27,22,.5)", () => {
        ctx.moveTo(px(-78), py(4))
        ctx.quadraticCurveTo(px(-60), py(-26), px(-34), py(-28))
        ctx.quadraticCurveTo(px(0), py(-24), px(34), py(-28))
        ctx.quadraticCurveTo(px(60), py(-26), px(78), py(4))
        ctx.lineTo(px(86), py(-80))
        ctx.lineTo(px(-86), py(-80))
        ctx.fill()
    })
    blur(9, "rgba(28,20,16,.6)", () => { oval(0, -55, 17, 10); ctx.fill() })
    blur(6, "rgba(28,20,16,.55)", () => {
        ctx.lineWidth = 24
        ctx.moveTo(px(-24), py(-24))
        ctx.quadraticCurveTo(px(-9), py(-15), px(0), py(-17.5))
        ctx.quadraticCurveTo(px(9), py(-15), px(24), py(-24))
        ctx.stroke()
    })
    // An open smile: the mouth, then teeth along the top of it.
    const smile = (wide: number, top: number, corner: number, low: number) => {
        ctx.moveTo(px(-wide), py(corner))
        ctx.quadraticCurveTo(px(0), py(top), px(wide), py(corner))
        ctx.quadraticCurveTo(px(0), py(low), px(-wide), py(corner))
        ctx.fill()
    }
    blur(2, "#b8695b", () => smile(24, -31, -21.5, -57))
    blur(1, "#5b2320", () => smile(21.5, -31, -22.5, -52))
    blur(1, "#fbf6ef", () => smile(20.5, -30.5, -22.8, -43))
    for (const side of [-1, 1]) {
        blur(1, "#fbf7f2", () => { oval(side * 20, 5, 8.6, 6.6); ctx.fill() })
        blur(1, "#2b1a12", () => { oval(side * 19.4, 5, 5.2, 5.9); ctx.fill() })
        blur(0.5, "#ffffff", () => { oval(side * 19.4 - 1.7, 7.4, 1.5, 1.5); ctx.fill() })
        blur(1, "#1d1512", () => {
            ctx.lineWidth = 9
            ctx.moveTo(px(side * 11), py(8))
            ctx.quadraticCurveTo(px(side * 20), py(15), px(side * 30), py(7.5))
            ctx.stroke()
        })
        blur(2.5, HAIR, () => {
            ctx.lineWidth = 23
            ctx.moveTo(px(side * 10), py(18.5))
            ctx.quadraticCurveTo(px(side * 21), py(25), px(side * 33), py(18))
            ctx.stroke()
        })
    }
    const texture = new THREE.CanvasTexture(el)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    return texture
}

/** Short hair, brushed up and to one side. Below the hairline the shell sinks inside the head. */
function hairGeometry() {
    const geometry = new THREE.SphereGeometry(1, 96, 64)
    const position = geometry.getAttribute("position") as THREE.BufferAttribute
    const p = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i)
        const round = Math.atan2(Math.abs(p.x), p.z) // 0 at the nose, pi at the back
        const line = THREE.MathUtils.lerp(0.62, -0.42, ramp(round, 0.75, 1.75))
        const cover = ramp(p.y, line - 0.05, line + 0.07)
        const strands = fbm2(p.x * 16 + p.y * 5 + 20, p.z * 5 + 20, 3) - 0.5
        const quiff = Math.exp(-Math.pow((p.z - 0.55) / 0.42, 2)) * clamp(p.y) * (0.2 + p.x * 0.08)
        p.multiplyScalar(0.9 + cover * (0.15 + clamp(p.y) * 0.07 + quiff + strands * 0.09))
        position.setXYZ(i, p.x, p.y, p.z)
    }
    geometry.computeVertexNormals()
    return geometry
}

/**
 * The site's owner as a storybook astronaut: a modelled character, about 2 units tall, facing +z
 * with the boots at y = 0.
 */
export function createAstronaut() {
    const weave = groundTexture(24, 0.7)
    const cloth = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, bumpMap: weave, bumpScale: 1.1, fog: false })
    const suit = cloth("#e9e7e2"), joint = cloth("#7d818b"), accent = cloth(ACCENT), rubber = cloth("#33363e")
    const shell = new THREE.MeshPhysicalMaterial({ color: "#f1f0ec", roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, fog: false })
    const lining = new THREE.MeshStandardMaterial({ color: "#a3a8b2", roughness: 0.9, side: THREE.BackSide, fog: false })
    const metal = new THREE.MeshStandardMaterial({ color: "#a9abb2", roughness: 0.3, metalness: 1, fog: false })
    const glass = new THREE.MeshPhysicalMaterial({ color: "#cfe2ff", roughness: 0.04, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.6, fog: false })
    const face = faceTexture()
    // A little light of its own, as if from lamps inside the helmet.
    const skin = new THREE.MeshStandardMaterial({ map: face, roughness: 0.62, emissive: "#ffffff", emissiveMap: face, emissiveIntensity: 0.2, fog: false })
    const flesh = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.62, emissive: SKIN, emissiveIntensity: 0.2, fog: false })
    const hair = new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.55, fog: false })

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
    const ring = (material: THREE.Material, radius: number, thick: number, y: number) => {
        const made = mesh(new THREE.TorusGeometry(radius, thick, 14, 48), material, 0, y)
        made.rotation.x = Math.PI / 2
        return made
    }
    /** A sleeve hanging from its joint, with soft folds where it bends. */
    const sleeve = (top: number, bottom: number, length: number, folds: number) => {
        const profile = Array.from({ length: 41 }, (_, i) => {
            const t = i / 40, round = Math.sqrt(clamp(Math.min(t, 1 - t) * 9 + 0.12))
            const fold = Math.sin(t * Math.PI * folds * 2) * 0.007
            return new THREE.Vector2((top + (bottom - top) * t + Math.sin(t * Math.PI) * 0.012 + fold) * round, -t * length)
        }).reverse()
        return mesh(new THREE.LatheGeometry(profile, 40), suit)
    }

    const group = new THREE.Group(), body = new THREE.Group()
    group.scale.setScalar(0.88)
    group.add(body)

    // Torso, belt, harness, chest pack and life-support backpack.
    const outline = [[0.02, 0.8], [0.2, 0.81], [0.275, 0.88], [0.285, 0.98], [0.28, 1.08], [0.305, 1.22], [0.31, 1.34], [0.27, 1.45], [0.2, 1.52], [0.02, 1.54]]
    const torso = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(48), 56), suit)
    torso.scale.z = 0.84
    const belt = ring(joint, 0.278, 0.028, 1.0)
    belt.scale.y = 0.85
    const box = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03) => {
        const s = new THREE.Shape()
        s.moveTo(-w / 2 + r, -h / 2)
        for (const [cx, cy, ex, ey] of [[1, -1, 1, -1 + (2 * r) / h], [1, 1, 1 - (2 * r) / w, 1], [-1, 1, -1, 1 - (2 * r) / h], [-1, -1, -1 + (2 * r) / w, -1]]) {
            s.lineTo(((cx === cy ? cx : cx * (1 - (2 * r) / w)) * w) / 2, ((cx === cy ? cy * (1 - (2 * r) / h) : cy) * h) / 2)
            s.quadraticCurveTo((cx * w) / 2, (cy * h) / 2, (ex * w) / 2, (ey * h) / 2)
        }
        const geometry = new THREE.ExtrudeGeometry(s, { depth: d - 0.03, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 4, curveSegments: 8 })
        geometry.translate(0, 0, -(d - 0.03) / 2)
        return mesh(geometry, material, x, y, z)
    }
    body.add(torso, belt, box(shell, 0.56, 0.74, 0.24, 0, 1.28, -0.36, 0.08), box(shell, 0.27, 0.17, 0.09, 0, 1.2, 0.285), box(accent, 0.09, 0.035, 0.02, -0.06, 1.235, 0.34, 0.01))
    ;["#d8573f", "#e9c46a", "#6fb3a8"].forEach((color, i) => {
        const knob = mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.03, 20), new THREE.MeshStandardMaterial({ color, roughness: 0.4, fog: false }), -0.07 + i * 0.07, 1.165, 0.345)
        knob.rotation.x = Math.PI / 2
        body.add(knob)
    })
    for (const side of [-1, 1]) {
        const hose = new THREE.CatmullRomCurve3([[0.12, 1.2, 0.29], [0.27, 1.1, 0.27], [0.36, 1.12, 0.02], [0.27, 1.16, -0.28]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)))
        body.add(mesh(new THREE.TubeGeometry(hose, 40, 0.021, 12), side < 0 ? accent : joint))
    }

    // Head and helmet. The shell covers the back; the visor is a clear bubble over the front.
    const head = new THREE.Group()
    head.position.y = HEAD_Y
    const skull = mesh(new THREE.SphereGeometry(HEAD, 96, 64), skin)
    skull.scale.set(0.85, 1.07, 0.92)
    const mop = mesh(hairGeometry(), hair)
    mop.scale.set(HEAD * 0.87, HEAD * 1.07, HEAD * 0.93)
    const inside = [skull, mop, ball(flesh, 0.03, 0.036, 0.04, 0, -0.018, 0.25)]
    for (const side of [-1, 1]) inside.push(ball(flesh, 0.025, 0.05, 0.035, side * 0.232, 0, 0))
    // The shadow map is too coarse for a face, so nothing inside the helmet takes shadows.
    for (const made of inside) made.receiveShadow = false
    head.add(...inside)
    const helmet = new THREE.Group(), R = 0.385, open = 1.3
    helmet.position.y = HEAD_Y
    const back = new THREE.SphereGeometry(R, 72, 48, 0, Math.PI * 2, 0, Math.PI - open).rotateX(-Math.PI / 2)
    const visor = new THREE.Mesh(new THREE.SphereGeometry(R * 0.99, 64, 40, 0, Math.PI * 2, 0, open).rotateX(Math.PI / 2), glass)
    visor.renderOrder = 4
    const rim = mesh(new THREE.TorusGeometry(R * Math.sin(open), 0.02, 16, 72), metal, 0, 0, R * Math.cos(open))
    const band = mesh(new THREE.TorusGeometry(R * 1.004, 0.012, 12, 72, Math.PI - open), accent)
    band.rotation.y = Math.PI / 2
    helmet.add(mesh(back, shell), mesh(back.clone().scale(0.97, 0.97, 0.97), lining), visor, rim, band)
    body.add(head, helmet, ring(metal, 0.215, 0.032, 1.5))

    const arm = (side: -1 | 1) => {
        const shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = new THREE.Group()
        shoulder.position.set(side * 0.325, 1.375, 0)
        elbow.position.y = -0.31
        wrist.position.y = -0.3
        shoulder.add(ball(suit, 0.125, 0.125, 0.125), sleeve(0.118, 0.098, 0.34, 2), ring(accent, 0.11, 0.013, -0.15), elbow)
        elbow.add(ball(joint, 0.093, 0.093, 0.093), sleeve(0.1, 0.082, 0.31, 2), wrist)
        // Glove: a cuff, a palm and four fingers fanned open, with the thumb on the inside.
        wrist.add(ring(metal, 0.078, 0.016, 0), ring(joint, 0.077, 0.02, -0.032), ball(joint, 0.074, 0.085, 0.045, 0, -0.105, 0))
        for (const [turn, x, y, length] of [[-0.34, -0.052, -0.15, 0.075], [-0.1, -0.019, -0.175, 0.09], [0.12, 0.017, -0.175, 0.087], [0.38, 0.05, -0.15, 0.066], [side < 0 ? -1.15 : 1.15, side * 0.062, -0.085, 0.07]]) {
            const finger = mesh(new THREE.CapsuleGeometry(0.0215, length, 8, 16).translate(0, -length / 2, 0), joint, x, y, 0)
            finger.rotation.z = turn
            wrist.add(finger)
        }
        body.add(shoulder)
        return { shoulder, elbow, wrist }
    }
    const waving = arm(-1), resting = arm(1)

    const legs = ([-1, 1] as const).map((side) => {
        const hip = new THREE.Group(), knee = new THREE.Group()
        hip.position.set(side * 0.145, 0.9, 0)
        knee.position.y = -0.38
        const toe = ball(rubber, 0.115, 0.085, 0.18, 0, -0.425, 0.055)
        const sole = mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.05, 40), rubber, 0, -0.495, 0.05)
        sole.scale.z = 1.5
        knee.add(ball(joint, 0.115, 0.1, 0.115), sleeve(0.122, 0.112, 0.4, 2), mesh(new THREE.CylinderGeometry(0.108, 0.115, 0.13, 40), rubber, 0, -0.38), ring(accent, 0.114, 0.014, -0.3), toe, sole)
        hip.add(ball(suit, 0.15, 0.15, 0.15), sleeve(0.15, 0.12, 0.41, 2), knee)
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
            const swing = now === 1 ? -1 : 1, breathe = Math.sin(time * 1.6)
            body.position.y = lift + breathe * 0.004
            body.rotation.x = air * 0.16
            body.rotation.z = Math.sin(time * 1.1) * 0.012 * wave
            legs.forEach(({ hip, knee }, i) => {
                const lead = i === 0 ? swing : -swing
                hip.rotation.set(-air * (0.35 + lead * 0.4), 0, (i === 0 ? -1 : 1) * 0.07)
                knee.rotation.x = air * (0.65 - lead * 0.25)
            })
            const beat = Math.sin(time * 5.2)
            waving.shoulder.rotation.set(-air * 0.4, 0, THREE.MathUtils.lerp(-0.32 - air * 0.6, -2.05 + beat * 0.04, wave))
            waving.elbow.rotation.z = THREE.MathUtils.lerp(-0.12, -0.85 + beat * 0.34, wave)
            waving.elbow.rotation.x = THREE.MathUtils.lerp(-0.35, 0, wave)
            waving.wrist.rotation.z = beat * 0.16 * wave
            resting.shoulder.rotation.set(air * 0.3, 0, 0.3 + air * 0.6)
            resting.elbow.rotation.set(-0.35, 0, -0.12)
            head.rotation.set(-0.09, Math.sin(time * 0.7) * 0.05, wave * (0.07 + Math.sin(time * 1.1) * 0.025))
        },
    }
}
