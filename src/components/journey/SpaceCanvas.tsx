"use client"

import { useEffect, useRef, type RefObject } from "react"
import { useMotionLoop } from "@/hooks/useMotionLoop"
import { Countdown, showCount } from "./Countdown"
import { countdownAt, planClock, telemetryAt } from "./flight"
import { FlightView } from "./flightView"
import { Readout, showReading } from "./Readout"
import { CLOCK_EVENT } from "./useJourneyScroll"

/** The live 3D view behind the whole page, plus the count and the flight readout that belong to it. */
export function SpaceCanvas({ clock }: { clock: RefObject<number> }) {
    const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
    const readout = useRef<HTMLParagraphElement>(null), count = useRef<HTMLParagraphElement>(null)
    const view = useRef<FlightView | null>(null)

    useEffect(() => {
        if (!canvas.current || !box.current) return
        const flight = view.current = new FlightView({
            canvas: canvas.current, box: box.current, clock: () => clock.current,
            onPaint(shown, scene) {
                if (readout.current) showReading(readout.current, telemetryAt(planClock(shown)))
                if (count.current && scene) showCount(count.current, countdownAt(shown), scene.rocketEdge)
            },
        })
        const follow = () => flight.moved()
        window.addEventListener(CLOCK_EVENT, follow)
        return () => {
            window.removeEventListener(CLOCK_EVENT, follow)
            flight.dispose()
        }
    }, [clock])

    useMotionLoop(box, { maxStep: 250, onFrame: (dt) => view.current?.frame(dt), onRest: (reduced) => view.current?.rest(reduced) })

    return (
        <>
            <div className="jr-canvas" ref={box} aria-hidden="true"><canvas ref={canvas} /></div>
            <Countdown ref={count} />
            <Readout ref={readout} />
        </>
    )
}
