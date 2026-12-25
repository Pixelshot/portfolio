import * as THREE from "three"
import { mix } from "@/lib/math"
import { lay, solid } from "./mesh"
import { ball, band, box, cloth, createHelmet } from "./suit"
import { groundTexture } from "./textures"
import { visorView } from "./visorView"

const HELMET_Y = 1.79

type Side = -1 | 1
type Materials = ReturnType<typeof createMaterials>

const standard = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, fog: false })

function createMaterials(sun: THREE.Vector3) {
    const weave = groundTexture(48, 0.8)
    const woven = (color: string, roughness: number) => Object.assign(standard(color, roughness), { bumpMap: weave, bumpScale: 1 })
    return {
        suit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: weave, bumpScale: 0.7, envMapIntensity: 0.7, fog: false }),
        painted: new THREE.MeshPhysicalMaterial({ color: "#e4e2dc", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, fog: false }),
        plain: woven("#d2cfc7", 0.92), strap: woven("#bdb9b0", 0.9), glove: woven("#8f9196", 0.85), boot: woven("#77726a", 0.95),
        stripe: standard("#c9683a", 0.9), grip: standard("#4b525e", 0.75), sole: standard("#4d4a46", 0.95), dark: standard("#1c1e23", 0.5, 0.3), metal: standard("#a5a7ad", 0.3, 1),
        gold: new THREE.MeshPhysicalMaterial({ color: "#e0a04a", metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMap: visorView(sun), envMapIntensity: 1.25, fog: false }),
    }
}

function hose(points: [number, number, number][], radius: number, material: THREE.Material) {
    return solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, radius, 14), material)
}

/** Torso and hips, the harness, the life-support backpack and the control unit on the chest. */
function createTorso({ suit, strap, painted, dark, metal, grip }: Materials) {
    const knobs = ["#b8402c", "#c7a23f", "#d9d7d1"].map((color, i) => lay(solid(new THREE.CylinderGeometry(0.011, 0.013, 0.026, 20), standard(color, 0.5), -0.065 + i * 0.05, 1.295, 0.278)))
    const straps = [-1, 1].flatMap((side) => [
        hose([[0.09 * side, 1.31, 0.25], [0.2 * side, 1.22, 0.25], [0.285 * side, 1.22, 0.06], [0.23 * side, 1.27, -0.22]], 0.0165, side < 0 ? grip : strap),
        // Shoulder straps run from the backpack over to the chest unit.
        hose([[0.15 * side, 1.6, -0.22], [0.155 * side, 1.635, -0.04], [0.15 * side, 1.56, 0.13], [0.1 * side, 1.4, 0.205]], 0.019, strap),
    ])
    return [
        solid(cloth([[1.64, 0.13, 0.12], [1.58, 0.2, 0.15], [1.48, 0.262, 0.178], [1.34, 0.262, 0.19], [1.2, 0.238, 0.178], [1.08, 0.228, 0.172], [0.98, 0.235, 0.178], [0.9, 0.2, 0.16], [0.86, 0.1, 0.1]], 0.026, 4, 0.12), suit),
        band(strap, 0.243, 0.186, 0.035, 1.115),
        box(painted, 0.5, 0.72, 0.2, 0, 1.38, -0.3, 0.05), box(painted, 0.44, 0.15, 0.17, 0, 1.79, -0.3, 0.04), box(strap, 0.3, 0.26, 0.03, 0, 1.36, -0.41, 0.03),
        box(painted, 0.215, 0.15, 0.09, 0, 1.33, 0.225, 0.02), box(dark, 0.09, 0.04, 0.02, -0.045, 1.365, 0.272, 0.006), box(strap, 0.17, 0.09, 0.05, 0, 1.2, 0.2, 0.014),
        solid(new THREE.CylinderGeometry(0.004, 0.006, 0.34, 8), metal, 0.19, 1.98, -0.32),
        ...knobs, ...straps,
        // The collar the helmet locks into.
        band(metal, 0.158, 0.152, 0.035, 1.625), band(painted, 0.172, 0.165, 0.02, 1.6),
    ]
}

/** A jointed finger, bent by `curl` and leaning sideways by `lean`. */
function createFinger({ glove, grip }: Materials, x: number, y: number, length: number, curl: number, lean: number) {
    const finger = new THREE.Group(), tip = new THREE.Group()
    finger.position.set(x, y, 0)
    finger.rotation.set(-curl, 0, lean)
    tip.position.y = -length - 0.006
    tip.rotation.x = -curl * 1.3
    tip.add(solid(new THREE.CapsuleGeometry(0.0128, length * 0.75, 8, 16).translate(0, -length * 0.4, 0), grip))
    return finger.add(solid(new THREE.CapsuleGeometry(0.0145, length, 8, 16).translate(0, -length / 2, 0), glove), tip)
}

/** Glove: locking ring, gauntlet, a cupped palm and jointed fingers, relaxed rather than straight. */
function createHand(materials: Materials, side: Side) {
    const { metal, glove } = materials, curl = side < 0 ? 0.12 : 0.55
    return new THREE.Group().add(
        band(metal, 0.063, 0.063, 0.024, 0.01), band(glove, 0.058, 0.052, 0.05, -0.028), ball(glove, 0.052, 0.066, 0.03, 0, -0.085, 0),
        ...[[-0.17, -0.036, -0.13, 0.036], [-0.05, -0.012, -0.143, 0.042], [0.06, 0.013, -0.141, 0.04], [0.19, 0.037, -0.127, 0.031]]
            .map(([lean, x, y, length]) => createFinger(materials, x, y, length, curl, lean)),
        // The thumb stands off to the side.
        createFinger(materials, side * 0.043, -0.068, 0.034, curl, 0.85),
    )
}

function createArm(materials: Materials, side: Side) {
    const { suit, plain, stripe } = materials
    const shoulder = new THREE.Group(), elbow = new THREE.Group(), wrist = createHand(materials, side)
    shoulder.position.set(side * 0.262, 1.495, 0)
    elbow.position.y = -0.3
    wrist.position.y = -0.265
    shoulder.add(ball(plain, 0.104, 0.104, 0.104), solid(cloth([[0.05, 0.075, 0.075], [0, 0.1, 0.103], [-0.1, 0.098, 0.1], [-0.2, 0.088, 0.09], [-0.32, 0.08, 0.083]], 0.02, 11 + side), suit), band(stripe, 0.101, 0.103, 0.028, -0.13), elbow)
    elbow.add(solid(cloth([[0.05, 0.06, 0.063], [0.01, 0.084, 0.087], [-0.08, 0.083, 0.085], [-0.17, 0.073, 0.074], [-0.25, 0.062, 0.062]], 0.018, 17 + side, 0.2), suit), wrist)
    return { shoulder, elbow, wrist }
}

function createLeg({ suit, boot, strap, stripe, sole }: Materials, side: Side) {
    const hip = new THREE.Group(), knee = new THREE.Group()
    hip.position.set(side * 0.115, 0.95, 0)
    knee.position.y = -0.43
    const upper = solid(cloth([[0.06, 0.09, 0.1], [0, 0.122, 0.135], [-0.14, 0.12, 0.132], [-0.3, 0.104, 0.114], [-0.46, 0.094, 0.1]], 0.023, 23 + side, 0.25), suit)
    const lower = solid(cloth([[0.05, 0.075, 0.08], [0, 0.1, 0.106], [-0.12, 0.1, 0.106], [-0.26, 0.09, 0.096], [-0.37, 0.088, 0.094]], 0.022, 31 + side, 0.95), suit)
    knee.add(lower, band(boot, 0.093, 0.1, 0.13, -0.385), ball(boot, 0.09, 0.075, 0.155, 0, -0.44, 0.05), band(strap, 0.097, 0.104, 0.022, -0.35), lay(box(sole, 0.175, 0.33, 0.045, 0, -0.497, 0.045, 0.07)))
    hip.add(upper, band(stripe, 0.123, 0.134, 0.028, -0.17), box(strap, 0.11, 0.15, 0.035, side * 0.02, -0.27, 0.115, 0.016), knee)
    return { hip, knee, side }
}

/** `air` tucks the legs in a bound, `lead` says which foot goes first. */
function poseLeg({ hip, knee, side }: ReturnType<typeof createLeg>, air: number, lead: number) {
    hip.rotation.set(-0.1 - air * (0.3 + lead * 0.4), side * 0.16, side * 0.075)
    knee.rotation.x = 0.07 + air * (0.6 - lead * 0.25)
}

type Arm = ReturnType<typeof createArm>

/** A suit is stiff: the wave is slow, mostly from the elbow. The other arm just hangs. */
function poseArms(waving: Arm, resting: Arm, time: number, air: number, wave: number) {
    const beat = Math.sin(time * 3.4)
    waving.shoulder.rotation.set(mix(-0.12 - air * 0.4, -0.12, wave), 0, mix(-0.13 - air * 0.6, -1.95 + beat * 0.03, wave))
    waving.elbow.rotation.set(mix(-0.4, -0.05, wave), 0, mix(-0.1, -0.92 + beat * 0.26, wave))
    waving.wrist.rotation.z = beat * 0.1 * wave
    resting.shoulder.rotation.set(-0.08 + air * 0.3, 0, 0.13 + wave * 0.14 + air * 0.6)
    resting.elbow.rotation.set(-0.42, 0, -0.1)
}

/** An astronaut in a full surface suit with the gold visor down: about 2 units tall, facing +z, boots at y = 0. */
export function createAstronaut(sun: THREE.Vector3) {
    const materials = createMaterials(sun), helmet = createHelmet(materials.painted, materials.gold)
    helmet.position.set(0, HELMET_Y, 0.015)
    const waving = createArm(materials, -1), resting = createArm(materials, 1)
    const right = createLeg(materials, -1), left = createLeg(materials, 1)
    const body = new THREE.Group().add(...createTorso(materials), helmet, waving.shoulder, resting.shoulder, right.hip, left.hip)
    return {
        group: new THREE.Group().add(body),
        /** Poses the figure: `air` is how high they are in a bound, `wave` 0..1 raises the arm. */
        update(time: number, { air, lead }: { air: number; lead: number }, wave: number) {
            // A heavy backpack: the wearer leans forward a little to stay balanced.
            body.rotation.set(0.05 + air * 0.14 + Math.sin(time * 1.3) * 0.005, 0, Math.sin(time * 0.9) * 0.008 * wave)
            poseLeg(right, air, lead)
            poseLeg(left, air, -lead)
            poseArms(waving, resting, time, air, wave)
            helmet.rotation.y = Math.sin(time * 0.6) * 0.04
        },
    }
}
