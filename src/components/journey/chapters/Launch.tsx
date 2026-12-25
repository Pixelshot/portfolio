import { portfolioData } from "@/lib/data"
import { ExternalLink } from "../ExternalLink"
import { Chapter, Frame } from "../Frame"
import { Line } from "../Heading"

/** The first line waits for the count to finish and comes in with the fire. */
const AFTER_ZERO = [0.05, 1.15] as const

/** The last line introduces the pilot, so it holds for two frames. */
const LONGER = [-0.2, 2.2] as const

const { name, headline, resume } = portfolioData.personal

const spanOf = (line: number) => {
    if (line === 0) return AFTER_ZERO
    return line === headline.length - 1 ? LONGER : undefined
}

/** On the pad, ignition, lift-off: the name, then the headline, one line per screen. */
export function Launch({ version, lastUpdated }: { version: string; lastUpdated: string }) {
    return (
        <Chapter id="launch">
            <Frame index={0} layout="low" motion="first">
                <h1 className="max-w-[6.4em] text-name text-balance">{name}</h1>
                <div className="mt-[clamp(20px,3.4vh,36px)] flex items-center gap-5.5">
                    <ExternalLink className="rounded-full bg-ink px-6.5 py-3.5 font-semibold text-[#0b0e16] transition-colors duration-200 hover:bg-sunrise motion-reduce:transition-none" href={resume}>View Resume</ExternalLink>
                    <p className="text-note leading-[1.45] text-soft">v{version}<br />Updated {lastUpdated}</p>
                </div>
            </Frame>
            {headline.map((line, i) => (
                <Frame key={line} index={i + 1} layout="lower" span={spanOf(i)}>
                    <Line as="p" className="text-shadow-fire">{line}</Line>
                </Frame>
            ))}
        </Chapter>
    )
}
