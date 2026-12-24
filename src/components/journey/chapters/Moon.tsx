import { FileText } from "lucide-react"
import { portfolioData } from "@/lib/data"
import { Chapter, Frame } from "../Frame"
import { LocalTime } from "../LocalTime"

// The address in data.ts is still a placeholder; the email link appears once a real one is set.
const isPlaceholder = (url: string) => url.endsWith("@example.com")

/** Touchdown: the descent has the screen to itself, then the contact details on the surface. */
export function Moon() {
    // Later entries correct earlier ones with the same name.
    const socials = [...new Map(portfolioData.personal.socials.map((social) => [social.name, social])).values()]
        .filter((social) => !isPlaceholder(social.url))
    return (
        <Chapter id="moon">
            <Frame index={1} layout="side" motion="last">
                <h2 className="jr-line">Contact</h2>
                <ul className="jr-contacts">
                    {socials.map(({ name, url, icon: Icon }) => (
                        <li key={name}>
                            <a href={url} target={url.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"><Icon aria-hidden="true" />{name}</a>
                        </li>
                    ))}
                    <li><a href="/resume.pdf" target="_blank" rel="noopener noreferrer"><FileText aria-hidden="true" />Resume</a></li>
                </ul>
                <footer className="jr-foot">
                    <LocalTime />
                    <p>© {new Date().getFullYear()} Pixelshot. <a href="https://github.com/Pixelshot/portfolio" target="_blank" rel="noopener noreferrer">Link to Repository</a></p>
                </footer>
            </Frame>
        </Chapter>
    )
}
