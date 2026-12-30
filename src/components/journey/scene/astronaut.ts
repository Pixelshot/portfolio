import * as THREE from "three"
import { clamp, mix } from "@/lib/math"
import { createLeg, poseLeg, type Foot } from "./legs"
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

type Arm = ReturnType<typeof createArm>

type Moves = {
    /** Seconds, for what never quite stands still. */
    time: number
    /** 1 while loping, 0 while standing. */
    going: number
    /** How far the left foot is ahead of the right one, against the longest stride. */
    stride: number
    /** 1 with the arm up. */
    wave: number
}

/** A suit is stiff: the wave is slow, mostly from the elbow. While loping the arms are held out for balance and swing against the legs. */
function poseArms(waving: Arm, resting: Arm, { time, going, stride, wave }: Moves) {
    const beat = Math.sin(time * 3.4), swung = stride * going * 0.42, out = going * 0.24, bent = going * 0.35
    waving.shoulder.rotation.set(-0.12 - swung * (1 - wave), 0, mix(-0.13 - out, -1.95 + beat * 0.03, wave))
    waving.elbow.rotation.set(mix(-0.4 - bent, -0.05, wave), 0, mix(-0.1, -0.92 + beat * 0.26, wave))
    waving.wrist.rotation.z = beat * 0.1 * wave
    resting.shoulder.rotation.set(-0.08 + swung, 0, 0.13 + wave * 0.14 + out)
    resting.elbow.rotation.set(-0.42 - bent, 0, -0.1)
}

/** An astronaut in a full surface suit with the gold visor down: about 2 units tall, facing +z, boots at y = 0. */
export function createAstronaut(sun: THREE.Vector3) {
    const materials = createMaterials(sun), helmet = createHelmet(materials.painted, materials.gold)
    helmet.position.set(0, HELMET_Y, 0.015)
    const waving = createArm(materials, -1), resting = createArm(materials, 1)
    const right = createLeg(materials, -1), left = createLeg(materials, 1)
    const legs = [right, left], toBody = new THREE.Matrix4()
    const body = new THREE.Group().add(...createTorso(materials), helmet, waving.shoulder, resting.shoulder, right.hip, left.hip)
    const group = new THREE.Group().add(body)
    return {
        group,
        /** Poses the figure once `group` is in its place: `going` is 1 while loping, `wave` 0..1 raises the arm, `look` turns the head. */
        update(time: number, { going, wave, look }: Record<"going" | "wave" | "look", number>, feet: readonly Foot[]) {
            // A heavy backpack: the wearer leans forward a little to stay balanced, and more to get ahead.
            body.rotation.set(0.05 + going * 0.15 + Math.sin(time * 1.3) * 0.005, 0, Math.sin(time * 0.9) * 0.008 * wave)
            group.updateMatrix()
            body.updateMatrix()
            toBody.multiplyMatrices(group.matrix, body.matrix).invert()
            legs.forEach((leg, i) => poseLeg(leg, feet[i], group.scale.x, toBody))
            const [rightAt, leftAt] = feet.map(({ x, y, z }) => new THREE.Vector3(x, y, z).applyMatrix4(toBody).z)
            poseArms(waving, resting, { time, going, stride: clamp((leftAt - rightAt) / 0.7, -1, 1), wave })
            helmet.rotation.y = look + Math.sin(time * 0.6) * 0.04
        },
    }
}
