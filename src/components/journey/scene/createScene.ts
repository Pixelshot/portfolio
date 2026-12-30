import * as THREE from "three"
import { pageClock } from "../flight"
import { createAir } from "./air"
import { createCruise } from "./cruise"
import { markSolid } from "./depth"
import { createLater } from "./later"
import { createLaunchSite } from "./launchSite"
import { createPainter, disposeAll } from "./painter"
import { createRocket } from "./rocket"
import { studioEnvironment } from "./studio"
import { glowTexture, groundTexture } from "./textures"
import { momentAt, View, type Moment } from "./view"

export type JourneyScene = {
    /** Where the left side of the standing rocket is on screen, in pixels, in the last frame drawn. */
    rocketEdge(): number
    /** The launch pad is built and its shaders are compiled: safe to show. */
    ready: Promise<void>
    /** Builds everything further along the flight, a piece at a time. `onChange` runs after each. */
    finish(onChange: () => void): Promise<void>
    /** `visible` is the part of the height that the browser's bars never cover. */
    resize(width: number, height: number, pixelRatio: number, visible: number): void
    /**
     * Shows the graphics card every later scene once, unseen. Without it each first sight of something, like the landing site or the
     * astronaut, holds the flight up for a moment. Call it before `render` in every frame, `dt` ms after the last, until it is true.
     */
    rehearse(dt: number, moving: boolean): boolean
    /** Paints one frame. `time` drives flames and drift; the clock drives everything else. */
    render(clock: number, time: number): void
    dispose(): void
}

/** Moments of the flight plan at which, together, everything has been in the picture. */
const FIRST_SEEN = [1.1, 2.9, 4.2, 5.8, 9.1, 12.9, 13.6, 14.4, 18.3, 18.5, 18.8, 19.1, 19.34, 19.5, 19.6, 19.75, 20]

/** The ms between two of them. Each is a picture extra, which a flight that has already set off must not feel. */
const REST = { still: 50, moving: 700 }

/** What the first screen shows. It is built before anything appears. */
function createPad(scene: THREE.Scene, small: boolean) {
    const glow = glowTexture(), mottle = groundTexture(16, 1.1, 256), air = createAir(scene, small, mottle)
    const rocket = createRocket(glow), launchSite = createLaunchSite(glow, mottle, air.haze)
    scene.add(air.dome, rocket.stack, launchSite.group, ...air.lights)
    markSolid(rocket.stack)
    markSolid(launchSite.group)
    const cruise = createCruise(rocket)
    return {
        air,
        board: rocket.board,
        update(moment: Moment) {
            air.update(moment)
            cruise(moment)
            launchSite.update(moment)
        },
        dispose() {
            glow.dispose()
            mottle.dispose()
            air.uniforms.uGalaxy.value?.dispose()
        },
    }
}

/** Plays the later scenes through one at a time, with `paint`. Returns whether it is done. */
function createRehearsal(paint: (clock: number) => void) {
    const left = [...FIRST_SEEN]
    let waited = 0
    return (dt: number, moving: boolean) => {
        waited += dt
        if (left.length && waited > (moving ? REST.moving : REST.still)) {
            waited = 0
            paint(pageClock(left.shift()!))
        }
        return left.length === 0
    }
}

/** Everything there is to see, and how to bring it to one moment of the flight. */
function createWorld(renderer: THREE.WebGLRenderer, small: boolean) {
    const view = new View(), { camera } = view, scene = new THREE.Scene(), pad = createPad(scene, small), { air, board } = pad
    const later = createLater({ renderer, scene, camera, small, air, board })
    scene.environment = studioEnvironment(renderer)
    return {
        view, scene, later,
        moveTo(at: number, time: number) {
            const moment = momentAt(view, at, time)
            pad.update(moment)
            later.update(moment)
        },
        dispose() {
            later.dispose()
            disposeAll(scene)
            pad.dispose()
            scene.environment?.dispose()
        },
    }
}

export function createScene(canvas: HTMLCanvasElement, small: boolean): JourneyScene {
    const painter = createPainter(canvas), { renderer } = painter, world = createWorld(renderer, small), { view, scene, later } = world
    const render = (at: number, time: number) => {
        world.moveTo(at, time)
        painter.paint(scene, view.camera, later.misty())
    }
    const rehearse = createRehearsal((clock) => painter.rehearse(() => render(clock, 0)))
    return {
        ready: renderer.compileAsync(scene, view.camera).then(() => undefined),
        finish: later.finish,
        rehearse,
        rocketEdge: () => view.rocketEdge(),
        resize(width, height, pixelRatio, visible) {
            painter.resize(width, height, pixelRatio)
            view.resize(width, height, visible)
            later.resize(pixelRatio)
        },
        render,
        dispose() {
            world.dispose()
            painter.dispose()
        },
    }
}
