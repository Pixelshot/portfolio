import * as THREE from "three"
import { lay, patchShader } from "./mesh"

/** The launch pad's surface, in stack height before lift-off. */
export const GROUND = -3.4

/** Where on the ground a point is, for the painting below. */
const PLACE = { common: "varying vec3 vWhere;", project_vertex: "vWhere = (modelMatrix * vec4(transformed, 1.)).xyz;" }
const DECLARE = "varying vec3 vWhere; uniform sampler2D uMottle; uniform vec3 uSky;"
/** How flat the view is, which is how much sky still water mirrors: none looking straight down, 1 toward the horizon. */
const GLANCING = "float glancing = clamp(1. - normalize(cameraPosition - vWhere).y, 0., 1.);"

/** Cast slabs with worn joints, scorched under the engines, damp in places, with painted rings around the mount. */
const CONCRETE = {
    vertexShader: PLACE,
    fragmentShader: {
        common: DECLARE,
        color_fragment: /* glsl */ `
            vec2 spot = vWhere.xz;
            float away = length(spot), broad = texture2D(uMottle, spot * .043).r, fine = texture2D(uMottle, spot * .31 + .3).r;
            vec2 slab = spot / 3.2 + .5, edge = abs(fract(slab) - .5) * 3.2, line = fwidth(spot) + .012;
            float joint = max(smoothstep(1.6 - line.x * 1.6, 1.6, edge.x), smoothstep(1.6 - line.y * 1.6, 1.6, edge.y));
            float tone = fract(sin(dot(floor(slab), vec2(12.99, 78.23))) * 437.58);
            float stain = smoothstep(.62, .86, broad), scorch = (1. - smoothstep(1.4, 6.5, away + (broad - .78) * 6.));
            float ring = smoothstep(.12, .09, abs(away - 7.4)) + smoothstep(.12, .09, abs(away - 13.7)), worn = smoothstep(.66, .8, fine);
            diffuseColor.rgb *= (.82 + .26 * tone) * mix(.62, 1.1, stain) * mix(.8, 1.12, fine) * (1. - .55 * joint) * (1. - .72 * scorch);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .38, .07), clamp(ring, 0., 1.) * worn * .75);
            float damp = (1. - smoothstep(.6, .76, texture2D(uMottle, spot * .021 + .6).r)) * (1. - joint * .5);
            diffuseColor.rgb *= 1. - .35 * damp;`,
        emissivemap_fragment: `${GLANCING} totalEmissiveRadiance += uSky * damp * glancing * glancing * .1;`,
    },
}

/** Scrub and sand on a flat coast, with still water between that mirrors the sunrise. */
const COAST = {
    vertexShader: PLACE,
    fragmentShader: {
        common: DECLARE,
        color_fragment: /* glsl */ `
            vec2 spot = vWhere.xz;
            float broad = texture2D(uMottle, spot * .0021 + .37).r, middle = texture2D(uMottle, spot * .013).r, fine = texture2D(uMottle, spot * .13).r;
            float water = smoothstep(.755, .785, broad + (middle - .78) * .3) * smoothstep(22., 34., length(spot));
            diffuseColor.rgb = mix(vec3(.035, .045, .024), vec3(.17, .13, .085), smoothstep(.7, .9, middle)) * mix(.45, 1.3, smoothstep(.6, .95, fine));
            diffuseColor.rgb *= 1. - water * .9;`,
        emissivemap_fragment: `${GLANCING} totalEmissiveRadiance += uSky * water * pow(glancing, 5.) * .8;`,
    },
}

/** The flat coast, the round pad on it and the road that leads there. `sky` is the color of the horizon. */
export function createLaunchGround(mottle: THREE.Texture, sky: THREE.Color) {
    const uniforms = { uMottle: { value: mottle }, uSky: { value: sky } }
    const concrete = new THREE.MeshStandardMaterial({ color: "#9a9793", roughness: 0.92 }), land = new THREE.MeshStandardMaterial({ roughness: 1 })
    patchShader(concrete, CONCRETE, uniforms)
    patchShader(land, COAST, uniforms)
    const coast = lay(new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), land), "up")
    coast.position.y = GROUND - 0.12
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.5, 0.5, 128), concrete)
    pad.position.y = GROUND - 0.25
    const road = lay(new THREE.Mesh(new THREE.PlaneGeometry(5, 260), concrete), "up")
    road.position.set(0, GROUND - 0.09, 140)
    for (const mesh of [coast, pad, road]) mesh.receiveShadow = true
    return [coast, pad, road]
}
