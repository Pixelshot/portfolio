"use client"

import { useEffect, useRef, type RefObject } from "react"
import { useMotionLoop } from "@/hooks/useMotionLoop"
import { telemetryAt } from "./flight"
import type { JourneyScene } from "./scene/createScene"

/** Fetched as soon as this file runs, alongside the page waking up rather than after it. */
const sceneCode = typeof window === "undefined" ? null : import("./scene/createScene")
sceneCode?.catch(() => undefined)

/** The live 3D view behind the whole page, plus the flight readout that belongs to it. */
export function SpaceCanvas({ clock }: { clock: RefObject<number> }) {
    const holder = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const label = useRef<HTMLSpanElement>(null)
    const value = useRef<HTMLSpanElement>(null)
    const scene = useRef<JourneyScene | null>(null)
    // `shown` trails the scroll position a little, so a coarse mouse wheel still flies smoothly.
    const flight = useRef({ shown: 0, time: 0, still: false, slow: 0, ratio: 1 })

    const paint = () => {
        const { shown, time } = flight.current
        scene.current?.render(shown, time)
        const reading = telemetryAt(shown)
        if (label.current && label.current.textContent !== reading.label) label.current.textContent = reading.label
        if (value.current && value.current.textContent !== reading.value) value.current.textContent = reading.value
    }

    useEffect(() => {
        const surface = canvas.current, box = holder.current
        if (!surface || !box) return
        let gone = false
        const small = Math.min(window.innerWidth, window.innerHeight) < 700
        const state = flight.current
        state.ratio = Math.min(window.devicePixelRatio, small ? 2 : 1.75)
        const fit = () => scene.current?.resize(box.clientWidth, box.clientHeight, state.ratio)
        const onScroll = () => {
            // With reduced motion the loop is off: cut straight to the still for this frame.
            if (!state.still || state.shown === clock.current) return
            state.shown = clock.current
            paint()
        }
        const observer = new ResizeObserver(() => {
            fit()
            paint()
        })
        sceneCode?.then(async ({ createScene }) => {
            if (gone) return
            try {
                scene.current = createScene(surface, small)
            } catch {
                return // No WebGL: the page keeps its painted sky and all of its text.
            }
            await scene.current.ready.catch(() => undefined)
            if (gone) return
            state.shown = clock.current
            fit()
            paint()
            box.dataset.ready = "true"
            observer.observe(box)
            // The loop repaints anyway; a still view needs telling that there is more to show.
            scene.current.finish(() => {
                if (state.still) paint()
            })
        }).catch(() => undefined)
        window.addEventListener("journey:clock", onScroll)
        return () => {
            gone = true
            observer.disconnect()
            window.removeEventListener("journey:clock", onScroll)
            scene.current?.dispose()
            scene.current = null
        }
    }, [clock])

    useMotionLoop(holder, {
        maxStep: 250,
        onFrame: (dt) => {
            const state = flight.current
            state.still = false
            state.time += dt / 1000
            state.shown += (clock.current - state.shown) * (1 - Math.exp(-dt / 110))
            if (Math.abs(clock.current - state.shown) < 0.0004) state.shown = clock.current
            paint()
            // A device that cannot keep up gets fewer pixels rather than fewer frames.
            state.slow = dt > 24 ? state.slow + 1 : Math.max(0, state.slow - 0.5)
            if (state.slow > 45 && state.ratio > 1 && holder.current) {
                state.ratio = Math.max(1, state.ratio * 0.8)
                state.slow = 0
                scene.current?.resize(holder.current.clientWidth, holder.current.clientHeight, state.ratio)
            }
        },
        onRest: (reduced) => {
            const state = flight.current
            state.still = reduced
            if (!reduced) return
            state.shown = clock.current
            paint()
        },
    })

    return (
        <>
            <div className="jr-canvas" ref={holder} aria-hidden="true"><canvas ref={canvas} /></div>
            <p className="jr-readout" aria-hidden="true"><span ref={label}>Launch pad</span><span ref={value}>Ready</span></p>
        </>
    )
}
