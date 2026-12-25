import * as THREE from "three"
import { ease, mix, ramp } from "@/lib/math"
import { COURSE, headingAt, shipAt } from "../course"
import { cameraAt, CLOCK, flightAt, planClock } from "../flight"
import { HATCH, strollAt } from "../stroll"
import { createStunts } from "../stunts"
import { createAsteroids } from "./asteroids"
import { createAstronaut } from "./astronaut"
import { createDepthPass, markSolid } from "./depth"
import { seeded } from "./noise"
import { createFlag, FLAG_WIDTH } from "./flag"
import { createEarth, createMoon, faceOut } from "./planets"
import { PuffField } from "./puffs"
import { createRocket, FOOT_LEVEL, SHIP_CENTRE } from "./rocket"
import { createLandingSite, createLaunchSite, GROUND, MOON_RADIUS } from "./sites"
import { bakeGalaxy, createFarStars, createSky, createStarfield } from "./sky"
import { glowTexture, puffTexture } from "./textures"

const FOV = 34
/** Low morning sun from the left, a little in front of the rocket. */
const SUN = new THREE.Vector3(-0.78, 0.36, 0.5).normalize()
const EARTH_RADIUS = 400
/** The side of the Earth that looks down on the landing: Malaysia, a little below the middle. */
const HOME = faceOut(12, 106)
/** Seconds for the Earth over the landing site to turn once. Lower it for a faster turn. */
const EARTH_DAY = 150
/** How far short of home it is when it first shows, in radians, so that Malaysia comes round as the ship lands. */
const EARTH_START = -0.35
/** The line from pole to pole on the Earth's own map. */
const POLES = new THREE.Vector3(0, 1, 0)

/** A dark studio with strip lights: gives the hull and engines long, soft reflections. */
function studioEnvironment(renderer: THREE.WebGLRenderer) {
    const studio = new THREE.Scene()
    studio.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: "#1b2434", side: THREE.BackSide })))
    const strip = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
        const light = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
        light.position.set(x, y, z)
        light.lookAt(0, 0, 0)
        studio.add(light)
    }
    strip("#fff0dc", 9, 3.4, 22, -13, 2, 5)
    strip("#a9c4ff", 5, 2, 22, 13, 1, -5)
    strip("#ffffff", 2.2, 9, 9, 0, 15, 2)
    strip("#ffb27a", 1.3, 16, 4, 4, -10, 10)
    const generator = new THREE.PMREMGenerator(renderer)
    const texture = generator.fromScene(studio, 0.03).texture
    generator.dispose()
    return texture
}

export type JourneyScene = {
    /** Where the left side of the standing rocket is on screen, in pixels, in the last frame drawn. */
    rocketEdge(): number
    /** The launch pad is built and its shaders are compiled: safe to show. */
    ready: Promise<void>
    /** Builds everything further along the flight, a piece at a time. `onChange` runs after each. */
    finish(onChange: () => void): Promise<void>
    resize(width: number, height: number, pixelRatio: number): void
    /** Paints one frame. `time` drives flames and drift; the clock drives everything else. */
    render(clock: number, time: number): void
    dispose(): void
}

export function createScene(canvas: HTMLCanvasElement, small: boolean): JourneyScene {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000)
    scene.environment = studioEnvironment(renderer)
    const fog = new THREE.FogExp2("#000", 0)
    scene.fog = fog

    const loader = new THREE.TextureLoader()
    let changed: () => void = () => undefined, gone = false
    /** A texture that fills in once its picture arrives; `images` counts how many of a set are still missing. */
    const load = (url: string, color: boolean, images: { missing: number }) => {
        images.missing++
        const texture = new THREE.Texture()
        if (color) texture.colorSpace = THREE.SRGBColorSpace
        texture.wrapS = THREE.RepeatWrapping
        texture.anisotropy = 8
        loader.loadAsync(url).then(async (loaded) => {
            await (loaded.image as HTMLImageElement).decode?.()
            if (gone) return
            texture.image = loaded.image
            texture.needsUpdate = true
            // Upload now, not in the middle of a scroll.
            renderer.initTexture(texture)
            images.missing--
            changed()
        }).catch(() => undefined)
        return texture
    }

    // Only what the first screen shows is built before it shows. The rest waits in `parts`, below.
    const glow = glowTexture()
    const sky = createSky(SUN)
    const rocket = createRocket(glow)
    const launchSite = createLaunchSite(glow)
    const depth = createDepthPass(renderer), stuntAt = createStunts()
    scene.add(sky.dome, rocket.stack, launchSite)

    const sun = new THREE.DirectionalLight("#fff", 3)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 16, bottom: -14, near: 1, far: 120 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    const fill = new THREE.HemisphereLight("#7fa3d8", "#3a3026", 0.6)
    scene.add(sun, sun.target, fill)

    const scatter = (count: number, seed: number) => {
        const random = seeded(seed)
        return Array.from({ length: count }, () => ({ a: random(), b: random(), c: random(), d: random(), e: random() }))
    }
    let puff: THREE.Texture | undefined
    /** Launch smoke, clouds or dust: a field of puffs and the random numbers that place them. */
    const weather = (count: number, seed: number, order: number) => {
        const field = new PuffField(count, (puff ??= puffTexture()))
        field.mesh.renderOrder = order
        return { field, seeds: scatter(count, seed) }
    }
    let smoke: ReturnType<typeof weather> | undefined, dust: ReturnType<typeof weather> | undefined
    let deck: { field: PuffField; seeds: (ReturnType<typeof scatter>[number] & { far: number })[] } | undefined
    let far: ReturnType<typeof createFarStars> | undefined, near: ReturnType<typeof createStarfield> | undefined
    let earth: (ReturnType<typeof createEarth> & { images: { missing: number } }) | undefined
    let moon: { ball: ReturnType<typeof createMoon>; frame: THREE.Group; images: { missing: number } } | undefined
    let asteroids: ReturnType<typeof createAsteroids> | undefined
    let landing: ReturnType<typeof createLandingSite> | undefined, astronaut: ReturnType<typeof createAstronaut> | undefined, flag: ReturnType<typeof createFlag> | undefined

    /** The rest of the flight in the order it is met, and the clock by which each piece must exist. */
    const parts: { by: number; build(): THREE.Object3D[] }[] = [
        { by: 1, build: () => [(smoke = weather(small ? 110 : 190, 5, 2)).field.mesh] },
        {
            by: 2.6, build: () => {
                const { field, seeds } = weather(small ? 150 : 260, 21, 1)
                // Far clouds first, so nearer ones blend over them.
                field.reach = 0.35
                deck = { field, seeds: seeds.map((s) => ({ ...s, far: 6 + Math.pow(s.b, 0.62) * 420 })).sort((p, q) => q.far - p.far) }
                return [field.mesh]
            },
        },
        {
            by: 3.2, build: () => {
                // Joins the ship rather than the scene itself.
                renderer.compile(rocket.board(), camera, scene)
                return []
            },
        },
        {
            by: 3.6, build: () => {
                const images = { missing: 0 }
                earth = { ...createEarth(load("/journey/earth.webp", true, images), load("/journey/clouds.webp", false, images)), images }
                markSolid(earth.group)
                return [earth.group]
            },
        },
        {
            by: 5.5, build: () => {
                sky.uniforms.uGalaxy.value = bakeGalaxy(renderer, small ? 1536 : 3072)
                far = createFarStars(small ? 16000 : 34000)
                near = createStarfield(small ? 1200 : 4600)
                resizeStars()
                return [far.points, near.points]
            },
        },
        {
            by: 12.6, build: () => {
                const images = { missing: 0 }, ball = createMoon(load("/journey/moon.webp", true, images), load("/journey/moon-height.webp", false, images))
                moon = { ball, frame: new THREE.Group().add(ball), images }
                return [moon.frame]
            },
        },
        { by: 13.1, build: () => [(asteroids = createAsteroids(small)).group] },
        {
            by: CLOCK.arrival, build: () => {
                landing = createLandingSite(small)
                markSolid(landing.site)
                return [landing.site]
            },
        },
        {
            by: CLOCK.arrival, build: () => {
                astronaut = createAstronaut(SUN)
                markSolid(astronaut.group)
                flag = createFlag()
                markSolid(flag.group)
                landing!.site.add(astronaut.group, flag.group)
                dust = weather(small ? 60 : 110, 8, 3)
                return [dust.field.mesh]
            },
        },
    ]
    function buildNext() {
        const added = parts.shift()!.build()
        if (added.length) scene.add(...added)
        for (const object of added) renderer.compile(object, camera, scene)
    }
    markSolid(rocket.stack)
    markSolid(launchSite)

    const colors = {
        zenith: [new THREE.Color("#24508f"), new THREE.Color("#1b4a96"), new THREE.Color("#04103a")],
        horizon: [new THREE.Color("#c9835d"), new THREE.Color("#7ba4d6"), new THREE.Color("#2b62b8")],
        glow: [new THREE.Color("#e0703a"), new THREE.Color("#4b5a72"), new THREE.Color("#10264a")],
        smoke: ["#8a7468", "#1d1a22", "#f3d9c4", "#4c4550"].map((hex) => new THREE.Color(hex)),
        sun: [new THREE.Color("#ffc793"), new THREE.Color("#fff4e2")],
    }
    const between = (out: THREE.Color, [a, b, c]: THREE.Color[], t: number) => (t < 1 ? out.copy(a).lerp(b, t) : out.copy(b).lerp(c, t - 1))
    const sunView = new THREE.Vector3(), focus = new THREE.Vector3(), turn = new THREE.Euler(), spot = new THREE.Vector3(), turnBy = new THREE.Quaternion(), moonAt = new THREE.Vector3(), moonUnder = new THREE.Vector3()
    const size = { width: 1, height: 1, ratio: 1 }
    function resizeStars() {
        if (far) far.uniforms.uPixel.value = size.ratio
        if (near) near.uniforms.uPixel.value = size.ratio * (small ? 0.62 : 1)
    }

    /** How far the Earth has turned, in radians, and when that was last worked out. */
    const spin = { angle: EARTH_START, at: 0 }

    function placeCamera(clock: number, time: number, shake: number) {
        const tall = size.width / size.height < 0.9
        const shot = cameraAt(clock, tall)
        // A slow sway keeps still moments alive. It rests on the way down, so the Earth rises against a steady sky.
        const sway = 1 - ramp(clock, 18.2, 18.5) * (1 - ramp(clock, 19.3, 20))
        const az = THREE.MathUtils.degToRad(shot.az + Math.sin(time * 0.21) * 0.7 * sway), el = THREE.MathUtils.degToRad(shot.el + Math.sin(time * 0.17) * 0.35 * sway)
        focus.set(0, shot.focus, 0)
        camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(shot.dist).add(focus)
        camera.lookAt(focus)
        camera.position.x += Math.sin(time * 71) * shake
        camera.position.y += Math.sin(time * 89) * shake
        // Shift the picture, not the camera, so the rocket keeps its perspective beside the text.
        camera.setViewOffset(size.width, size.height, (-shot.x * size.width) / 2, (shot.y * size.height) / 2, size.width, size.height)
        camera.updateMatrixWorld()
        return { shot, tall }
    }

    /** `at` is the page's own clock. The ship's course follows it; all the rest follows the flight plan. */
    function render(at: number, time: number) {
        const clock = planClock(at)
        // Usually long built by now; someone who jumps ahead gets the missing pieces here.
        while (parts.length && parts[0].by <= clock) buildNext()
        const flight = flightAt(clock)
        const rumble = flight.throttle * (1 - ramp(clock, 2.4, 4)) * 0.012
        const { shot, tall } = placeCamera(clock, time, rumble)
        sunView.copy(SUN).transformDirection(camera.matrixWorldInverse)

        // Sky: sunrise, then clear blue, then thin air giving way to the galaxy.
        const phase = ramp(clock, 2, 3.8) + ramp(clock, 4, 7)
        between(sky.uniforms.uZenith.value, colors.zenith, phase)
        between(sky.uniforms.uHorizon.value, colors.horizon, phase)
        between(sky.uniforms.uGlow.value, colors.glow, phase)
        sky.uniforms.uAir.value = flight.air
        sky.uniforms.uStars.value = mix(flight.stars * mix(0.55, 1.25, ramp(clock, 12.6, 14)), 0.5, flight.arrival)
        sky.uniforms.uTurn.value = flight.travel * 0.07
        if (far && near) {
            far.points.visible = near.points.visible = flight.stars > 0
            far.uniforms.uAlpha.value = Math.min(1, sky.uniforms.uStars.value * 1.3)
            far.uniforms.uTurn.value = sky.uniforms.uTurn.value
            far.uniforms.uTime.value = time
            near.uniforms.uAlpha.value = flight.stars * mix(1, 0.6, flight.arrival)
            near.uniforms.uTravel.value = flight.travel * 900 + time * 1.6 * flight.pitch
            near.uniforms.uTime.value = time
            near.uniforms.uCentre.value.copy(camera.position)
        }
        // Same mix as the sky's own horizon, so distant ground melts into it.
        fog.color.copy(sky.uniforms.uGlow.value).multiplyScalar(0.5).add(sky.uniforms.uHorizon.value)
        fog.density = flight.launchSite ? 0.0075 : 0

        sun.color.copy(colors.sun[0]).lerp(colors.sun[1], ramp(clock, 2, 5))
        sun.intensity = mix(mix(3, 3.8, 1 - flight.air), 4.4, flight.arrival)
        sun.target.position.set(0, mix(4, 8, flight.arrival), 0)
        sun.position.copy(SUN).multiplyScalar(60).add(sun.target.position)
        fill.intensity = mix(mix(0.12, 0.75, flight.air), 0.05, flight.arrival)
        scene.environmentIntensity = mix(mix(0.5, 0.75, flight.air), 0.4, flight.arrival)

        // In the asteroid belt the camera holds still and the ship flies its course across the picture.
        const weaving = at > COURSE.from && clock < CLOCK.arrival
        const stunt = stuntAt(weaving ? at : 0)
        rocket.update(time, flight, weaving ? headingAt(at, tall, camera.aspect) : 0, stunt)
        rocket.stack.position.set(Math.sin(time * 63) * rumble * 0.4, 0, 0)
        const place = (out: THREE.Vector3, point: readonly [number, number], depth: number) => placeOnScreen(out, point, shot, depth)
        if (weaving) {
            const { x, y } = shipAt(at, tall)
            // A corkscrew also swings above and below the path, and nearer the viewer halfway round.
            const lift = Math.sin(time * 0.9) * 0.008 * (1 - ramp(clock, 18, CLOCK.arrival)) + Math.sin(stunt.roll) * stunt.swing * 0.09
            place(rocket.stack.position, [x, y + lift], shot.dist * (1 - 0.13 * stunt.swing * (1 - Math.cos(stunt.roll))))
            rocket.stack.position.y -= SHIP_CENTRE
        }
        asteroids?.update(at, time, tall, shot.dist, place)

        launchSite.visible = flight.launchSite
        launchSite.position.y = -flight.climb
        updateSmoke(flight, time)
        updateDeck(clock, flight.climb, time)

        if (moon) moon.frame.visible = clock > 12.6 && !moon.images.missing
        if (moon?.frame.visible) placeMoon(moon, flight, shot, tall, ramp(clock, 17.8, 18.3))

        if (earth) earth.group.visible = clock > 3.6 && !earth.images.missing
        if (earth?.group.visible) {
            earth.uniforms.uTime.value = time
            earth.uniforms.uAir.value = flight.air
            earth.uniforms.uHaze.value.copy(sky.uniforms.uGlow.value).multiplyScalar(0.5).add(sky.uniforms.uHorizon.value).multiplyScalar(flight.air)
            if (clock > CLOCK.arrival) {
                // Seen from the landing site: a small, full Earth that has risen from behind the Moon.
                const [x, y] = tall ? [-0.42, 0.72] : [-0.12, 0.62], radius = tall ? 26 : 38, rise = tall ? flight.earthriseTall : flight.earthrise
                const edge = moon?.frame.visible ? moonEdge(moon, x, shot) : null
                earth.uniforms.uAlpha.value = edge === null ? rise : 1
                earth.group.visible = rise > 0
                // It is already turning as it comes up from behind the Moon, slowly and the way the real one does.
                spin.angle = rise > 0 ? spin.angle + ((time - spin.at) * Math.PI * 2) / EARTH_DAY : EARTH_START
                const hidden = edge === null ? y : edge - (1.15 * radius) / (900 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)))
                placeOnScreen(earth.group.position, [x, mix(hidden, y, rise)], shot, 900)
                placeEarth(earth, radius, spin.angle)
            } else {
                spin.angle = EARTH_START
                earth.uniforms.uAlpha.value = ramp(clock, 3.6, 4.6)
                const leave = ease((clock - 12.8) / 1.9)
                earth.group.position.set(-1050 * leave, -(EARTH_RADIUS + flight.orbit) + 190 * leave, -760 * leave)
                earth.group.scale.setScalar(EARTH_RADIUS)
                earth.group.quaternion.identity()
                earth.surface.quaternion.copy(earth.launch)
                earth.uniforms.uSun.value.copy(SUN)
                earth.group.visible = leave < 1
            }
        }
        spin.at = time

        if (landing) {
            landing.site.visible = flight.ground > 0
            landing.show.value = flight.ground
            landing.site.position.y = FOOT_LEVEL - 0.03 - flight.descent
        }
        if (landing?.site.visible) {
            updateAstronaut(flight, time, tall)
            updateFlag(flight, tall)
        }
        updateDust(flight, time)
        renderer.toneMappingExposure = 1
        if ([smoke, deck, dust].some((puffs) => puffs?.field.mesh.visible)) depth.render(scene, camera)
        renderer.render(scene, camera)
    }

    /** The Malaysian flag goes up on the open side of the ship while the astronaut walks out on the other. */
    function updateFlag({ pole, flag: open }: ReturnType<typeof flightAt>, tall: boolean) {
        if (!flag || !landing) return
        // As far out as the last shot has room for, with the cloth clear of the edge of the picture.
        const edge = (tall ? 4.5 : 2.5) * camera.aspect - 0.36, size = tall ? mix(0.66, 0.85, ramp(camera.aspect, 0.5, 0.75)) : mix(0.75, 1, ramp(camera.aspect, 1, 1.6))
        const x = Math.min(tall ? 1.55 : 1.9, edge - FLAG_WIDTH * size - 0.12), z = 2.3
        flag.group.position.set(x, landing.heightAt(x, z), z)
        flag.group.rotation.y = -0.12
        flag.update(pole, open, size)
    }

    /** The astronaut climbs out of the hatch, bounds to a spot in the open, then waves at the visitor. */
    function updateAstronaut({ hatch, walk, wave }: ReturnType<typeof flightAt>, time: number, tall: boolean) {
        if (!astronaut || !landing) return
        astronaut.group.visible = hatch > 0
        if (!astronaut.group.visible) return
        // The spot is fixed on the ground, chosen so the last shot shows it beside the ship.
        const [x, z] = tall ? [-1.5, 2] : [-1.7 - 0.25 * Math.min(camera.aspect, 1.8), 3]
        const step = strollAt(walk, HATCH.sill - FOOT_LEVEL, { x, z })
        astronaut.group.position.set(step.x, landing.heightAt(step.x, step.z) + step.lift, step.z)
        astronaut.group.scale.setScalar(step.size)
        const facing = Math.atan2(camera.position.x - step.x, camera.position.z - step.z)
        astronaut.group.rotation.y = mix(-0.75 * step.turn, facing, step.face)
        astronaut.update(time, step, wave)
    }

    /**
     * The Moon starts as a picture hung at a point on screen, and ends as solid ground: a ball right under the
     * landing site. In between, its direction, apparent size and distance all slide from one to the other.
     */
    function placeMoon({ ball, frame }: { ball: ReturnType<typeof createMoon>; frame: THREE.Group }, flight: ReturnType<typeof flightAt>, shot: { x: number; y: number }, tall: boolean, closing: number) {
        const depth = 1200, t = flight.arrival
        placeOnScreen(moonAt, tall ? [flight.moonX * 0.85, mix(0.7, flight.moonY, closing)] : [flight.moonX, flight.moonY], shot, depth)
        camera.worldToLocal(moonAt)
        const hung = moonAt.length(), hungSize = Math.asin(Math.min(0.99, (flight.moonSize * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * depth * (tall ? 0.6 : 1)) / hung))
        // Sunk a little, clear of the deepest crater in the landing site's own ground.
        moonUnder.set(0, FOOT_LEVEL - flight.descent - 9 - MOON_RADIUS, 0)
        camera.worldToLocal(moonUnder)
        const under = moonUnder.length(), underSize = Math.asin(MOON_RADIUS / under)
        const away = Math.exp(mix(Math.log(hung), Math.log(under), t))
        const toward = moonAt.divideScalar(hung).lerp(moonUnder.divideScalar(under), t).normalize()
        frame.position.copy(camera.localToWorld(spot.copy(toward).multiplyScalar(away)))
        ball.scale.setScalar(away * Math.sin(mix(hungSize, underSize, t)))
        // Its maps are too coarse for a close look: ease off their relief, and lean toward the soil's own colour.
        ball.material.bumpScale = mix(9, 0.4, t)
        ball.material.color.setRGB(mix(1.75, 1.95, t), mix(1.86, 1.86, t), mix(2.05, 1.76, t))
        keepRound(frame, toward, t)
        ball.quaternion.setFromEuler(turn.set(0.1, -1.75 + flight.travel * 0.35, 0)).premultiply(frame.quaternion.clone().invert())
    }

    /** How high the Moon's upper edge is on screen (-1..1) at `x`, or null where the Moon does not reach. */
    function moonEdge({ ball, frame }: { ball: ReturnType<typeof createMoon>; frame: THREE.Group }, x: number, shot: { x: number; y: number }) {
        const lens = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), c = camera.worldToLocal(spot.copy(frame.position))
        // Sight lines (across, up, -1) that just touch the ball: a quadratic in `up`.
        const across = (x - shot.x) * lens * camera.aspect, k = c.lengthSq() - ball.scale.x ** 2, along = across * c.x - c.z
        const a = c.y ** 2 - k, b = along * c.y, d = b * b - a * (along ** 2 - (across ** 2 + 1) * k)
        if (k <= 0 || !a || d < 0) return null
        return (-b - Math.sqrt(d)) / a / lens + shot.y
    }

    /** The Earth over the landing site: a round, nearly full disc, whatever corner of the picture it is in. `turned` 0 has home in view. */
    function placeEarth({ group, surface, uniforms }: NonNullable<typeof earth>, radius: number, turned: number) {
        const toward = camera.worldToLocal(spot.copy(group.position)).normalize().clone()
        keepRound(group, toward, 0)
        group.scale.multiplyScalar(radius)
        const back = toward.clone().transformDirection(camera.matrixWorld).negate()
        // Lit mostly from the viewer's side. Lit like the ground it would be a lopsided half, not a globe.
        uniforms.uSun.value.copy(SUN).multiplyScalar(0.45).add(back).normalize()
        const right = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld).cross(back).normalize()
        surface.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, back.clone().cross(right), back)).multiply(HOME).multiply(turnBy.setFromAxisAngle(POLES, turned)).premultiply(group.quaternion.clone().invert())
    }

    /** A wide lens stretches a ball near the edge of the picture; squash it by the same amount. `letGo` 1 leaves it a true ball. */
    function keepRound(frame: THREE.Object3D, toward: THREE.Vector3, letGo: number) {
        const outward = new THREE.Vector3(toward.x, toward.y, 0)
        if (outward.lengthSq() < 1e-6) return
        outward.addScaledVector(toward, -outward.dot(toward)).normalize()
        const across = new THREE.Vector3().crossVectors(toward, outward)
        frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(outward, across.negate(), toward.clone().negate())).premultiply(camera.quaternion)
        frame.scale.set(mix(Math.max(0.2, -toward.z), 1, letGo), 1, 1)
    }

    /** Puts something far away at a point on screen (-1..1), undoing the shot's picture shift. */
    function placeOnScreen(out: THREE.Vector3, [x, y]: readonly [number, number], shot: { x: number; y: number }, depth: number) {
        const reach = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * depth
        out.copy(camera.localToWorld(spot.set((x - shot.x) * reach * camera.aspect, (y - shot.y) * reach, -depth)))
        return reach
    }

    function updateSmoke({ smoke: s, climb, launchSite: onPad, throttle }: ReturnType<typeof flightAt>, time: number) {
        if (!smoke) return
        const { field, seeds } = smoke
        field.mesh.visible = onPad && s > 0
        if (!field.mesh.visible) return
        field.floor = GROUND - climb
        // Dark and fire-lit at ignition, paler once it rolls out into the morning light.
        field.mesh.material.uniforms.uLit.value.copy(colors.smoke[0]).lerp(colors.smoke[2], ramp(s, 0.25, 0.75))
        field.mesh.material.uniforms.uDark.value.copy(colors.smoke[1]).lerp(colors.smoke[3], ramp(s, 0.25, 0.75))
        seeds.forEach((seed, i) => {
            // Each puff leaves the trench in turn, rolls outward along the ground, then lifts.
            const age = Math.max(0, s * 1.35 - seed.a * 0.6)
            const reach = 1 - Math.exp(-age * 3.1)
            const angle = seed.b * Math.PI * 2 + time * 0.012 * (seed.c - 0.5)
            const out = (1.2 + seed.c * 27) * reach
            const lift = -3.3 + (0.5 + seed.d * 6.5) * reach * (0.45 + (1 - seed.c) * 0.9)
            const big = 1.4 + (3 + seed.e * 9) * reach
            const alpha = Math.min(1, age * 9) * mix(0.95, 0.6, reach)
            const heat = throttle * Math.exp(-out * 0.3) * 0.75 * Math.exp(-climb * 0.06)
            field.set(i, Math.cos(angle) * out, lift - climb, Math.sin(angle) * out - 1.5, big, seed.e * 6.3 + age * 0.5, alpha, heat, 0.8 + seed.d * 0.3)
        })
        field.commit(sunView)
    }

    function updateDeck(clock: number, climb: number, time: number) {
        const alpha = ramp(clock, 2.6, 3.1) * (1 - ramp(clock, 5.1, 6))
        if (!deck) return
        const { field, seeds } = deck
        field.mesh.visible = alpha > 0
        if (!field.mesh.visible) return
        field.tint("#fffaf2", "#7c93b8")
        // The deck floats a fixed height above the ground, so the climb carries it down past the camera.
        const level = 62 - Math.min(climb, 62) - ramp(clock, 3, 5.5) * 46
        seeds.forEach((seed, i) => {
            const angle = seed.a * Math.PI * 2
            const x = Math.cos(angle) * seed.far + ((time * 0.35) % 60) * 0.1, z = Math.sin(angle) * seed.far
            const y = level + (seed.c - 0.5) * (9 + seed.far * 0.05)
            field.set(i, x, y, z, 13 + seed.d * 20 + seed.far * 0.2, seed.e * 6.3, alpha * (0.55 + seed.d * 0.4), 0, 0.9 + seed.c * 0.15)
        })
        field.commit(sunView)
    }

    function updateDust({ dust: d, dustSettle, descent }: ReturnType<typeof flightAt>, time: number) {
        if (!dust) return
        const { field, seeds } = dust
        field.mesh.visible = d > 0 && dustSettle < 1
        if (!field.mesh.visible) return
        field.tint("#cfc8bf", "#4a4744")
        field.floor = FOOT_LEVEL - descent - 0.05
        seeds.forEach((seed, i) => {
            // No air on the Moon: dust flies out in a low, flat sheet and drops straight back.
            const flow = (seed.a + time * 0.22) % 1, angle = seed.b * Math.PI * 2
            const out = 0.9 + flow * (5 + seed.c * 13)
            const alpha = d * (1 - dustSettle) * Math.sin(flow * Math.PI) * 0.5
            field.set(i, Math.cos(angle) * out, FOOT_LEVEL - descent + 0.12 + flow * seed.d * 1.1, Math.sin(angle) * out, 1.4 + flow * 4.4, seed.e * 6.3, alpha)
        })
        field.commit(sunView)
    }

    return {
        ready: renderer.compileAsync(scene, camera).then(() => undefined),
        async finish(onChange) {
            changed = onChange
            while (parts.length) {
                // Let the page breathe between pieces, so scrolling stays smooth meanwhile.
                await new Promise((done) => setTimeout(done, 50))
                if (gone) return
                if (parts.length) buildNext()
                onChange()
            }
        },
        rocketEdge() {
            // Seen from below the hull leans, so take the furthest point out along it.
            const edge = Math.min(...[2, 6, 10].map((y) => {
                spot.set(-0.62, 0, 0).applyQuaternion(camera.quaternion)
                spot.y += y
                return spot.project(camera).x
            }))
            return ((edge + 1) / 2) * size.width
        },
        resize(width, height, pixelRatio) {
            size.width = width
            size.height = height
            size.ratio = pixelRatio
            renderer.setPixelRatio(pixelRatio)
            renderer.setSize(width, height, false)
            camera.aspect = width / height
            resizeStars()
            depth.resize(renderer.domElement.width, renderer.domElement.height)
        },
        render,
        dispose() {
            gone = true
            depth.dispose()
            scene.traverse((object) => {
                if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Sprite)) return
                object.geometry.dispose()
                for (const material of [object.material].flat()) {
                    for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
                    material.dispose()
                }
            })
            for (const texture of [puff, glow, scene.environment, sky.uniforms.uGalaxy.value]) texture?.dispose()
            renderer.dispose()
        },
    }
}
