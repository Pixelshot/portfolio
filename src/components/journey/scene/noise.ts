import { clamp, ease, mix } from "@/lib/math"

/** Value noise for shaders: `noise` and a five-octave `fbm`, both 0..1. */
export const GLSL_NOISE = /* glsl */ `
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s / .97; }
`

/** A seeded random source, so the scene is identical on every visit. */
export function seeded(seed: number) {
    let s = seed >>> 0
    return () => {
        s = (s + 0x6d2b79f5) >>> 0
        let t = Math.imul(s ^ (s >>> 15), 1 | s)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const hash2 = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** 2D value noise, 0..1. `wrap` makes it tile at that period. */
function noise2(x: number, y: number, wrap = 0) {
    const xi = Math.floor(x), yi = Math.floor(y)
    const fx = x - xi, fy = y - yi
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    const w = (n: number) => (wrap ? ((n % wrap) + wrap) % wrap : n)
    const a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi)), c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1))
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function fbm2(x: number, y: number, octaves = 5, wrap = 0) {
    let sum = 0, amp = 0.5, total = 0
    for (let i = 0; i < octaves; i++) {
        sum += amp * noise2(x, y, wrap)
        total += amp
        x *= 2; y *= 2; amp *= 0.5
        if (wrap) wrap *= 2
    }
    return clamp(sum / total)
}

const hash3 = (x: number, y: number, z: number) => hash2(x + Math.imul(z, 1597), y + Math.imul(z, 51749))

/** 3D value noise, 0..1: for shapes that are looked at from all around. */
function noise3(x: number, y: number, z: number) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = ease(x - xi), v = ease(y - yi), w = ease(z - zi)
    const row = (j: number, k: number) => mix(hash3(xi, yi + j, zi + k), hash3(xi + 1, yi + j, zi + k), u)
    return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w)
}

/** Like `fbm2`, for a point in space. */
export function fbm3(x: number, y: number, z: number, octaves = 4) {
    let sum = 0, total = 0
    for (let i = 0; i < octaves; i++) {
        const scale = 2 ** i
        sum += noise3(x * scale, y * scale, z * scale) / scale
        total += 1 / scale
    }
    return sum / total
}

/** The ground's height across a crater, `d` radii from its middle: a bowl with a raised rim. Nothing beyond 2. */
export function crater(d: number, { depth, rim, width }: { depth: number; rim: number; width: number }) {
    if (d > 2) return 0
    return (d < 1 ? (d * d - 1) * depth : 0) + Math.exp(-Math.pow((d - 1) / width, 2)) * rim
}
