import { FileText } from "lucide-react"
import { portfolioData } from "@/lib/data"
import { ExternalLink } from "../ExternalLink"
import { LANDING } from "../chapters"
import { Chapter, Frame } from "../Frame"
import { Line } from "../Heading"
import { LocalTime } from "../LocalTime"

const { socials, resume } = portfolioData.personal
const CONTACTS = [...socials, { name: "Resume", url: resume, icon: FileText }]

function Contacts() {
    return (
        <ul className="mt-[clamp(16px,3vh,30px)] grid text-contact font-semibold phone:grid-cols-[1fr_1fr] sideways:grid-cols-[auto_auto] sideways:justify-start sideways:gap-x-7">
            {CONTACTS.map(({ name, url, icon: Icon }) => (
                <li key={name}>
                    <ExternalLink className="inline-flex items-center gap-3.5 py-[9px] transition-colors duration-200 hover:text-sunrise motion-reduce:transition-none" href={url}>
                        <Icon className="size-[.95em]" aria-hidden="true" />{name}
                    </ExternalLink>
                </li>
            ))}
        </ul>
    )
}

/** Touchdown: the descent has the screen to itself, then the contact details on the surface. */
export function Moon() {
    return (
        <Chapter id="moon">
            <Frame index={1} time={LANDING} layout="side" motion="last">
                <Line as="h2">Contact</Line>
                <Contacts />
                <footer className="mt-[clamp(16px,3vh,32px)] text-note leading-[1.7] text-soft">
                    <LocalTime />
                    <p>© {new Date().getFullYear()} Pixelshot. <ExternalLink className="underline underline-offset-3" href="https://github.com/Pixelshot/portfolio">Link to Repository</ExternalLink></p>
                </footer>
            </Frame>
        </Chapter>
    )
}
