import Image from "next/image"
import { portfolioData } from "@/lib/data"
import { LAST_OF_CLIMB } from "../chapters"
import { Chapter, Frame } from "../Frame"
import { Heading, Title } from "../Heading"
import { Statements } from "../Statements"

/** Keeps words like "trade-off" on one line: an invisible joiner after the hyphen. */
const unbroken = (text: string) => text.replace(/-(?=\w)/g, "-\u2060")

const { personal, experience, skills } = portfolioData
const EARLIEST_FIRST = [...experience].reverse()

function Pilot() {
    return (
        <>
            <h2 className="sr-only">About</h2>
            <div className="mb-[clamp(18px,3vh,30px)] flex items-center gap-[clamp(18px,8vw-32px,40px)] text-shadow-fire sideways:mb-3 [--text-title:clamp(26px,min(4.3vw,9vh),64px)]">
                {/* Tiny, and seen within seconds: fetched with the page. Left to the browser, it only starts on arrival. */}
                <Image
                    className="aspect-square h-auto w-[clamp(104px,min(11vw,20vh),160px)] rounded-full object-cover shadow-portrait sideways:w-16"
                    loading="eager" src="/journey/portrait.webp" alt="Portrait of The Cyber Economist" width={560} height={560} sizes="160px"
                />
                {/* Two short lines, so the name stays clear of the ship on a tablet and never breaks on a phone. */}
                <Title as="h3">{personal.pilot.split("\n").map((part) => <span key={part} className="block">{part} </span>)}</Title>
            </div>
            <div className="text-bio text-pretty unfolded:max-w-[57vw]">
                {personal.bio.split("\n").map((line) => <p key={line} className="not-first:mt-[.6em]">{unbroken(line)}</p>)}
            </div>
        </>
    )
}

/** The climb: who is flying, then the years so far in order, one per screen, and the skills on board. */
export function Background() {
    return (
        <Chapter id="background">
            <Frame index={0} layout="side"><Pilot /></Frame>
            {EARLIEST_FIRST.map(({ title, company, period, description }, i) => (
                <Frame key={title + company} index={i + 1} layout="side">
                    {i === 0 && <h2 className="sr-only">Experience</h2>}
                    <Heading above={period}>{title}</Heading>
                    <p className="mt-3 text-company font-semibold">{company}</p>
                    <Statements text={description} />
                </Frame>
            ))}
            <Frame index={EARLIEST_FIRST.length + 1} time={LAST_OF_CLIMB} layout="side">
                <Title as="h2">Tech stack</Title>
                <ul className="mt-5.5 flex flex-wrap gap-x-[.95em] gap-y-[.3em] text-skill unfolded:max-w-[57vw]">
                    {skills.map((skill) => <li key={skill}>{skill}</li>)}
                </ul>
            </Frame>
        </Chapter>
    )
}
