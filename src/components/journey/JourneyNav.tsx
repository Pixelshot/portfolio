import type { MouseEvent } from "react"
import Link from "next/link"
import { STOPS } from "./chapters"

type Props = {
    active: string
    /** Flies to a clock. False if the page has to jump there instead. */
    travel: (clock: number) => boolean
}

/** Opening a link in a new tab or window is left to the browser. */
const opensElsewhere = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey

/** Puts `#stop` in the address, or takes it out. */
function setAddress(hash: string) {
    if (window.location.hash !== hash) window.history.pushState(null, "", window.location.pathname + window.location.search + hash)
}

/** Back to the launch pad on the same page, leaving the plain address behind: no "#top" and no reload. */
function toStart(event: MouseEvent, travel: Props["travel"]) {
    if (opensElsewhere(event)) return
    event.preventDefault()
    setAddress("")
    if (!travel(0)) window.scrollTo({ top: 0 })
}

/** Flies to a stop. Without motion the browser jumps there by itself. */
function toStop(event: MouseEvent, travel: Props["travel"], { id, clock }: (typeof STOPS)[number]) {
    if (opensElsewhere(event) || !travel(clock)) return
    event.preventDefault()
    setAddress(`#${id}`)
    // The next press of Tab goes on from there, as with any link on a page.
    document.getElementById(id)?.focus({ preventScroll: true })
}

export function JourneyNav({ active, travel }: Props) {
    return (
        <header className="jr-nav fixed inset-x-0 top-0 z-10 flex h-(--bar) items-center justify-between gap-6 px-(--edge) pt-[env(safe-area-inset-top)] text-note font-medium phone:text-[13px]">
            <Link className="py-2.5 font-[650] whitespace-nowrap phone:hidden" href="/" prefetch={false} onClick={(event) => toStart(event, travel)}>The Cyber Economist</Link>
            <nav className="flex gap-[clamp(14px,2.4vw,32px)] phone:flex-1 phone:justify-between phone:gap-2 max-[350px]:text-[11px]" aria-label="Sections">
                {STOPS.map((stop) => (
                    <a
                        key={stop.id} href={`#${stop.id}`} aria-current={active === stop.id ? "true" : undefined}
                        onClick={(event) => toStop(event, travel, stop)}
                        className="py-2.5 whitespace-nowrap text-soft transition-colors duration-200 hover:text-ink aria-[current]:text-ink aria-[current]:shadow-[inset_0_-2px_0_var(--color-sunrise)] motion-reduce:transition-none"
                    >
                        {stop.label}
                    </a>
                ))}
            </nav>
        </header>
    )
}
