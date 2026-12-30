import { createQuality } from "./quality"
import type { JourneyScene } from "./scene/createScene"
import type { Flight } from "./useJourneyScroll"

/** Fetched as soon as this file runs, alongside the page waking up rather than after it. */
const sceneCode = typeof window === "undefined" ? null : import("./scene/createScene")
sceneCode?.catch(() => undefined)

/**
 * The ms between two pictures: 60 a second while the flight moves. While it stands still, only small things move, like a flame or
 * the stars, and half as many will do. Every picture costs battery and makes a phone or tablet warm.
 */
const PACE = { flying: 1000 / 60, resting: 1000 / 30 }
/** How long the flight has to stand still, in ms, before it counts as resting. Longer at first, to time how fast the device is. */
const SETTLES = 700, TIMES = 2500

type Options = {
    canvas: HTMLCanvasElement
    /** The box the picture fills. */
    box: HTMLElement
    /** Follows the page. There is none until the page is awake. */
    flight: { readonly current: Flight | null }
    /** Runs after every picture, with the clock it shows. */
    onPaint: (shown: number, scene: JourneyScene | null) => void
}

/** Runs the 3D scene on a canvas: loads it, sizes it, and paints it for wherever the page is scrolled to. */
export class FlightView {
    private readonly small = Math.min(window.innerWidth, window.innerHeight) < 700
    private ratio = Math.min(window.devicePixelRatio, this.small ? 2 : 1.75)
    private readonly quality = createQuality(this.ratio)
    private scene: JourneyScene | null = null
    /** The clock on screen. */
    private shown = 0
    private time = 0
    /** How long the flight has stood still, in ms. It starts to count once everything is built. */
    private stoodStill = SETTLES - TIMES
    /** With reduced motion every frame is a still. */
    private still = false
    private built = false
    private gone = false
    private readonly observer = new ResizeObserver(() => {
        this.fit()
        this.paint()
    })

    constructor(private readonly options: Options) {
        // Without WebGL this fails, and the page keeps its painted sky and all of its text.
        this.load().catch(() => undefined)
    }

    /** How many ms the next picture may wait. */
    pace() {
        return this.stoodStill < SETTLES ? PACE.flying : PACE.resting
    }

    /** One step of the live view, `dt` ms after the last. */
    frame(dt: number) {
        this.still = false
        this.time += dt / 1000
        const last = this.shown, flying = this.pace() === PACE.flying
        this.shown = this.options.flight.current?.step(dt) ?? last
        this.watch(dt, this.shown !== last, flying)
        this.paint()
    }

    /** Gets later scenes ready, times the pictures and notices when the flight stands still. */
    private watch(dt: number, moving: boolean, flying: boolean) {
        if (moving) this.stoodStill = 0
        // Both wipe the picture, so they have to come before the painting: the other way round shows one black frame.
        if (!this.built || !this.scene?.rehearse(dt, moving)) return
        if (!moving) this.stoodStill += dt
        // Pictures are only worth timing once nothing else is going on in between them, and not while they wait on purpose.
        if (flying) this.sharpen(this.quality(dt))
    }

    /** The live view stopped. With reduced motion it stays off. */
    rest(reduced: boolean) {
        this.still = reduced
        if (reduced) this.cut()
    }

    /** The page moved. The live view follows by itself; a still has to be cut straight to. */
    moved() {
        if (!this.still) return
        const last = this.shown
        this.shown = this.options.flight.current?.cut() ?? last
        if (this.shown !== last) this.paint()
    }

    dispose() {
        this.gone = true
        this.observer.disconnect()
        this.scene?.dispose()
        this.scene = null
    }

    private async load() {
        const { canvas, box } = this.options, code = await sceneCode
        if (!code || this.gone) return
        const scene = this.scene = code.createScene(canvas, this.small)
        await scene.ready.catch(() => undefined)
        if (this.gone) return
        this.fit()
        this.cut()
        box.dataset.ready = "true"
        this.observer.observe(box)
        // The loop repaints anyway; a still view needs telling that there is more to show.
        await scene.finish(() => {
            if (this.still) this.paint()
        })
        this.built = true
    }

    private cut() {
        this.shown = this.options.flight.current?.cut() ?? this.shown
        this.paint()
    }

    private paint() {
        this.scene?.render(this.shown, this.time)
        this.options.onPaint(this.shown, this.scene)
    }

    private sharpen(ratio: number) {
        if (ratio === this.ratio) return
        this.ratio = ratio
        this.fit()
    }

    private fit() {
        const { box } = this.options, { clientWidth, clientHeight } = box
        // The padding is as high as the browser's bars can get: see `.jr-canvas`.
        const covered = parseFloat(getComputedStyle(box).paddingBottom)
        this.scene?.resize(clientWidth, clientHeight, this.ratio, 1 - covered / clientHeight)
    }
}
