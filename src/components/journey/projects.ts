import { portfolioData } from "@/lib/data"

export type Project = {
    title: string
    description: string
    tags: string[]
    galleryImages: string[]
    /** Its screenshots take a second longer to change. */
    slowShots?: boolean
    /** Shown above the title in place of "Project", for work that is not out yet: "In Development". */
    stage?: string
    /** Leave both out when there is nothing to visit yet, and the card has no button. */
    link?: string
    linkLabel?: string
}

const featured: Project[] = portfolioData.featured
const contributions: Project[] = portfolioData.projects

/** Every stop of the crossing, in order. Add an entry to `featured` or `projects` in the data and the rest follows. */
export const PROJECTS = [
    ...featured.map((project) => ({ kind: project.stage ?? "Project", project })),
    ...contributions.map((project) => ({ kind: project.stage ?? "Contribution", project })),
]
/** Which of them is the first contribution. */
export const FIRST_CONTRIBUTION = featured.length
