import type { ComponentProps } from "react"

/** A link to another site or a file, in a new tab. An address like `mailto:` opens where it is. */
export function ExternalLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
    return <a href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" {...props} />
}
