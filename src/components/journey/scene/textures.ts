import * as THREE from "three"
import { clamp, track, type Key } from "@/lib/math"
import { canvas, colorTexture, fill, fillDown, shaded, tiled } from "./canvas"
import { crater, fbm2, seeded } from "./noise"

/** Runs over every pixel of a square, with its place as -1..1 across and down too. */
function eachPixel(size: number, visit: (x: number, y: number, u: number, v: number) => void) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) visit(x, y, (x / size) * 2 - 1, (y / size) * 2 - 1)
}

/** How thick a puff is at each pixel: billows inside a ragged ball. */
function puffHeights(size: number) {
    const height = new Float32Array(size * size)
    eachPixel(size, (x, y, u, v) => {
        const warp = fbm2(u * 2.2 + 9, v * 2.2 + 4, 4) - 0.5
        const r = Math.hypot(u, v) + warp * 0.55
        const body = clamp(1 - r / 0.82)
        height[y * size + x] = Math.pow(body, 0.8) * (0.35 + 0.9 * fbm2(u * 2.6 + 3, v * 2.6 + 7, 6))
    })
    return height
}

/** A picture made of numbers, four for every pixel. */
function dataTexture(data: Uint8Array<ArrayBuffer>, size: number) {
    const texture = tiled(new THREE.DataTexture(data, size, size, THREE.RGBAFormat))
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = texture.needsUpdate = true
    return texture
}

/** One puff of cloud or smoke: surface normal in RG, billow detail in B, density in A. */
export function puffTexture() {
    const size = 256, height = puffHeights(size)
    const at = (x: number, y: number) => height[clamp(y, 0, size - 1) * size + clamp(x, 0, size - 1)]
    const slope = (rise: number) => (clamp(rise * 2.3, -1, 1) * 0.5 + 0.5) * 255
    const data = new Uint8Array(size * size * 4)
    eachPixel(size, (x, y, u, v) => {
        const edge = clamp((1 - Math.hypot(u, v)) * 5)
        const h = at(x, y), density = clamp(h * 1.75 - 0.1) * edge
        // Wide steps read the billows, not the grain, so the light stays soft.
        data.set([slope(at(x - 9, y) - at(x + 9, y)), slope(at(x, y - 9) - at(x, y + 9)), clamp(h * 1.3) * 255, density * density * (3 - 2 * density) * 255], (y * size + x) * 4)
    })
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    return texture
}

/** How bright the glow is from its middle, 0, to its edge, 1. */
const GLOW: Key[] = [[0, 1], [0.12, 0.62], [0.35, 0.18], [0.7, 0.035], [1, 0]]

/**
 * A soft round glow, for engine light and the sun. Made of numbers and never painted on a canvas: Safari changes a few pixels
 * of those to keep sites from recognizing visitors, and the fire is so much bigger that each one shows as a dark spot.
 */
export function glowTexture() {
    const size = 128, data = new Uint8Array(size * size * 4)
    eachPixel(size, (x, y, u, v) => data.set([255, 255, 255, Math.round(track(GLOW, Math.hypot(u, v)) * 255)], (y * size + x) * 4))
    return dataTexture(data, size)
}

type Hull = {
    seed: number
    /** How far up the soot from the engines reaches, 0..1. */
    soot: number
    size?: number
    stripe?: string
    rollMark?: { from: number; to: number }
    bands: readonly { from: number; to: number; color: string }[]
    label?: string
}
/** The three sheets of a hull's skin. Everything on them is laid out on a grid this wide and high. */
type Sheets = Record<"color" | "bump" | "rough", CanvasRenderingContext2D>
const GRID = 2048

/** One barrel plate: a faint tone shift, a weld seam along two of its edges and rivets beside them. */
function drawPlate({ color, bump }: Sheets, random: () => number, x: number, y: number, width: number, height: number) {
    fill(color, `rgba(${random() > 0.5 ? "255,255,255" : "90,96,110"},${random() * 0.07})`, x, y, width, height)
    // Ring seams read clearly; the seams along the hull stay faint.
    for (const [ctx, ring, long] of [[color, "rgba(40,44,54,.34)", "rgba(40,44,54,.13)"], [bump, "#2c2c2c", "#646464"]] as const) {
        fill(ctx, ring, x, y, width, 4)
        fill(ctx, long, x, y, 3, height)
    }
    for (let i = 10; i < width; i += 16) for (const row of [y + 10, y + height - 14]) fill(bump, "#b4b4b4", x + i, row, 4, 4)
}

function drawPlates(sheets: Sheets, random: () => number) {
    const rows = 7, cols = 4, width = GRID / cols, height = GRID / rows
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        // Twice, so a plate that runs off one side of the sheet comes back in on the other.
        for (const wrap of [0, -GRID]) drawPlate(sheets, random, (c + 0.12) * width + wrap, r * height, width, height)
    }
}

/** Painted bands, the dark side, the stripes. */
function drawPaint({ color, rough }: Sheets, { bands, rollMark, stripe }: Hull) {
    for (const band of bands) {
        const y = (1 - band.to) * GRID, height = (band.to - band.from) * GRID
        fill(color, band.color, 0, y, GRID, height)
        fill(rough, "rgb(0,120,0)", 0, y, GRID, height)
    }
    // As on real rockets: one dark side, so you can see the ship turning.
    if (rollMark) fill(color, "#181b22", rollMark.from * GRID, GRID * 0.13, (rollMark.to - rollMark.from) * GRID, GRID * 0.74)
    if (stripe) for (const x of [0, GRID / 2]) fill(color, stripe, x + GRID * 0.02, 0, GRID * 0.012, GRID)
}

/** Lettering that runs up the hull, once on each side. */
function drawLabel({ color }: Sheets, label: string) {
    for (const x of [GRID * 0.25, GRID * 0.75]) {
        color.save()
        color.translate(x, GRID * 0.5)
        color.rotate(-Math.PI / 2)
        // The hull is much taller than its girth, so squeeze the type along its length.
        color.scale(0.42, 1)
        color.fillStyle = "#14171f"
        color.font = "800 250px Inter, Helvetica, Arial, sans-serif"
        color.textAlign = "center"
        color.textBaseline = "middle"
        color.fillText(label, 0, 0)
        color.restore()
    }
}

/** Flight wear: streaks running down the hull and soot rising from the engines. */
function drawWear({ color }: Sheets, random: () => number, soot: number) {
    for (let i = 0; i < 260; i++) {
        const x = random() * GRID, y = random() * GRID, length = 60 + random() * 420
        fillDown(color, [[0, `rgba(60,56,52,${0.03 + random() * 0.07})`], [1, "rgba(60,56,52,0)"]], x, y, 2 + random() * 8, y + length)
    }
    if (!soot) return
    const top = GRID * (1 - soot)
    fill(color, shaded(color.createLinearGradient(0, GRID, 0, top), [[0, "rgba(22,19,18,.92)"], [0.35, "rgba(32,28,26,.55)"], [1, "rgba(32,28,26,0)"]]), 0, top, GRID, GRID * soot)
}

/** A blank sheet on the shared grid, however many pixels it really has. */
function sheet(width: number, height: number, base: string) {
    const { ctx } = canvas(width, height)
    ctx.scale(width / GRID, height / GRID)
    fill(ctx, base, 0, 0, GRID, GRID)
    return ctx
}

/** Painted, panelled skin that wraps a hull section: colour, bump and roughness sheets. */
export function hullTextures(hull: Hull) {
    const random = seeded(hull.seed), size = hull.size ?? GRID
    // The paint is kept sharp; the seams need half that, and the gloss only changes from band to band, so a sliver will do.
    const sheets: Sheets = { color: sheet(size, size, "#e9e8e4"), bump: sheet(size / 2, size / 2, "#808080"), rough: sheet(8, 256, "rgb(0,92,0)") }
    drawPlates(sheets, random)
    drawPaint(sheets, hull)
    if (hull.label) drawLabel(sheets, hull.label)
    drawWear(sheets, random, hull.soot)
    return { map: tiled(colorTexture(sheets.color.canvas)), bumpMap: tiled(new THREE.CanvasTexture(sheets.bump.canvas)), roughnessMap: tiled(new THREE.CanvasTexture(sheets.rough.canvas)) }
}

/** Fine vertical ribs, for the cooling channels on an engine bell. */
export function ribTexture(count: number) {
    const { el, ctx } = canvas(1024, 8), width = 1024 / count
    for (let i = 0; i < count; i++) {
        fill(ctx, shaded(ctx.createLinearGradient(i * width, 0, (i + 1) * width, 0), [[0, "#222"], [0.5, "#eee"], [1, "#222"]]), i * width, 0, width + 1, 8)
    }
    return tiled(new THREE.CanvasTexture(el))
}

/** Tiling mottled ground: `contrast` 0..1 around a mid grey. */
export function groundTexture(period: number, contrast: number, size = 512) {
    const data = new Uint8Array(size * size * 4)
    eachPixel(size, (x, y) => {
        const grey = 200 + (fbm2((x / size) * period, (y / size) * period, 6, period) - 0.5) * 255 * contrast
        data.set([grey, grey, grey, 255].map((value) => clamp(Math.round(value), 0, 255)), ((size - 1 - y) * size + x) * 4)
    })
    return dataTexture(data, size)
}

/** Adds something round to a height map that tiles. `rise` gives its height from the middle, 0, to its edge, 1, and a bit beyond. */
function stamp(height: Float32Array, size: number, radius: number, random: () => number, rise: (d: number) => number) {
    const left = random() * size, top = random() * size, reach = Math.ceil(radius * 1.8)
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
        const at = ((Math.floor(top + y) + size) % size) * size + ((Math.floor(left + x) + size) % size)
        height[at] += rise(Math.hypot(x, y) / radius) * radius
    }
}

/** Dust, pockmarks and loose stones, in pixels of height. */
function rubbleHeights(size: number) {
    const height = new Float32Array(size * size), random = seeded(7)
    eachPixel(size, (x, y) => {
        height[y * size + x] = (fbm2((x / size) * 10, (y / size) * 10, 6, 10) - 0.5) * 26
    })
    for (let i = 0; i < 170; i++) stamp(height, size, 3 + Math.pow(random(), 4) * 34, random, (d) => crater(d, { depth: 0.42, rim: 0.1, width: 0.2 }))
    for (let i = 0; i < 420; i++) stamp(height, size, 1.6 + Math.pow(random(), 5) * 9, random, (d) => Math.sqrt(Math.max(0, 1 - d * d)) * 0.8)
    return height
}

/** The bare surface of an asteroid, which tiles: its slope across and down in RG, and how light it is in B. */
export function rubbleTexture() {
    const size = 512, height = rubbleHeights(size), data = new Uint8Array(size * size * 4)
    const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]
    const slope = (rise: number) => (clamp(rise / 2, -1, 1) * 0.5 + 0.5) * 255
    eachPixel(size, (x, y) => {
        // Hollows are a little darker than what sticks out of them.
        const hollow = at(x, y) - (at(x - 7, y) + at(x + 7, y) + at(x, y - 7) + at(x, y + 7)) / 4
        data.set([slope(at(x + 1, y) - at(x - 1, y)), slope(at(x, y + 1) - at(x, y - 1)), clamp(0.72 + hollow * 0.07, 0.3, 1) * 255, 255], (y * size + x) * 4)
    })
    return dataTexture(data, size)
}
