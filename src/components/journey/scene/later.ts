import * as THREE from "three"
import { CLOCK } from "../flight"
import { createStars, type createAir } from "./air"
import { createAsteroids } from "./asteroids"
import { stones } from "./boulder"
import { markSolid } from "./depth"
import { createEarthPath } from "./earthPath"
import { createLanding } from "./landing"
import { createMoonPath } from "./moonPath"
import { createPictures } from "./pictures"
import { createEarth, createMoon } from "./planets"
import { puffTexture, rubbleTexture } from "./textures"
import type { Moment } from "./view"
import { createClouds, createDust, createSmoke } from "./weather"

/** The pieces of the flight that wait until the first screen shows. Each appears here once it is built. */
type Built = {
    smoke?: ReturnType<typeof createSmoke>
    clouds?: ReturnType<typeof createClouds>
    earth?: ReturnType<typeof createEarthPath>
    stars?: ReturnType<typeof createStars>
    moon?: ReturnType<typeof createMoonPath>
    asteroids?: ReturnType<typeof createAsteroids>
    landing?: ReturnType<typeof createLanding>
    dust?: ReturnType<typeof createDust>
}

type Tools = {
    renderer: THREE.WebGLRenderer
    small: boolean
    air: ReturnType<typeof createAir>
    /** Seats the astronaut in the ship. */
    board(): void
    /** Puts something in the scene, with its shaders ready. */
    join(...objects: THREE.Object3D[]): void
    pictures: ReturnType<typeof createPictures>
    /** The picture all smoke, cloud and dust is made of. It takes a while to draw, so not before it is needed. */
    puff(): THREE.Texture
    /** The bare, stony surface of the asteroids and the Moon. The same goes for this one. */
    rubble(): THREE.Texture
}

/** One step of the building work. `by` is the clock at which it must be done. */
type Part = { by: number; build(): void }

function buildEarth(pictures: Tools["pictures"]) {
    const { maps, loaded } = pictures.pair("/journey/earth.webp", "/journey/clouds.webp"), earth = createEarth(...maps)
    markSolid(earth.group)
    return createEarthPath(earth, loaded)
}

function buildMoon(pictures: Tools["pictures"]) {
    const { maps, loaded } = pictures.pair("/journey/moon.webp", "/journey/moon-height.webp")
    return createMoonPath(createMoon(...maps), loaded)
}

/** From the pad's smoke up to the stars. */
function planClimb(built: Built, { renderer, small, air, board, join, pictures, puff }: Tools): Part[] {
    const addStars = () => {
        built.stars = createStars(renderer, air.uniforms, small)
        built.stars.resize(renderer.getPixelRatio())
        join(...built.stars.points)
    }
    return [
        { by: 1, build: () => join((built.smoke = createSmoke(small ? 110 : 190, puff())).mesh) },
        { by: 2.6, build: () => join((built.clouds = createClouds(small ? 150 : 260, puff())).mesh) },
        { by: 3.2, build: board },
        { by: 3.6, build: () => join((built.earth = buildEarth(pictures)).group) },
        { by: 5.5, build: addStars },
    ]
}

/** The Moon, the asteroids on the way there, and the landing site. */
function planCrossing(built: Built, { small, join, pictures, puff, rubble }: Tools): Part[] {
    const addStones = () => {
        built.landing!.scatter()
        join(built.landing!.site)
    }
    const addCrew = () => {
        built.landing!.populate()
        join((built.dust = createDust(small ? 60 : 110, puff())).mesh)
    }
    return [
        { by: 12.6, build: () => join((built.moon = buildMoon(pictures)).frame) },
        // In two steps, as both take a while: first what the asteroids are made of, then their shapes.
        { by: 12.8, build: () => void rubble() },
        { by: 12.8, build: () => join((built.asteroids = createAsteroids(small, stones(rubble()))).group) },
        { by: CLOCK.arrival, build: () => join((built.landing = createLanding(small, rubble())).site) },
        { by: CLOCK.arrival, build: addStones },
        { by: CLOCK.arrival, build: addCrew },
    ]
}

/** Moves every piece that exists by now to where it belongs. */
function updateBuilt({ stars, asteroids, smoke, clouds, moon, earth, landing, dust }: Built, moment: Moment, haze: THREE.Color) {
    for (const piece of [stars, asteroids, smoke, clouds, moon]) piece?.update(moment)
    // After the Moon, as it rises from behind its edge.
    earth?.update(moment, haze, moon)
    landing?.update(moment)
    dust?.update(moment)
}

/** Runs the building work in turn while the page is idle, or at once when the flight gets there first. */
function createBuilder(parts: Part[]) {
    let stopped = false
    const buildNext = () => parts.shift()!.build()
    return {
        upTo(clock: number) {
            while (parts.length && parts[0].by <= clock) buildNext()
        },
        async all(onChange: () => void) {
            while (parts.length) {
                // Let the page breathe between pieces, so scrolling stays smooth meanwhile.
                await new Promise((done) => setTimeout(done, 50))
                if (stopped) return
                if (parts.length) buildNext()
                onChange()
            }
        },
        stop() {
            stopped = true
        },
    }
}

type Setting = Pick<Tools, "renderer" | "small" | "air"> & {
    scene: THREE.Scene
    camera: THREE.Camera
    /** Seats the astronaut in the ship, and returns them. */
    board(): THREE.Object3D
}

/** Everything further along the flight than the launch pad. */
export function createLater({ scene, camera, board, ...setting }: Setting) {
    const { renderer, air } = setting, built: Built = {}
    let changed = () => {}, puff: THREE.Texture | undefined, rubble: THREE.Texture | undefined

    const compile = (object: THREE.Object3D) => void renderer.compile(object, camera, scene)
    const join = (...objects: THREE.Object3D[]) => {
        scene.add(...objects)
        objects.forEach(compile)
    }
    const pictures = createPictures(renderer, () => changed())
    const tools: Tools = { ...setting, pictures, join, board: () => compile(board()), puff: () => (puff ??= puffTexture()), rubble: () => (rubble ??= rubbleTexture()) }
    const builder = createBuilder([...planClimb(built, tools), ...planCrossing(built, tools)])
    return {
        /** Builds it all, a piece at a time, and waits for the pictures. `onChange` runs whenever there is more to see. */
        finish(onChange: () => void) {
            changed = onChange
            return builder.all(onChange).then(pictures.settled)
        },
        resize: (pixelRatio: number) => built.stars?.resize(pixelRatio),
        update(moment: Moment) {
            // Usually long built by now; someone who jumps ahead gets the missing pieces here.
            builder.upTo(moment.clock)
            updateBuilt(built, moment, air.haze)
        },
        misty: () => [built.smoke, built.clouds, built.dust].some((puffs) => puffs?.mesh.visible),
        dispose() {
            builder.stop()
            pictures.stop()
            puff?.dispose()
            rubble?.dispose()
        },
    }
}
