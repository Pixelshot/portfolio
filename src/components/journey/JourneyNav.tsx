import type { MouseEvent } from "react"
import Link from "next/link"
import { STOPS } from "./chapters"

/** Back to the launch pad on the same page, leaving the plain address behind: no "#top" and no reload. */
function toStart(event: MouseEvent) {
    // Opening it in a new tab or window is left to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (window.location.hash) window.history.pushState(null, "", window.location.pathname + window.location.search)
    window.scrollTo({ top: 0 })
}

export function JourneyNav({ active }: { active: string }) {
    return (
        <header className="jr-nav">
            <Link className="jr-home" href="/" prefetch={false} onClick={toStart}>The Cyber Economist</Link>
            <nav aria-label="Sections">
                {STOPS.map(({ id, label }) => (
                    <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}>{label}</a>
                ))}
            </nav>
        </header>
    )
}
