import { Journey } from "@/components/journey/Journey"

async function getRepoData() {
  try {
    const res = await fetch('https://api.github.com/repos/Pixelshot/portfolio/commits?per_page=1', {
      next: { revalidate: 10 } // Revalidate every 10 seconds for faster updates
    })

    console.log('GitHub API Status:', res.status)

    if (!res.ok) {
      console.error('GitHub API Error:', res.status, res.statusText)
      return null
    }

    const commits = await res.json()
    if (!commits || commits.length === 0) {
      console.error('No commits found')
      return null
    }

    const latestCommitDate = new Date(commits[0].commit.author.date)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - latestCommitDate.getTime())
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

    // Get total count from Link header
    const linkHeader = res.headers.get('link')
    let totalCommits = 1
    if (linkHeader) {
      const lastMatch = linkHeader.match(/&page=(\d+)>; rel="last"/)
      if (lastMatch) {
        totalCommits = parseInt(lastMatch[1])
      }
    }

    const result = {
      version: `1.${totalCommits}`,
      lastUpdated: diffDays === 0 ? "today" : `${diffDays} days ago`
    }

    console.log('Repo Data:', result)
    return result
  } catch (error) {
    console.error("Error fetching repo data:", error)
    return null
  }
}

export default async function Home() {
  const repoData = await getRepoData()
  const version = repoData?.version || "1.0"
  const lastUpdated = repoData?.lastUpdated || "recently"

  return <Journey version={version} lastUpdated={lastUpdated} />
}
