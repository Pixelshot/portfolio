"use client"

import { useRef } from "react"
import { Background } from "./chapters/Background"
import { Launch } from "./chapters/Launch"
import { Moon } from "./chapters/Moon"
import { Space } from "./chapters/Space"
import { JourneyNav } from "./JourneyNav"
import { SpaceCanvas } from "./SpaceCanvas"
import { useJourneyScroll } from "./useJourneyScroll"

/** The page: one flight from the launch pad to the Moon, flown by scrolling. */
export function Journey({ version, lastUpdated }: { version: string; lastUpdated: string }) {
    const root = useRef<HTMLDivElement>(null)
    const { flight, active } = useJourneyScroll(root)
    return (
        <div className="jr relative" ref={root}>
            <SpaceCanvas flight={flight} />
            <JourneyNav active={active} travel={(clock) => flight.current?.travel(clock) ?? false} />
            <main>
                <Launch version={version} lastUpdated={lastUpdated} />
                <Background />
                <Space />
                <Moon />
            </main>
        </div>
    )
}
