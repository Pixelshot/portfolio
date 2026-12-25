import type { ReactNode } from "react"

/** A small line that says what this is, over its title. */
export function Heading({ above, children }: { above: string; children: ReactNode }) {
    return (
        <>
            <p className="mb-2.5 text-lede font-semibold text-sunrise">{above}</p>
            <Title as="h3">{children}</Title>
        </>
    )
}

/** On an unfolded phone, titles beside the ship keep clear of it. */
export function Title({ as: Tag, children }: { as: "h2" | "h3"; children: ReactNode }) {
    return <Tag className="text-title text-balance unfolded:in-[.jr-side]:max-w-[57vw]">{children}</Tag>
}

/** One big line that has the screen to itself. */
export function Line({ as: Tag, className = "", children }: { as: "h2" | "p"; className?: string; children: ReactNode }) {
    return <Tag className={`text-line text-balance ${className}`}>{children}</Tag>
}
