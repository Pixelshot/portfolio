import { portfolioData } from "@/lib/data"
import { ExternalLink } from "../ExternalLink"
import { Chapter, Frame } from "../Frame"
import { Line } from "../Heading"
import { PlayLabel, type Play } from "../PlayButton"

/** The first line waits for the count to finish and comes in with the fire. */
const AFTER_ZERO = [0.05, 1.15] as const

/** The last line introduces the pilot, so it holds for two frames. */
const LONGER = [-0.2, 2.2] as const

const { name, headline, resume } = portfolioData.personal

const spanOf = (line: number) => {
    if (line === 0) return AFTER_ZERO
    return line === headline.length - 1 ? LONGER : undefined
}

const PILL = "inline-flex items-center gap-2 rounded-full border px-6.5 py-3.5 font-semibold whitespace-nowrap transition-colors duration-200 motion-reduce:transition-none phone:px-5 phone:py-2.5 max-[350px]:px-3.5 max-[350px]:text-[13px]"

/** With reduced motion there is no flight to play. */
function Start({ play: { playing, onClick } }: { play: Play }) {
    return (
        <div className="mt-[clamp(18px,3.4vh,36px)] flex items-center gap-3 phone:mt-4 max-[350px]:gap-2">
            <button className={`${PILL} cursor-pointer touch-none border-ink bg-ink text-[#0b0e16] hover:border-sunrise hover:bg-sunrise motion-reduce:hidden`} type="button" data-play onClick={onClick}>
                <PlayLabel playing={playing} idle="Play the flight" />
            </button>
            <ExternalLink className={`${PILL} border-ink/45 bg-space/35 hover:border-sunrise hover:text-sunrise`} href={resume}>View Resume</ExternalLink>
        </div>
    )
}

/** On the pad, ignition, lift-off: the name, then the headline, one line per screen. */
export function Launch({ version, lastUpdated, play }: { version: string; lastUpdated: string; play: Play }) {
    return (
        <Chapter id="launch">
            <Frame index={0} layout="low" motion="first">
                <h1 className="max-w-[6.4em] text-name text-balance">{name}</h1>
                <Start play={play} />
                <p className="mt-3.5 flex flex-wrap gap-x-6 text-note leading-[1.45] text-soft phone:mt-2.5">
                    <span className="text-ink motion-reduce:hidden">Or scroll to fly it yourself</span>
                    <span>v{version}, updated {lastUpdated}</span>
                </p>
            </Frame>
            {headline.map((line, i) => (
                <Frame key={line} index={i + 1} layout="lower" span={spanOf(i)}>
                    <Line as="p" className="text-shadow-fire">{line}</Line>
                </Frame>
            ))}
        </Chapter>
    )
}
