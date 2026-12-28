import * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import { GROUND } from "./launchGround"
import { seeded } from "./noise"
import { PuffField } from "./puffs"
import { FOOT_LEVEL } from "./rocket"
import type { Moment } from "./view"

/** Launch smoke, clouds and moon dust: each a field of puffs, and the random numbers (0..1) that place them. */

type Seed = Record<"a" | "b" | "c" | "d" | "e", number>

/** Later ones are drawn over earlier ones. */
const ORDER = { clouds: 1, smoke: 2, dust: 3 }

function scatter(count: number, seed: number): Seed[] {
    const random = seeded(seed)
    return Array.from({ length: count }, () => ({ a: random(), b: random(), c: random(), d: random(), e: random() }))
}

function createField(count: number, puff: THREE.Texture, order: number) {
    const field = new PuffField(count, puff)
    field.mesh.renderOrder = order
    return field
}

const SMOKE = { lit: ["#8a7468", "#f3d9c4"], dark: ["#1d1a22", "#4c4550"] }

/** The pad's smoke. It rolls out of the flame trench and keeps going after the rocket has left. */
export function createSmoke(count: number, puff: THREE.Texture) {
    const field = createField(count, puff, ORDER.smoke), seeds = scatter(count, 5)
    const [lit, laterLit, dark, laterDark] = [...SMOKE.lit, ...SMOKE.dark].map((hex) => new THREE.Color(hex))
    const color = { lit: new THREE.Color(), dark: new THREE.Color() }

    /** Each puff leaves the trench in turn, rolls outward along the ground, then lifts. */
    const roll = (seed: Seed, i: number, { time, flight: { smoke, climb, throttle } }: Moment) => {
        const age = Math.max(0, smoke * 1.35 - seed.a * 0.6)
        const reach = 1 - Math.exp(-age * 3.1)
        const angle = seed.b * Math.PI * 2 + time * 0.012 * (seed.c - 0.5)
        const out = (1.2 + seed.c * 27) * reach
        const lift = -3.3 + (0.5 + seed.d * 6.5) * reach * (0.45 + (1 - seed.c) * 0.9)
        const big = 1.4 + (3 + seed.e * 9) * reach
        const alpha = Math.min(1, age * 9) * mix(0.95, 0.6, reach)
        const heat = throttle * Math.exp(-out * 0.3) * 0.75 * Math.exp(-climb * 0.06)
        field.set(i, Math.cos(angle) * out, lift - climb, Math.sin(angle) * out - 1.5, big, seed.e * 6.3 + age * 0.5, alpha, heat, 0.8 + seed.d * 0.3)
    }
    return {
        mesh: field.mesh,
        update(moment: Moment) {
            const { smoke, climb, launchSite } = moment.flight
            field.mesh.visible = launchSite && smoke > 0
            if (!field.mesh.visible) return
            field.floor = GROUND - climb
            // Dark and fire-lit at ignition, paler once it rolls out into the morning light.
            const paler = ramp(smoke, 0.25, 0.75)
            field.tint(color.lit.copy(lit).lerp(laterLit, paler), color.dark.copy(dark).lerp(laterDark, paler))
            seeds.forEach((seed, i) => roll(seed, i, moment))
            field.commit(moment.sunView)
        },
    }
}

/** The layer of cloud the rocket climbs through. */
export function createClouds(count: number, puff: THREE.Texture) {
    const field = createField(count, puff, ORDER.clouds)
    field.reach = 0.35
    field.tint("#fffaf2", "#7c93b8")
    // Far clouds first, so nearer ones blend over them.
    const seeds = scatter(count, 21).map((seed) => ({ ...seed, far: 6 + Math.pow(seed.b, 0.62) * 420 })).sort((p, q) => q.far - p.far)
    return {
        mesh: field.mesh,
        update({ clock, time, flight: { climb }, sunView }: Moment) {
            const alpha = ramp(clock, 2.6, 3.1) * (1 - ramp(clock, 5.1, 6))
            field.mesh.visible = alpha > 0
            if (!field.mesh.visible) return
            // They float a fixed height above the ground, so the climb carries them down past the camera.
            const level = 62 - Math.min(climb, 62) - ramp(clock, 3, 5.5) * 46, drift = ((time * 0.35) % 60) * 0.1
            seeds.forEach(({ a, c, d, e, far }, i) => {
                const angle = a * Math.PI * 2, y = level + (c - 0.5) * (9 + far * 0.05)
                field.set(i, Math.cos(angle) * far + drift, y, Math.sin(angle) * far, 13 + d * 20 + far * 0.2, e * 6.3, alpha * (0.55 + d * 0.4), 0, 0.9 + c * 0.15)
            })
            field.commit(sunView)
        },
    }
}

/** What the engine blows up from the Moon's surface. */
export function createDust(count: number, puff: THREE.Texture) {
    const field = createField(count, puff, ORDER.dust), seeds = scatter(count, 8)
    field.tint("#cfc8bf", "#4a4744")
    return {
        mesh: field.mesh,
        update({ time, flight: { dust, dustSettle, descent }, sunView }: Moment) {
            field.mesh.visible = dust > 0 && dustSettle < 1
            if (!field.mesh.visible) return
            const ground = FOOT_LEVEL - descent
            field.floor = ground - 0.05
            seeds.forEach((seed, i) => {
                // No air on the Moon: dust flies out in a low, flat sheet and drops straight back.
                const flow = (seed.a + time * 0.22) % 1, angle = seed.b * Math.PI * 2
                const out = 0.9 + flow * (5 + seed.c * 13)
                const alpha = dust * (1 - dustSettle) * Math.sin(flow * Math.PI) * 0.5
                field.set(i, Math.cos(angle) * out, ground + 0.12 + flow * seed.d * 1.1, Math.sin(angle) * out, 1.4 + flow * 4.4, seed.e * 6.3, alpha)
            })
            field.commit(sunView)
        },
    }
}
