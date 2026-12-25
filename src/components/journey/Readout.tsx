import type { Ref } from "react"

/** What the flight computer shows, in the corner. The 3D view fills it in as it flies: see `showReading`. */
export function Readout({ ref }: { ref: Ref<HTMLParagraphElement> }) {
    return (
        // Only while there is motion. With reduced motion the words scroll through this corner, and it would sit on top of them.
        <p
            className="pointer-events-none fixed right-(--edge) bottom-[calc(22px+env(safe-area-inset-bottom))] z-9 hidden justify-items-end gap-0.5 font-mono text-[13px] text-soft tabular-nums text-shadow-readout phone:bottom-[calc(14px+env(safe-area-inset-bottom))] phone:left-(--edge) phone:items-baseline phone:justify-between motion-safe:grid motion-safe:phone:flex"
            ref={ref} aria-hidden="true"
        >
            <span>Launch pad</span>
            <span className="text-[19px] text-ink phone:text-[15px]">Ready</span>
        </p>
    )
}

export function showReading(el: HTMLParagraphElement, { label, value }: { label: string; value: string }) {
    for (const [i, text] of [label, value].entries()) if (el.children[i].textContent !== text) el.children[i].textContent = text
}
