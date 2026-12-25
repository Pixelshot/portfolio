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
        <header className="jr-nav fixed inset-x-0 top-0 z-10 flex h-(--bar) items-center justify-between gap-6 px-(--edge) pt-[env(safe-area-inset-top)] text-note font-medium phone:text-[13px]">
            <Link className="py-2.5 font-[650] whitespace-nowrap phone:hidden" href="/" prefetch={false} onClick={toStart}>The Cyber Economist</Link>
            <nav className="flex gap-[clamp(14px,2.4vw,32px)] phone:flex-1 phone:justify-between phone:gap-2" aria-label="Sections">
                {STOPS.map(({ id, label }) => (
                    <a
                        key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}
                        className="py-2.5 whitespace-nowrap text-soft transition-colors duration-200 hover:text-ink aria-[current]:text-ink aria-[current]:shadow-[inset_0_-2px_0_var(--color-sunrise)] motion-reduce:transition-none"
                    >
                        {label}
                    </a>
                ))}
            </nav>
        </header>
    )
}
