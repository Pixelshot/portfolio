import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { laneOf } from "../course"
import { ExternalLink } from "../ExternalLink"
import { Chapter, Frame } from "../Frame"
import { Heading, Line } from "../Heading"
import { CARDS, TITLE } from "../pace"
import { PROJECTS, type Project } from "../projects"
import { Statements } from "../Statements"

/** Screenshots take turns while their project holds the screen: see gallery.ts. */
function Gallery({ title, images }: { title: string; images: string[] }) {
    return (
        <div className="jr-gallery">
            {images.map((src, i) => (
                <div key={src} className="jr-shot" data-shot={i === 0 ? "on" : ""}>
                    <Image className="object-contain drop-shadow-screenshot" src={src} alt={`${title}, screenshot ${i + 1} of ${images.length}`} fill sizes="(max-width: 900px) 92vw, 56vw" />
                </div>
            ))}
        </div>
    )
}

function Brief({ kind, project: { title, description, tags, link, linkLabel = "Visit Website" } }: { kind: string; project: Project }) {
    return (
        <div className="jr-brief relative">
            <Heading above={kind}>{title}</Heading>
            <Statements text={description} />
            <p className="mt-3.5 max-w-[48ch] text-note leading-[1.6] text-soft sideways:hidden">{tags.join(", ")}</p>
            {link && (
                <ExternalLink className="group mt-4.5 inline-flex items-center gap-1.5 py-2 font-semibold text-sunrise" href={link}>
                    {linkLabel}<ArrowUpRight className="size-4.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </ExternalLink>
            )}
        </div>
    )
}

/** The title waits until the ship has tipped over, which happens right behind it. */
const ONCE_LEVEL = [0.03, 1.17] as const

/** The crossing: the page turns sideways and each project is a stop on the way to the Moon. */
export function Space() {
    return (
        <Chapter id="space">
            <Frame index={0} time={TITLE} layout="centre" span={ONCE_LEVEL}>
                <Line as="h2">Projects</Line>
                <p className="mx-auto mt-5.5 max-w-[40ch] text-lede leading-normal text-balance text-soft">Engineering work across full-stack, AI and mobile development.</p>
            </Frame>
            {PROJECTS.map(({ kind, project }, i) => (
                <Frame key={project.title} index={i + 1} time={CARDS[i]} layout="panel" motion="slide" lane={laneOf(i)}>
                    <Gallery title={project.title} images={project.galleryImages} />
                    <Brief kind={kind} project={project} />
                </Frame>
            ))}
        </Chapter>
    )
}
