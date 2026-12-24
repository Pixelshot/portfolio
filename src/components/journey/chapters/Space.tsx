import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { portfolioData } from "@/lib/data"
import { laneOf } from "../course"
import { Chapter, Frame, range } from "../Frame"

type Project = { title: string; description: string; tags: string[]; link: string; linkLabel: string; galleryImages: string[] }

/** Screenshots take turns while their project holds the screen. */
function Gallery({ project, index }: { project: Project; index: number }) {
    const { galleryImages, title } = project
    const share = 0.52 / galleryImages.length
    return (
        <div className="jr-gallery">
            {galleryImages.map((src, i) => {
                const from = index + 0.24 + i * share
                const only = i === 0 ? "jr-shot-first" : i === galleryImages.length - 1 ? "jr-shot-last" : ""
                return (
                    <div key={src} className={`jr-shot ${only}`} {...range(from - 0.03, from + share + 0.06)}>
                        <Image src={src} alt={`${title}, screenshot ${i + 1} of ${galleryImages.length}`} fill sizes="(max-width: 900px) 92vw, 56vw" />
                    </div>
                )
            })}
        </div>
    )
}

/** The crossing: the page turns sideways and each project is a stop on the way to the Moon. */
export function Space() {
    const { featured, projects } = portfolioData
    const stops = [
        ...featured.map((project) => ({ kind: "Project", project })),
        ...projects.map((project) => ({ kind: "Contribution", project })),
    ]
    return (
        <Chapter id="space">
            <Frame index={0} layout="centre">
                <h2 className="jr-line">Projects</h2>
                <p className="jr-lede">A selection of engineering projects demonstrating full-stack capabilities, AI integration, and mobile development expertise.</p>
            </Frame>
            {stops.map(({ kind, project }, i) => (
                <Frame key={project.title} index={i + 1} layout="panel" motion="slide" lane={laneOf(i)}>
                    <Gallery project={project} index={i + 1} />
                    <div className="jr-brief">
                        <p className="jr-eyebrow">{kind}</p>
                        <h3 className="jr-title">{project.title}</h3>
                        <p className="jr-text">{project.description}</p>
                        <p className="jr-tags">{project.tags.join(", ")}</p>
                        <a className="jr-link" href={project.link} target="_blank" rel="noopener noreferrer">
                            {project.linkLabel}<ArrowUpRight aria-hidden="true" />
                        </a>
                    </div>
                </Frame>
            ))}
        </Chapter>
    )
}
