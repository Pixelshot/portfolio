import * as THREE from "three"
import { mix, ramp } from "@/lib/math"
import type { Flight } from "../flight"
import { bakeGalaxy, createFarStars, createSky, createStarfield } from "./sky"
import { SUN, type Moment } from "./view"

/** The sky, the light and the haze, from sunrise on the pad to black space. */

const three = (...hexes: [string, string, string]) => hexes.map((hex) => new THREE.Color(hex))
/** Sunrise, clear blue, thin air. */
const COLORS = { zenith: three("#24508f", "#1b4a96", "#04103a"), horizon: three("#c9835d", "#7ba4d6", "#2b62b8"), glow: three("#e0703a", "#4b5a72", "#10264a") }
const SUNRISE = new THREE.Color("#ffc793"), DAYLIGHT = new THREE.Color("#fff4e2")

/** Reads a row of three colours at `t` 0..2. */
const between = (out: THREE.Color, [a, b, c]: THREE.Color[], t: number) => (t < 1 ? out.copy(a).lerp(b, t) : out.copy(b).lerp(c, t - 1))

/** The sun with its shadows, and the soft light from all around. */
function createLights(small: boolean) {
    const sun = new THREE.DirectionalLight("#fff", 3), fill = new THREE.HemisphereLight("#7fa3d8", "#3a3026", 0.6)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 16, bottom: -14, near: 1, far: 120 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    return {
        lights: [sun, sun.target, fill],
        update(clock: number, { air, arrival }: Flight) {
            sun.color.copy(SUNRISE).lerp(DAYLIGHT, ramp(clock, 2, 5))
            sun.intensity = mix(mix(3, 3.8, 1 - air), 4.4, arrival)
            sun.target.position.set(0, mix(4, 8, arrival), 0)
            sun.position.copy(SUN).multiplyScalar(60).add(sun.target.position)
            fill.intensity = mix(mix(0.12, 0.75, air), 0.05, arrival)
        },
    }
}

/** Sky, lights and fog. `haze` is the colour distant things melt into: the same mix as the sky's own horizon. */
export function createAir(scene: THREE.Scene, small: boolean, mottle: THREE.Texture) {
    const sky = createSky(SUN, mottle), { lights, update: updateLights } = createLights(small)
    const { uZenith, uHorizon, uGlow, uAir, uStars, uTurn, uClouds, uDrift } = sky.uniforms
    const fog = scene.fog = new THREE.FogExp2("#000", 0)
    return {
        dome: sky.dome, lights, haze: fog.color, uniforms: sky.uniforms,
        update({ clock, time, flight, travel }: Moment) {
            // Sunrise, then clear blue, then thin air giving way to the galaxy.
            const phase = ramp(clock, 2, 3.8) + ramp(clock, 4, 7)
            between(uZenith.value, COLORS.zenith, phase)
            between(uHorizon.value, COLORS.horizon, phase)
            between(uGlow.value, COLORS.glow, phase)
            uAir.value = flight.air
            // The high, thin clouds of the morning stay behind on the ground.
            uClouds.value = 1 - ramp(clock, 2.6, 3.8)
            uDrift.value = time * 0.004
            uStars.value = mix(flight.stars * mix(0.55, 1.25, ramp(clock, 12.6, 14)), 0.24, flight.arrival)
            uTurn.value = travel * 0.07
            fog.color.copy(uGlow.value).multiplyScalar(0.5).add(uHorizon.value)
            fog.density = flight.launchSite ? 0.0075 : 0
            scene.environmentIntensity = mix(mix(0.5, 0.75, flight.air), 0.4, flight.arrival)
            updateLights(clock, flight)
        },
    }
}

/** The galaxy and every star. Built once the air is about to thin out. */
export function createStars(renderer: THREE.WebGLRenderer, { uGalaxy, uStars, uTurn }: ReturnType<typeof createSky>["uniforms"], small: boolean) {
    uGalaxy.value = bakeGalaxy(renderer, small ? 1536 : 3072)
    const far = createFarStars(small ? 16000 : 34000), near = createStarfield(small ? 1200 : 4600)
    return {
        points: [far.points, near.points],
        /** Keeps them the same size when the picture is drawn with more or fewer pixels. */
        resize(ratio: number) {
            far.uniforms.uPixel.value = ratio
            near.uniforms.uPixel.value = ratio * (small ? 0.62 : 1)
        },
        update({ time, flight, travel, view }: Moment) {
            far.points.visible = near.points.visible = flight.stars > 0
            far.uniforms.uAlpha.value = Math.min(1, uStars.value * 1.3)
            far.uniforms.uTurn.value = uTurn.value
            far.uniforms.uTime.value = time
            near.uniforms.uAlpha.value = flight.stars * mix(1, 0.6, flight.arrival)
            near.uniforms.uTravel.value = travel * 900 + time * 1.6 * flight.pitch
            near.uniforms.uTime.value = time
            near.uniforms.uCentre.value.copy(view.camera.position)
        },
    }
}
