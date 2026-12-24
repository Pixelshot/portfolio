import * as THREE from "three"
import { clamp } from "@/lib/math"
import { fbm2, seeded } from "./noise"

function canvas(width: number, height: number) {
    const el = document.createElement("canvas")
    el.width = width
    el.height = height
    return { el, ctx: el.getContext("2d")! }
}

function toTexture(el: HTMLCanvasElement, color: boolean) {
    const texture = new THREE.CanvasTexture(el)
    if (color) texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
}

/** Per-pixel fill for a data texture: `paint` returns RGBA bytes. */
function pixels(size: number, paint: (x: number, y: number) => readonly [number, number, number, number]) {
    const { el, ctx } = canvas(size, size)
    const image = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) image.data.set(paint(x, y), (y * size + x) * 4)
    ctx.putImageData(image, 0, 0)
    return el
}

/** One puff of cloud or smoke: surface normal in RG, billow detail in B, density in A. */
export function puffTexture() {
    const size = 256, height = new Float32Array(size * size)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x / size) * 2 - 1, v = (y / size) * 2 - 1
        const warp = fbm2(u * 2.2 + 9, v * 2.2 + 4, 4) - 0.5
        const r = Math.hypot(u, v) + warp * 0.55
        const body = clamp(1 - r / 0.82)
        height[y * size + x] = Math.pow(body, 0.8) * (0.35 + 0.9 * fbm2(u * 2.6 + 3, v * 2.6 + 7, 6))
    }
    const at = (x: number, y: number) => height[clamp(y, 0, size - 1) * size + clamp(x, 0, size - 1)]
    const data = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        // Wide steps read the billows, not the grain, so the light stays soft.
        const nx = (at(x - 9, y) - at(x + 9, y)) * 2.3, ny = (at(x, y - 9) - at(x, y + 9)) * 2.3
        const edge = clamp((1 - Math.hypot((x / size) * 2 - 1, (y / size) * 2 - 1)) * 5)
        const h = at(x, y), density = clamp(h * 1.75 - 0.1) * edge
        data.set([(clamp(nx, -1, 1) * 0.5 + 0.5) * 255, (clamp(ny, -1, 1) * 0.5 + 0.5) * 255, clamp(h * 1.3) * 255, density * density * (3 - 2 * density) * 255], (y * size + x) * 4)
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    return texture
}

/** A soft round glow, for engine light and the sun. */
export function glowTexture() {
    const { el, ctx } = canvas(128, 128)
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, "rgba(255,255,255,1)")
    g.addColorStop(0.12, "rgba(255,255,255,.62)")
    g.addColorStop(0.35, "rgba(255,255,255,.18)")
    g.addColorStop(0.7, "rgba(255,255,255,.035)")
    g.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return toTexture(el, false)
}

/** Painted, panelled skin that wraps a hull section: colour, bump and roughness sheets. */
export function hullTextures(options: { seed: number; soot: number; size?: number; stripe?: string; rollMark?: { from: number; to: number }; bands: readonly { from: number; to: number; color: string }[]; label?: string }) {
    const w = 2048, h = 2048
    const random = seeded(options.seed)
    // Everything is laid out on a 2048 grid. The paint is kept sharp; the seams need half that, and
    // the gloss only changes from band to band, so a sliver will do.
    const size = options.size ?? 2048
    const color = canvas(size, size), bump = canvas(size / 2, size / 2), rough = canvas(8, 256)
    for (const { el, ctx } of [color, bump, rough]) ctx.scale(el.width / w, el.height / h)
    color.ctx.fillStyle = "#e9e8e4"
    color.ctx.fillRect(0, 0, w, h)
    bump.ctx.fillStyle = "#808080"
    bump.ctx.fillRect(0, 0, w, h)
    rough.ctx.fillStyle = "rgb(0,92,0)"
    rough.ctx.fillRect(0, 0, w, h)

    // Barrel sections: faint tone shifts, a weld seam around each and rivets beside it.
    const rows = 7, cols = 4
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = (c + 0.12) * (w / cols), y = r * (h / rows), pw = w / cols, ph = h / rows
        for (const ox of [0, -w]) {
            color.ctx.fillStyle = `rgba(${random() > 0.5 ? "255,255,255" : "90,96,110"},${random() * 0.07})`
            color.ctx.fillRect(x + ox, y, pw, ph)
            // Ring seams read clearly; the seams along the hull stay faint.
            for (const [ctx, ring, long] of [[color.ctx, "rgba(40,44,54,.34)", "rgba(40,44,54,.13)"], [bump.ctx, "#2c2c2c", "#646464"]] as const) {
                ctx.fillStyle = ring
                ctx.fillRect(x + ox, y, pw, 4)
                ctx.fillStyle = long
                ctx.fillRect(x + ox, y, 3, ph)
            }
            bump.ctx.fillStyle = "#b4b4b4"
            for (let i = 10; i < pw; i += 16) {
                bump.ctx.fillRect(x + ox + i, y + 10, 4, 4)
                bump.ctx.fillRect(x + ox + i, y + ph - 14, 4, 4)
            }
        }
    }
    for (const band of options.bands) {
        const y = (1 - band.to) * h, bh = (band.to - band.from) * h
        color.ctx.fillStyle = band.color
        color.ctx.fillRect(0, y, w, bh)
        rough.ctx.fillStyle = "rgb(0,120,0)"
        rough.ctx.fillRect(0, y, w, bh)
    }
    if (options.rollMark) {
        // As on real rockets: one dark side, so you can see the ship turning.
        const { from, to } = options.rollMark
        color.ctx.fillStyle = "#181b22"
        color.ctx.fillRect(from * w, h * 0.13, (to - from) * w, h * 0.74)
    }
    if (options.stripe) {
        color.ctx.fillStyle = options.stripe
        for (const x of [0, w / 2]) color.ctx.fillRect(x + w * 0.02, 0, w * 0.012, h)
    }
    if (options.label) {
        // Lettering runs up the hull, once on each side.
        for (const x of [w * 0.25, w * 0.75]) {
            color.ctx.save()
            color.ctx.translate(x, h * 0.5)
            color.ctx.rotate(-Math.PI / 2)
            // The hull is much taller than its girth, so squeeze the type along its length.
            color.ctx.scale(0.42, 1)
            color.ctx.fillStyle = "#14171f"
            color.ctx.font = "800 250px Inter, Helvetica, Arial, sans-serif"
            color.ctx.textAlign = "center"
            color.ctx.textBaseline = "middle"
            color.ctx.fillText(options.label, 0, 0)
            color.ctx.restore()
        }
    }
    // Flight wear: streaks running down the hull and soot rising from the engines.
    for (let i = 0; i < 260; i++) {
        const x = random() * w, y = random() * h, len = 60 + random() * 420
        const g = color.ctx.createLinearGradient(0, y, 0, y + len)
        g.addColorStop(0, `rgba(60,56,52,${0.03 + random() * 0.07})`)
        g.addColorStop(1, "rgba(60,56,52,0)")
        color.ctx.fillStyle = g
        color.ctx.fillRect(x, y, 2 + random() * 8, len)
    }
    if (options.soot > 0) {
        const g = color.ctx.createLinearGradient(0, h, 0, h * (1 - options.soot))
        g.addColorStop(0, "rgba(22,19,18,.92)")
        g.addColorStop(0.35, "rgba(32,28,26,.55)")
        g.addColorStop(1, "rgba(32,28,26,0)")
        color.ctx.fillStyle = g
        color.ctx.fillRect(0, h * (1 - options.soot), w, h * options.soot)
    }
    return { map: toTexture(color.el, true), bumpMap: toTexture(bump.el, false), roughnessMap: toTexture(rough.el, false) }
}

/** Fine vertical ribs, for the cooling channels on an engine bell. */
export function ribTexture(count: number) {
    const { el, ctx } = canvas(1024, 8)
    for (let i = 0; i < count; i++) {
        const w = 1024 / count, g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0)
        g.addColorStop(0, "#222")
        g.addColorStop(0.5, "#eee")
        g.addColorStop(1, "#222")
        ctx.fillStyle = g
        ctx.fillRect(i * w, 0, w + 1, 8)
    }
    return toTexture(el, false)
}

/** Tiling mottled ground: `contrast` 0..1 around a mid grey. */
export function groundTexture(period: number, contrast: number, size = 512) {
    const texture = toTexture(pixels(size, (x, y) => {
        const n = fbm2((x / size) * period, (y / size) * period, 6, period)
        const v = 200 + (n - 0.5) * 255 * contrast
        return [v, v, v, 255]
    }), false)
    return texture
}
