// Compares what is visible in two versions of a page, at many screen sizes: every text, picture, icon, link and field.
// Pairs them by their text, so extra or fewer wrappers do not matter. It changes nothing.
//
//   node compare-pages.mjs <old address> <new address> [--sizes 1440x900,390x844] [--ignore ".clock,#ad"] [--stops 7] [--reduced] [--no-canvas]
//
// --ignore  elements whose text and place differ on purpose
// --stops   how many places along the page to look at
// --reduced asks for reduced motion
// --no-canvas  leaves canvases empty: 3D without a graphics card is very slow
import { createRequire } from "node:module"
import { parseArgs } from "node:util"

const { chromium } = createRequire(import.meta.url)("playwright")

const { values, positionals: [before, after] } = parseArgs({
    allowPositionals: true,
    options: {
        sizes: { type: "string", default: "1920x1080,1440x900,1024x768,1024x1366,820x1180,890x545,844x390,667x375,430x932,390x844" },
        ignore: { type: "string", default: "" },
        stops: { type: "string", default: "7" },
        reduced: { type: "boolean", default: false },
        "no-canvas": { type: "boolean", default: false },
    },
})
if (!after) {
    console.error("Give two addresses: the old version, then the new one.")
    process.exit(2)
}

const STYLES = [
    "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "color", "textShadow", "textAlign", "textDecorationLine",
    "display", "visibility", "opacity", "pointerEvents", "backgroundColor", "backgroundImage", "borderRadius", "boxShadow", "filter", "objectFit",
]
const SETTLE = 350

/** Runs in the page: what each visible thing looks like and where it is, by name. */
function readThings({ styles, ignore }) {
    const ownText = (el) => [...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.data.trim()).join(" ").trim()
    const label = (el) => el.getAttribute("alt") ?? (ownText(el) || (el.matches("a, button, input, select, textarea, img, svg, video") ? el.textContent.trim() : null))
    // Two ways to write the same look: a full circle, and the empty shadows that Tailwind adds.
    const plain = (value) => value.replace(/^(50%|\d{3,}px|[\d.]+e\+\d+px)$/, "round").replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, "").replace(/, $/, "") || "none"
    const counts = {}, things = {}
    for (const el of document.body.querySelectorAll("*:not(script, style, svg *)")) {
        const text = label(el)
        if (text === null || (ignore && el.closest(ignore))) continue
        const name = `${el.tagName.toLowerCase()} "${text.slice(0, 30)}"`, count = counts[name] = (counts[name] ?? 0) + 1
        const { x, y, width, height } = el.getBoundingClientRect(), computed = getComputedStyle(el)
        things[count > 1 ? `${name} (${count})` : name] = { box: [x, y, width, height], look: Object.fromEntries(styles.map((key) => [key, plain(computed[key])])) }
    }
    return things
}

/** Runs in the page: scrolls to a share of the way down and ends every animation that runs on time. */
async function goTo({ share, settle }) {
    window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * share, behavior: "instant" })
    await new Promise((done) => setTimeout(done, settle))
    for (const animation of document.getAnimations()) {
        if (animation.timeline instanceof DocumentTimeline && animation.effect.getComputedTiming().endTime < Infinity) animation.finish()
    }
}

/** Everything seen at each stop on the way down the page. */
async function readPage(browser, address, [width, height]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: values.reduced ? "reduce" : "no-preference" })
    if (values["no-canvas"]) await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
    await page.goto(address, { waitUntil: "load" })
    await page.evaluate(() => document.fonts.ready)
    const count = Number(values.stops), stops = []
    for (let i = 0; i < count; i++) {
        await page.evaluate(goTo, { share: count > 1 ? i / (count - 1) : 0, settle: SETTLE })
        stops.push(await page.evaluate(readThings, { styles: STYLES, ignore: values.ignore }))
    }
    await page.close()
    return stops
}

/** Half a pixel of rounding is not a difference. */
const moved = (a, b) => a.some((value, i) => Math.abs(value - b[i]) > 0.5)

function* differences(name, a, b) {
    if (!a || !b) return yield `${name} is ${a ? "gone" : "new"}`
    if (moved(a.box, b.box)) yield `${name} place: ${a.box.map(Math.round)} is now ${b.box.map(Math.round)}`
    for (const key of STYLES) if (a.look[key] !== b.look[key]) yield `${name} ${key}: ${a.look[key]} is now ${b.look[key]}`
}

async function compare(browser, size) {
    const [old, fresh] = await Promise.all([before, after].map((address) => readPage(browser, address, size.split("x").map(Number))))
    const found = new Set(), names = new Set()
    old.forEach((things, stop) => {
        for (const name of new Set([...Object.keys(things), ...Object.keys(fresh[stop])])) {
            names.add(name)
            for (const line of differences(name, things[name], fresh[stop][name])) found.add(line)
        }
    })
    return { size, count: names.size, found: [...found] }
}

/** A page caught in the middle of a repaint can look different once. Only what differs twice counts. */
async function compareTwice(browser, size) {
    const first = await compare(browser, size)
    if (!first.found.length) return first
    const again = new Set((await compare(browser, size)).found)
    return { ...first, found: first.found.filter((line) => again.has(line)) }
}

const browser = await chromium.launch()
const results = []
const waiting = values.sizes.split(",")
// Three sizes at a time: quick, and light enough to keep the timing honest.
await Promise.all([1, 2, 3].map(async () => {
    while (waiting.length) results.push(await compareTwice(browser, waiting.shift()))
}))
await browser.close()
for (const { size, count, found } of results) {
    console.log(`${size}: ${count} things on the page, ${found.length} differences`)
    for (const line of found.slice(0, 8)) console.log(`    ${line.slice(0, 220)}`)
}
process.exitCode = results.some(({ found }) => found.length) ? 1 : 0
