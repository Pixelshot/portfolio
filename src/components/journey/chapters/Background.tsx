import Image from "next/image"
import { portfolioData } from "@/lib/data"
import { Chapter, Frame } from "../Frame"
import { Statements } from "../Statements"

/** The climb: who is flying, then the years so far in order, one per screen, and the skills on board. */
export function Background() {
    const { personal, experience, skills } = portfolioData
    const earliestFirst = [...experience].reverse()
    return (
        <Chapter id="background">
            <Frame index={0} layout="side">
                {/* Tiny, and seen within seconds: fetched with the page. Left to the browser, it only starts on arrival. */}
                <Image className="jr-portrait" loading="eager" src="/journey/portrait.webp" alt="Portrait of The Cyber Economist" width={560} height={560} sizes="160px" />
                <h2 className="sr-only">Experience</h2>
                {personal.bio.split("\n").map((line) => <p key={line} className="jr-bio">{line}</p>)}
            </Frame>
            {earliestFirst.map((job, i) => (
                <Frame key={job.title + job.company} index={i + 1} layout="side">
                    <p className="jr-eyebrow">{job.period}</p>
                    <h3 className="jr-title">{job.title}</h3>
                    <p className="jr-company">{job.company}</p>
                    <Statements text={job.description} />
                </Frame>
            ))}
            <Frame index={earliestFirst.length + 1} layout="side">
                <h2 className="jr-title">Tech stack</h2>
                <ul className="jr-skills">
                    {skills.map((skill) => <li key={skill}>{skill}</li>)}
                </ul>
            </Frame>
        </Chapter>
    )
}
