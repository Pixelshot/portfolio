import { portfolioData } from "@/lib/data"
import { Chapter, Frame } from "../Frame"

/** The first line waits for the count to finish and comes in with the fire. */
const AFTER_ZERO = [0.05, 1.15] as const

/** The last line introduces the pilot, so it holds for two frames. */
const LONGER = [-0.2, 2.2] as const

/** On the pad, ignition, lift-off: the name, then the headline, one line per screen. */
export function Launch({ version, lastUpdated }: { version: string; lastUpdated: string }) {
    const { name, headline } = portfolioData.personal
    return (
        <Chapter id="launch">
            <Frame index={0} layout="low" motion="first">
                <h1 className="jr-name">{name}</h1>
                <div className="jr-actions">
                    <a className="jr-button" href="/resume.pdf" target="_blank" rel="noopener noreferrer">View Resume</a>
                    <p className="jr-stamp">v{version}<br />Updated {lastUpdated}</p>
                </div>
            </Frame>
            {headline.map((line, i) => (
                <Frame key={line} index={i + 1} layout="lower" span={i === 0 ? AFTER_ZERO : i === headline.length - 1 ? LONGER : undefined}>
                    <p className="jr-line">{line}</p>
                </Frame>
            ))}
        </Chapter>
    )
}
