import { Journey } from "@/components/journey/Journey"
import { getRelease } from "@/lib/repo"

export default async function Home() {
  return <Journey {...await getRelease()} />
}
