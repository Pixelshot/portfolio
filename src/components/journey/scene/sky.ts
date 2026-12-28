import * as THREE from "three"
import { seeded, GLSL_NOISE } from "./noise"

const DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`

/** Which way the galaxy's disc faces. Its band sweeps diagonally behind the flight to the Moon. */
const POLE = new THREE.Vector3(-0.42, 0.82, 0.3).normalize()

const GALAXY_FRAGMENT = /* glsl */ `
varying vec2 vUv;
${GLSL_NOISE}
// pow() of a negative number is undefined, and Apple's chips turn it into black squares: square by hand.
float sq(float x){ return x * x; }
void main(){
  float lon = (vUv.x - .5) * 6.2831853, lat = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon));
  vec3 pole = vec3(${POLE.toArray().map((n) => n.toFixed(6)).join(", ")}), core = normalize(cross(cross(pole, vec3(.22, .06, -1.)), pole));
  float off = dot(d, pole); vec3 across = d - pole * off;
  float along = min(dot(across / max(length(across), 1e-4), core), 1.);
  vec3 q = d * 3.2; vec3 warp = vec3(fbm(q + 3.), fbm(q + 11.), fbm(q + 23.)) - .5;
  float wisps = fbm(d * 5. + warp * 2.4), fine = fbm(d * 15. + warp * 5.);
  float width = mix(.12, .27, smoothstep(-.2, 1., along));
  float band = exp(-sq((off + warp.y * .13) / width));
  float bulge = exp(-sq(off / .17) - pow((1. - along) / .13, 1.4));
  float lane = smoothstep(.4, .62, fbm(vec3(d * 7.5 + warp * 4.4)) * (.72 + .5 * fine)) * exp(-sq((off - warp.x * .11) / .1));
  float light = band * (.1 + 1.9 * pow(wisps, 2.4)) * (.25 + 1.2 * pow(fine, 1.4)) * mix(.3, 1.05, smoothstep(-.7, 1., along));
  vec3 color = mix(vec3(.12, .24, .62), vec3(.7, .5, .62), smoothstep(.1, 1., along) * band) * light * .62;
  color += vec3(1., .66, .38) * bulge * (.2 + 1.1 * wisps * fine) * .5;
  color *= 1. - .88 * lane * band;
  // Glowing hydrogen clouds along the arms, and faint blue haze far from the band.
  color += vec3(.95, .2, .42) * pow(smoothstep(.5, .85, fbm(d * 8.5 + warp * 3. + 40.)), 1.6) * band * fine * wisps * 2.2;
  color += vec3(.08, .3, .8) * pow(smoothstep(.45, .85, fbm(d * 2.7 + warp + 70.)), 2.) * .3;
  gl_FragColor = vec4(color, 1.);
}`

/** Paints the galaxy once into an equirectangular map, so the live sky only has to sample it. */
export function bakeGalaxy(renderer: THREE.WebGLRenderer, width: number) {
    const target = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    target.texture.wrapS = THREE.RepeatWrapping
    const material = new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: GALAXY_FRAGMENT,
    })
    const scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))
    renderer.setRenderTarget(target)
    renderer.render(scene, new THREE.Camera())
    renderer.setRenderTarget(null)
    material.dispose()
    return target.texture
}

/** Left of the rocket and well up, seen from the pad. */
const MORNING_MOON = new THREE.Vector3(-0.07, 0.2, -1).normalize()

const DOME_FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform sampler2D uGalaxy; uniform vec3 uSun, uZenith, uHorizon, uGlow; uniform float uAir, uStars, uTurn, uClouds, uDrift; uniform sampler2D uMottle;
// Where the Moon still hangs in the morning sky, and how big: this is where the flight goes.
const vec3 MOON = vec3(${MORNING_MOON.toArray().map((n) => n.toFixed(6)).join(", ")}); const float MOON_SIZE = .017;
vec3 morningMoon(vec3 d, vec3 color){
  if (dot(d, MOON) < .9995) return color;
  vec3 side = normalize(cross(vec3(0., 1., 0.), MOON)), over = cross(MOON, side);
  vec2 at = vec2(dot(d, side), dot(d, over)) / MOON_SIZE;
  float r = length(at), disc = smoothstep(1., .94, r);
  // As pale as the sky lets it be: only its lit side shows, with its seas a little darker.
  vec3 n = normalize(side * at.x + over * at.y - MOON * sqrt(max(0., 1. - r * r)));
  float lit = smoothstep(-.05, .5, dot(n, normalize(vec3(-.95, .3, .1)))), seas = texture2D(uMottle, at * .11 + .27).r;
  return color + vec3(1., .93, .86) * disc * lit * mix(.12, .42, smoothstep(.62, .9, seas)) * uClouds;
}
float dither(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.), toSun = max(dot(d, uSun), 0.);
  vec3 color = mix(uHorizon, uZenith, 1. - exp(-up * 4.2));
  color += uGlow * (exp(-up * 9.) * .5 + pow(toSun, 7.) * .4);
  color = morningMoon(d, color);
  if (uClouds > .001 && d.y > .004) {
    // Streaks on a flat layer high above, so they shrink and close up toward the horizon. The low sun lights them from below.
    vec2 at = d.xz / (d.y + .07) + vec2(uDrift, 0.);
    float veil = texture2D(uMottle, at * vec2(.05, .16) + .1).r, wisps = texture2D(uMottle, at * vec2(.16, .5) + veil * .12).r;
    float cloud = smoothstep(.74, .98, veil * .62 + wisps * .38) * smoothstep(.004, .06, d.y) * (1. - smoothstep(.5, .95, d.y)) * uClouds;
    vec3 lit = mix(uGlow * 1.25 + uHorizon * .55, uZenith * .5 + uGlow * .3, smoothstep(.05, .5, d.y) * .8);
    color = mix(color, lit, cloud * .45);
  }
  color *= uAir;
  if (uStars > .001) {
    vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5 + uTurn, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
    color += textureGrad(uGalaxy, uv, vec2(dFdx(d.x), 0.) * .16, vec2(0., dFdy(d.y)) * .3).rgb * uStars;
  }
  gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += dither(gl_FragCoord.xy) / 180.;
}`

/** The dome behind everything: sunrise and blue air near the ground, the galaxy once the air is gone. */
export function createSky(sun: THREE.Vector3, mottle: THREE.Texture) {
    const uniforms = {
        uGalaxy: { value: null as THREE.Texture | null }, uSun: { value: sun },
        uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
        uAir: { value: 1 }, uStars: { value: 0 }, uTurn: { value: 0 }, uClouds: { value: 1 }, uDrift: { value: 0 }, uMottle: { value: mottle },
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: DOME_VERTEX,
        fragmentShader: DOME_FRAGMENT,
    }))
    dome.frustumCulled = false
    dome.renderOrder = -10
    return { dome, uniforms }
}

/** Each star brightens and dims at random, at its own pace, and now and then flares. `seed` is 0..1. */
const TWINKLE = /* glsl */ `
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec2 twinkle(float seed, float time){
  float t = time * (.4 + 1.5 * hash11(seed * 171. + 3.)) + seed * 61., i = floor(t), f = fract(t); f = f * f * (3. - 2. * f);
  float light = mix(hash11(i + seed * 917.), hash11(i + 1. + seed * 917.), f), flare = smoothstep(.72, 1., light);
  return vec2(.12 + 1.05 * light + 1.3 * flare, flare);
}`

type Shaders = { vertexShader: string; fragmentShader: string }

/** Stars as points, so they stay round and sharp. `look` holds each one's colour, and its brightness 0..1. */
function starPoints<U extends Record<string, THREE.IUniform>>(place: Float32Array, look: Float32Array, uniforms: U, shaders: Shaders) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(place, 3))
    geometry.setAttribute("aLook", new THREE.BufferAttribute(look, 4))
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({ ...shaders, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    points.frustumCulled = false
    return { points, uniforms }
}

const FAR_STARS: Shaders = {
    vertexShader: /* glsl */ `
attribute vec4 aLook; varying vec4 vLook; uniform float uTurn, uTime, uPixel;
${TWINKLE}
void main(){
  vec2 shine = twinkle(fract(dot(position, vec3(127.1, 311.7, 74.7))), uTime);
  // Turn with the galaxy behind them.
  float c = cos(uTurn * 6.2831853), s = sin(uTurn * 6.2831853);
  vec3 d = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s);
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(d, 1.);
  gl_Position = p.xyww;
  gl_PointSize = uPixel * (1.7 + 3.4 * aLook.a + 1.1 * shine.y);
  vLook = vec4(aLook.rgb, (.3 + .7 * aLook.a) * shine.x);
}`,
    fragmentShader: /* glsl */ `
varying vec4 vLook; uniform float uAlpha;
void main(){
  float r = length(gl_PointCoord * 2. - 1.);
  gl_FragColor = vec4(vLook.rgb, vLook.a * uAlpha * exp(-r * r * 2.6) * smoothstep(1., .75, r));
  #include <colorspace_fragment>
}`,
}

/** A random direction, more often than not along the galaxy's band. */
function towardBand(random: () => number, out: THREE.Vector3) {
    do {
        const y = random() * 2 - 1, angle = random() * Math.PI * 2, flat = Math.sqrt(1 - y * y)
        out.set(Math.cos(angle) * flat, y, Math.sin(angle) * flat)
    } while (random() > 0.42 + 0.58 * Math.exp(-Math.pow(out.dot(POLE) / 0.24, 2)))
    return out
}

/** The far stars: fixed points on the sky, crowded along the galaxy's band. */
export function createFarStars(count: number) {
    const random = seeded(19)
    const place = new Float32Array(count * 3), look = new Float32Array(count * 4), dir = new THREE.Vector3()
    const cool = new THREE.Color("#b9cdff"), warm = new THREE.Color("#ffdcb0"), tint = new THREE.Color()
    for (let i = 0; i < count; i++) {
        towardBand(random, dir).toArray(place, i * 3)
        tint.copy(cool).lerp(warm, Math.pow(random(), 1.6))
        look.set([tint.r, tint.g, tint.b, Math.pow(random(), 6)], i * 4)
    }
    const stars = starPoints(place, look, { uTurn: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uPixel: { value: 1 } }, FAR_STARS)
    stars.points.renderOrder = -9
    return stars
}

const NEAR_STARS: Shaders = {
    vertexShader: /* glsl */ `
attribute vec4 aLook; varying vec4 vLook; uniform float uTravel, uTime, uPixel; uniform vec3 uCentre;
${TWINKLE}
void main(){
  vec3 box = vec3(900., 520., 760.), p = position * box;
  p.x -= uTravel; p = mod(p - uCentre + box * .5, box) - box * .5 + uCentre;
  vec4 view = viewMatrix * vec4(p, 1.);
  float depth = -view.z; vec2 shine = twinkle(position.y, uTime);
  vLook = vec4(aLook.rgb, (.18 + .82 * aLook.a) * shine.x * smoothstep(30., 90., depth) * smoothstep(400., 260., depth));
  gl_PointSize = uPixel * (1.7 + aLook.a * 11.) * (1. + .45 * shine.y) * clamp(170. / max(depth, 1.), .7, 1.6);
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: /* glsl */ `
varying vec4 vLook; uniform float uAlpha;
void main(){
  vec2 p = gl_PointCoord * 2. - 1.; float r = length(p);
  float star = exp(-r * r * 7.) + .15 * exp(-r * r * 3.);
  gl_FragColor = vec4(vLook.rgb, star * vLook.a * uAlpha * smoothstep(1., .7, r));
  #include <colorspace_fragment>
}`,
}

/** Nearby stars in a box around the camera. They slide past as the ship travels, near ones faster. */
export function createStarfield(count: number) {
    const random = seeded(77)
    const place = new Float32Array(count * 3), look = new Float32Array(count * 4)
    const tints = ["#ffffff", "#cfe0ff", "#a9c6ff", "#ffe9cf", "#ffcf9e"].map((hex) => new THREE.Color(hex))
    for (let i = 0; i < count; i++) {
        place.set([random(), random(), random()], i * 3)
        const tint = tints[Math.floor(random() * tints.length)]
        look.set([tint.r, tint.g, tint.b, Math.pow(random(), 9)], i * 4)
    }
    return starPoints(place, look, { uTravel: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uPixel: { value: 1 }, uCentre: { value: new THREE.Vector3() } }, NEAR_STARS)
}
