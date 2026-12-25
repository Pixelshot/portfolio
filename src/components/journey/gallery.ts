import { shotAt } from "./pace"

/** A project's screenshots. They change with the scroll, like everything else on the card: see `SHOTS` in pace.ts for how much it takes. */

/** How many frames ahead its pictures are fetched. The browser itself waits until they are nearly on screen. */
const AHEAD = 5

/** Runs one project's gallery. The styles turn `--shot` into which screenshot shows, and how far the change is. */
export function createGallery(root: HTMLElement) {
    let shown = "", fetched = false
    const fetchAll = () => {
        fetched = true
        for (const image of root.querySelectorAll("img")) image.loading = "eager"
    }
    /** `scrolled` counts from the moment the card starts to come in. */
    return (scrolled: number) => {
        if (!fetched && scrolled > -AHEAD) fetchAll()
        const shot = shotAt(scrolled, root.children.length).toFixed(4)
        if (shot !== shown) root.style.setProperty("--shot", shown = shot)
    }
}
