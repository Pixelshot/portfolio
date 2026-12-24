import type { CSSProperties } from "react"
import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { laneOf } from "../course"
import { PROJECTS } from "../chapters"
import { Chapter, Frame } from "../Frame"
import { TURN } from "../gallery"
import { Statements } from "../Statements"

type Project = { title: string; description: string; tags: string[]; link: string; linkLabel: string; galleryImages: string[] }

/** Screenshots take turns while their project holds the screen: see gallery.ts. */
function Gallery({ project }: { project: Project }) {
    const { galleryImages, title } = project
    return (
        <div className="jr-gallery" style={{ "--turn": `${TURN}ms` } as CSSProperties}>
            {galleryImages.map((src, i) => (
                <div key={src} className="jr-shot" data-shot={i === 0 ? "on" : ""}>
                    <Image src={src} alt={`${title}, screenshot ${i + 1} of ${galleryImages.length}`} fill sizes="(max-width: 900px) 92vw, 56vw" />
                </div>
            ))}
        </div>
    )
}

/** The crossing: the page turns sideways and each project is a stop on the way to the Moon. */
export function Space() {
    return (
        <Chapter id="space">
            <Frame index={0} layout="centre">
                <h2 className="jr-line">Projects</h2>
                <p className="jr-lede">Engineering work across full-stack, AI and mobile development.</p>
            </Frame>
            {PROJECTS.map(({ kind, project }, i) => (
                <Frame key={project.title} index={i + 1} layout="panel" motion="slide" lane={laneOf(i)}>
                    <Gallery project={project} />
                    <div className="jr-brief">
                        <p className="jr-eyebrow">{kind}</p>
                        <h3 className="jr-title">{project.title}</h3>
                        <Statements text={project.description} />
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
