import * as THREE from "three"
import { canvas, fill, fillDown, fillSpot, mirrorOf } from "./canvas"
import { fbm2 } from "./noise"

const WIDTH = 1024, HEIGHT = 512

/** From a direction in the world to a point on the wrapped picture. */
const spot = (x: number, y: number, z: number) => [(Math.atan2(z, x) / (Math.PI * 2) + 0.5) * WIDTH, (0.5 - Math.asin(y) / Math.PI) * HEIGHT] as const

/** Ridges on the skyline. */
function drawRidges(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#a39c92"
    ctx.beginPath()
    ctx.moveTo(0, 262)
    for (let x = 0; x <= WIDTH; x += 8) ctx.lineTo(x, 256 - Math.pow(fbm2(x / 128, 3, 4, 8), 2) * 46)
    ctx.lineTo(WIDTH, 262)
    ctx.fill()
}

/** A scatter of boulders with long shadows. */
function drawBoulders(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < 26; i++) {
        const x = (i * 397) % WIDTH, y = 262 + ((i * 211) % 60), r = 1 + ((y - 256) / 60) * ((i * 53) % 4)
        fill(ctx, "#2e2c2a", x, y, r * 4, r * 0.8)
        ctx.fillStyle = "#c4bdb2"
        ctx.beginPath()
        ctx.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2)
        ctx.fill()
    }
}

/** What the visor mirrors: black sky, sunlit ground, the sun, the Earth and the ship close by. */
export function visorView(sun: THREE.Vector3) {
    const { el, ctx } = canvas(WIDTH, HEIGHT)
    fillDown(ctx, [[0, "#020308"], [0.49, "#05070d"], [0.505, "#b9b2a8"], [0.6, "#8b857d"], [0.8, "#5d5954"], [1, "#2b2927"]], 0, 0, WIDTH, HEIGHT)
    drawRidges(ctx)
    drawBoulders(ctx)
    fillSpot(ctx, [[0, "#fff"], [0.16, "#fff"], [0.2, "rgba(255,240,215,.5)"], [1, "rgba(255,240,215,0)"]], ...spot(sun.x, sun.y, sun.z), 70)
    fillSpot(ctx, [[0, "#dfeaff"], [0.6, "#4f86cf"], [0.95, "#1c3f86"], [1, "rgba(28,63,134,0)"]], ...spot(0.42, 0.45, 0.79), 11)
    return mirrorOf(el)
}
