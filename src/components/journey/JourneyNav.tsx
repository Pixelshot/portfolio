import { STOPS } from "./chapters"

export function JourneyNav({ active }: { active: string }) {
    return (
        <header className="jr-nav">
            <a className="jr-home" href="#top">The Cyber Economist</a>
            <nav aria-label="Sections">
                {STOPS.map(({ id, label }) => (
                    <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}>{label}</a>
                ))}
            </nav>
        </header>
    )
}
