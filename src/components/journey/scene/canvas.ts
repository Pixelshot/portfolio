import * as THREE from "three"

/** Helpers for the pictures that are painted in the browser instead of downloaded. */

export function canvas(width: number, height: number) {
    const el = document.createElement("canvas")
    el.width = width
    el.height = height
    return { el, ctx: el.getContext("2d")! }
}

export type Stops = readonly (readonly [at: number, color: string])[]

/** Fills a gradient with its colours, ready to paint with. */
export function shaded(gradient: CanvasGradient, stops: Stops) {
    for (const [at, color] of stops) gradient.addColorStop(at, color)
    return gradient
}

/** One flat or shaded rectangle. */
export function fill(ctx: CanvasRenderingContext2D, style: string | CanvasGradient, x: number, y: number, width: number, height: number) {
    ctx.fillStyle = style
    ctx.fillRect(x, y, width, height)
}

/** A gradient running from `top` to `bottom`, painted over the box it runs through. */
export function fillDown(ctx: CanvasRenderingContext2D, stops: Stops, x: number, top: number, width: number, bottom: number) {
    fill(ctx, shaded(ctx.createLinearGradient(0, top, 0, bottom), stops), x, top, width, bottom - top)
}

/** A round spot that fades from its centre. */
export function fillSpot(ctx: CanvasRenderingContext2D, stops: Stops, x: number, y: number, radius: number) {
    fill(ctx, shaded(ctx.createRadialGradient(x, y, 0, x, y, radius), stops), x - radius, y - radius, radius * 2, radius * 2)
}

/** A picture whose colours are meant as they look. Without this, three reads the canvas as plain numbers. */
export function colorTexture(el: HTMLCanvasElement) {
    const texture = new THREE.CanvasTexture(el)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
}

/** Repeats a texture in both directions and keeps it sharp at a slant. */
export function tiled(texture: THREE.Texture) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
}

/** Turns a wrapped-around picture into something shiny surfaces can mirror. */
export function mirrorOf(el: HTMLCanvasElement) {
    const texture = colorTexture(el)
    texture.mapping = THREE.EquirectangularReflectionMapping
    return texture
}
