import * as THREE from "three"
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
    resize(width: number, height: number, pixelRatio: number): void
    /** Paints one frame. `time` drives flames and drift; the clock drives everything else. */
    render(clock: number, time: number): void
    dispose(): void
}

/** What the first screen shows. It is built before anything appears. */
function createPad(scene: THREE.Scene, small: boolean) {
    const glow = glowTexture(), mottle = groundTexture(16, 1.1, 256), air = createAir(scene, small, mottle)
    const rocket = createRocket(glow), launchSite = createLaunchSite(glow, mottle, air.haze)
    scene.add(air.dome, rocket.stack, launchSite, ...air.lights)
    markSolid(rocket.stack)
    markSolid(launchSite)
    const cruise = createCruise(rocket)
    return {
        air,
        board: rocket.board,
        update(moment: Moment) {
            air.update(moment)
            cruise(moment)
            launchSite.visible = moment.flight.launchSite
            launchSite.position.y = -moment.flight.climb
        },
        dispose() {
            glow.dispose()
            mottle.dispose()
            air.uniforms.uGalaxy.value?.dispose()
        },
    }
}

export function createScene(canvas: HTMLCanvasElement, small: boolean): JourneyScene {
    const painter = createPainter(canvas), { renderer } = painter, view = new View(), { camera } = view
    const scene = new THREE.Scene(), pad = createPad(scene, small), { air, board } = pad
    const later = createLater({ renderer, scene, camera, small, air, board })
    scene.environment = studioEnvironment(renderer)
    return {
        ready: renderer.compileAsync(scene, camera).then(() => undefined),
        finish: later.finish,
        rocketEdge: () => view.rocketEdge(),
        resize(width, height, pixelRatio) {
            painter.resize(width, height, pixelRatio)
            view.resize(width, height)
            later.resize(pixelRatio)
        },
        render(at, time) {
            const moment = momentAt(view, at, time)
            pad.update(moment)
            later.update(moment)
            painter.paint(scene, camera, later.misty())
        },
        dispose() {
            later.dispose()
            disposeAll(scene)
            pad.dispose()
            scene.environment?.dispose()
            painter.dispose()
        },
    }
}
