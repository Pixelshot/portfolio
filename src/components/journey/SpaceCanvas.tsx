"use client"

import { useEffect, useRef, type RefObject } from "react"
import { useMotionLoop } from "@/hooks/useMotionLoop"
import { Countdown, showCount } from "./Countdown"
import { countdownAt, telemetryAt } from "./flight"
import { FlightView } from "./flightView"
import { Readout, showReading } from "./Readout"
import { CLOCK_EVENT } from "./scrolling"
import type { Flight } from "./useJourneyScroll"

/** The live 3D view behind the whole page, plus the count and the flight readout that belong to it. */
export function SpaceCanvas({ flight }: { flight: RefObject<Flight | null> }) {
    const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
    const readout = useRef<HTMLParagraphElement>(null), count = useRef<HTMLParagraphElement>(null), view = useRef<FlightView | null>(null)

    useEffect(() => {
        if (!canvas.current || !box.current) return
        const listening = new AbortController(), live = view.current = new FlightView({
            canvas: canvas.current, box: box.current, flight,
            onPaint(shown, scene) {
                if (readout.current) showReading(readout.current, telemetryAt(shown))
                if (count.current && scene) showCount(count.current, countdownAt(shown), scene.rocketEdge)
            },
        })
        window.addEventListener(CLOCK_EVENT, () => live.moved(), listening)
        return () => {
            listening.abort()
            live.dispose()
        }
    }, [flight])

    useMotionLoop(box, {
        maxStep: 250, pace: () => view.current?.pace() ?? 0,
        onFrame: (dt) => view.current?.frame(dt), onRest: (reduced) => view.current?.rest(reduced),
    })

    return (
        <>
            <div className="jr-canvas" ref={box} aria-hidden="true"><canvas ref={canvas} /></div>
            <Countdown ref={count} />
            <Readout ref={readout} />
        </>
    )
}
