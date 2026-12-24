import * as THREE from "three"
import { seeded, GLSL_NOISE } from "./noise"

const DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`

/** Paints the galaxy once into an equirectangular map, so the live sky only has to sample it. */
function bakeGalaxy(renderer: THREE.WebGLRenderer, width: number) {
    const target = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    target.texture.wrapS = THREE.RepeatWrapping
    const material = new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: /* glsl */ `
varying vec2 vUv;
${GLSL_NOISE}
void main(){
  float lon = (vUv.x - .5) * 6.2831853, lat = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon));
  // The disc is tilted so the band sweeps diagonally behind the flight to the Moon.
  vec3 pole = normalize(vec3(-.42, .82, .3)), core = normalize(cross(cross(pole, vec3(.22, .06, -1.)), pole));
  float off = dot(d, pole), along = dot(normalize(d - pole * off), core);
  vec3 q = d * 3.2; vec3 warp = vec3(fbm(q + 3.), fbm(q + 11.), fbm(q + 23.)) - .5;
  float wisps = fbm(d * 5. + warp * 2.4), fine = fbm(d * 15. + warp * 5.);
  float width = mix(.12, .27, smoothstep(-.2, 1., along));
  float band = exp(-pow((off + warp.y * .13) / width, 2.));
  float bulge = exp(-pow(off / .17, 2.) - pow((1. - along) / .13, 1.4));
  float lane = smoothstep(.4, .62, fbm(vec3(d * 7.5 + warp * 4.4)) * (.72 + .5 * fine)) * exp(-pow((off - warp.x * .11) / .1, 2.));
  float light = band * (.1 + 1.9 * pow(wisps, 2.4)) * (.25 + 1.2 * pow(fine, 1.4)) * mix(.3, 1.05, smoothstep(-.7, 1., along));
  vec3 color = mix(vec3(.12, .24, .62), vec3(.7, .5, .62), smoothstep(.1, 1., along) * band) * light * .62;
  color += vec3(1., .66, .38) * bulge * (.2 + 1.1 * wisps * fine) * .5;
  color *= 1. - .88 * lane * band;
  // Glowing hydrogen clouds along the arms, and faint blue haze far from the band.
  color += vec3(.95, .2, .42) * pow(smoothstep(.5, .85, fbm(d * 8.5 + warp * 3. + 40.)), 1.6) * band * fine * wisps * 2.2;
  color += vec3(.08, .3, .8) * pow(smoothstep(.45, .85, fbm(d * 2.7 + warp + 70.)), 2.) * .3;
  // Star dust: dense and dim, thicker inside the band.
  for (int i = 0; i < 3; i++) {
    float s = 130. + float(i) * 110.; vec3 cell = floor(d * s), f = fract(d * s) - .5;
    float h = hash13(cell + float(i) * 7.), keep = step(1. - (.02 + .2 * band), h);
    color += keep * exp(-dot(f, f) * 34.) * mix(vec3(.65, .78, 1.), vec3(1., .85, .68), hash13(cell + 3.)) * (.25 + .9 * hash13(cell + 9.)) * (1. - .7 * lane);
  }
  gl_FragColor = vec4(color, 1.);
}`,
    })
    const scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))
    renderer.setRenderTarget(target)
    renderer.render(scene, new THREE.Camera())
    renderer.setRenderTarget(null)
    material.dispose()
    return target.texture
}

/** The dome behind everything: sunrise and blue air near the ground, the galaxy once the air is gone. */
export function createSky(renderer: THREE.WebGLRenderer, sun: THREE.Vector3, small: boolean) {
    const uniforms = {
        uGalaxy: { value: bakeGalaxy(renderer, small ? 2048 : 4096) }, uSun: { value: sun },
        uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
        uAir: { value: 1 }, uStars: { value: 0 }, uTurn: { value: 0 },
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: DOME_VERTEX,
        fragmentShader: /* glsl */ `
varying vec3 vDir;
uniform sampler2D uGalaxy; uniform vec3 uSun, uZenith, uHorizon, uGlow; uniform float uAir, uStars, uTurn;
float dither(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.), toSun = max(dot(d, uSun), 0.);
  vec3 color = mix(uHorizon, uZenith, 1. - exp(-up * 4.2));
  color += uGlow * (exp(-up * 9.) * .5 + pow(toSun, 7.) * .4);
  color *= uAir;
  if (uStars > .001) {
    vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5 + uTurn, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
    color += textureGrad(uGalaxy, uv, vec2(dFdx(d.x), 0.) * .16, vec2(0., dFdy(d.y)) * .3).rgb * uStars;
  }
  gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += dither(gl_FragCoord.xy) / 180.;
}`,
    }))
    dome.frustumCulled = false
    dome.renderOrder = -10
    return { dome, uniforms }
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
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(place, 3))
    geometry.setAttribute("aLook", new THREE.BufferAttribute(look, 4))
    const uniforms = { uTravel: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uPixel: { value: 1 }, uCentre: { value: new THREE.Vector3() } }
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
attribute vec4 aLook; varying vec4 vLook; uniform float uTravel, uTime, uPixel; uniform vec3 uCentre;
void main(){
  vec3 box = vec3(900., 520., 760.), p = position * box;
  p.x -= uTravel; p = mod(p - uCentre + box * .5, box) - box * .5 + uCentre;
  vec4 view = viewMatrix * vec4(p, 1.);
  float depth = -view.z, twinkle = .82 + .18 * sin(uTime * (1. + position.x * 2.) + position.y * 90.);
  vLook = vec4(aLook.rgb, (.16 + .84 * aLook.a) * twinkle * smoothstep(30., 90., depth) * smoothstep(400., 260., depth));
  gl_PointSize = uPixel * (1.7 + aLook.a * 11.) * clamp(170. / max(depth, 1.), .7, 1.6);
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
    }))
    points.frustumCulled = false
    return { points, uniforms }
}
