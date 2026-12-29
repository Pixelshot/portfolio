"use client"

import { useRef } from "react"
import { Background } from "./chapters/Background"
import { Launch } from "./chapters/Launch"
import { Moon } from "./chapters/Moon"
import { Space } from "./chapters/Space"
import { JourneyNav } from "./JourneyNav"
import { PlayButton } from "./PlayButton"
import { SpaceCanvas } from "./SpaceCanvas"
import { useAwake } from "./useAwake"
import { useJourneyScroll } from "./useJourneyScroll"

/** The page: one flight from the launch pad to the Moon, flown by scrolling or by pressing play. */
export function Journey({ version, lastUpdated }: { version: string; lastUpdated: string }) {
    const root = useRef<HTMLDivElement>(null)
    const { flight, active, playing, place } = useJourneyScroll(root)
    const play = { playing, onClick: () => flight.current?.togglePlay() }
    useAwake(playing)
    return (
        <div className="jr relative" ref={root}>
            <SpaceCanvas flight={flight} />
            <JourneyNav active={active} travel={(clock) => flight.current?.travel(clock) ?? false} />
            <PlayButton {...play} place={place} />
            <main>
                <Launch version={version} lastUpdated={lastUpdated} play={play} />
                <Background />
                <Space />
                <Moon />
            </main>
        </div>
    )
}
