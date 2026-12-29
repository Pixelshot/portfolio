import { Pause, Play as PlayIcon, RotateCcw } from "lucide-react"
import type { Place } from "./useJourneyScroll"

export type Play = { playing: boolean; onClick: () => void }

/** What a press does now. `idle` is what it says while nothing plays. */
export function PlayLabel({ playing, idle, again = false }: { playing: boolean; idle: string; again?: boolean }) {
    const Icon = again ? RotateCcw : PlayIcon
    return playing
        ? <><Pause className="size-[1em] fill-current" aria-hidden="true" /><span>Pause</span></>
        : <><Icon className={`size-[1em] ${again ? "" : "fill-current"}`} aria-hidden="true" /><span>{idle}</span></>
}

/** Stays in reach during the whole flight. The first screen has a larger one of its own, so this one waits until that has left.
    On a phone on its side there is only room for its icon. */
export function PlayButton({ playing, onClick, place }: Play & { place: Place }) {
    const landed = place === "landed"
    return (
        <button
            className="fixed touch-none bottom-[calc(16px+env(safe-area-inset-bottom))] left-(--edge) z-9 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-ink/30 bg-space/55 px-4 text-note font-medium text-ink transition-[opacity,visibility,color,border-color] duration-300 hover:border-sunrise hover:text-sunrise data-[place=pad]:invisible data-[place=pad]:opacity-0 motion-reduce:hidden phone:bottom-[calc(5px+env(safe-area-inset-bottom))] phone:left-1/2 phone:-translate-x-1/2 sideways:right-(--edge) sideways:bottom-[calc(76px+env(safe-area-inset-bottom))] sideways:left-auto sideways:w-10 sideways:justify-center sideways:px-0 sideways:[&>span]:sr-only"
            type="button" data-play data-place={place} onClick={onClick}
        >
            <PlayLabel playing={playing} idle={landed ? "Replay" : "Play"} again={landed} />
        </button>
    )
}
