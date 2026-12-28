import * as THREE from "three"
import { LAMPLIGHT } from "./lamplight"
import { patchShader } from "./mesh"

/**
 * Weathered sheet metal for buildings and tanks: seams between the panels, ribs across them, and rust and rain running down.
 * It is painted from where a point is, so any block can wear it without a picture of its own.
 */
const PANELS = {
    vertexShader: {
        common: "varying vec3 vWhere, vSide;",
        project_vertex: /* glsl */ `
            vec4 where = vec4(transformed, 1.);
            #ifdef USE_INSTANCING
                where = instanceMatrix * where;
            #endif
            vWhere = where.xyz; vSide = normal;`,
    },
    fragmentShader: {
        common: `varying vec3 vWhere, vSide; uniform sampler2D uMottle; uniform vec2 uPanel; uniform float uWear; ${LAMPLIGHT}`,
        color_fragment: /* glsl */ `
            vec3 side = abs(vSide);
            vec2 at = side.y > .7 ? vWhere.xz : side.x > side.z ? vWhere.zy : vWhere.xy;
            vec2 sheet = at / uPanel, gap = abs(fract(sheet) - .5), line = fwidth(sheet);
            // Seams and ribs melt into an even tone before they get thinner than a pixel.
            vec2 seam = smoothstep(.5 - line * 1.5 - .012, vec2(.5), gap) * (1. - smoothstep(.1, .5, line));
            float ribs = (abs(fract(sheet.x * 6.) - .5) * 2. - .5) * (1. - smoothstep(.04, .12, line.x));
            float tone = fract(sin(dot(floor(sheet), vec2(12.99, 78.23))) * 437.58);
            // Rain runs down walls. On a floor it only leaves blotches.
            float dirt = side.y > .7 ? texture2D(uMottle, at * .12).r : mix(texture2D(uMottle, at * vec2(.31, .017)).r, texture2D(uMottle, at * vec2(.9, .05) + .3).r, .4), spots = texture2D(uMottle, at * .09 + .4).r;
            diffuseColor.rgb *= (.9 + .12 * tone) * (1. - mix(.16, .5, uWear) * max(seam.x, seam.y)) * (1. + .1 * ribs) * mix(1. - .4 * uWear, 1.04, smoothstep(.64, .84, dirt)) * mix(1. - .16 * uWear, 1.03, smoothstep(.62, .86, spots));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.92, .66, .48), smoothstep(.73, .64, dirt) * .6 * uWear);`,
        emissivemap_fragment: "if (uFloor > 0.) totalEmissiveRadiance += lamplight(vWhere, uMottle) * .6;",
    },
}

/** `panel` is the size of one sheet, and `wear` how much weather it has seen, 0..1. With a `floor` it catches the lamps on floors that far apart. */
export function createCladding(mottle: THREE.Texture, color: string, panel: readonly [wide: number, high: number], wear: number, floor = 0) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.1 })
    patchShader(material, PANELS, { uMottle: { value: mottle }, uPanel: { value: new THREE.Vector2(...panel) }, uWear: { value: wear }, uFloor: { value: floor } })
    return material
}
