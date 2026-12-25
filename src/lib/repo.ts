const COMMITS = "https://api.github.com/repos/Pixelshot/portfolio/commits?per_page=1"
const DAY = 24 * 60 * 60 * 1000

/** "today", "yesterday" or "3 days ago". */
function daysAgo(date: Date) {
    const days = Math.floor(Math.abs(Date.now() - date.getTime()) / DAY)
    return new Intl.RelativeTimeFormat("en-US", { numeric: "auto" }).format(-days, "day")
}

/** With one commit per page, the number of the last page is the number of commits. GitHub leaves the link out when there is only one. */
function countCommits(headers: Headers) {
    const last = headers.get("link")?.match(/&page=(\d+)>; rel="last"/)
    return last ? Number(last[1]) : 1
}

/** The site's version and when it last changed, from its public repository. */
export async function getRelease() {
    try {
        const response = await fetch(COMMITS, { next: { revalidate: 10 } })
        if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
        const [latest] = await response.json()
        return { version: `1.${countCommits(response.headers)}`, lastUpdated: daysAgo(new Date(latest.commit.author.date)) }
    } catch (error) {
        console.error("Could not read the repository:", error)
        return { version: "1.0", lastUpdated: "recently" }
    }
}
