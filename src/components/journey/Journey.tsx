"use client"

import { useRef } from "react"
import "./journey.css"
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
    const { clock, active } = useJourneyScroll(root)
    return (
        <div className="jr" id="top" ref={root}>
            <SpaceCanvas clock={clock} />
            <JourneyNav active={active} />
            <main>
                <Launch version={version} lastUpdated={lastUpdated} />
                <Background />
                <Space />
                <Moon />
            </main>
        </div>
    )
}
