import * as THREE from "three"
import { ball } from "./boulder"
import { lay, patchShader, reshape } from "./mesh"
import { fbm3, seeded } from "./noise"

/** The launch pad's surface, in stack height before lift-off, and the land around it, which lies lower. */
export const GROUND = -3.4
export const LAND = GROUND - 2

/** The ramp up to the pad: how wide, where it starts to climb and where it arrives. */
const RAMP = { width: 9.4, from: 54, to: 15 }

/** Where on the ground a point is, for the painting below. */
const PLACE = { common: "varying vec3 vWhere;", project_vertex: "vWhere = (modelMatrix * vec4(transformed, 1.)).xyz;" }
const DECLARE = "varying vec3 vWhere; uniform sampler2D uMottle; uniform vec3 uSky;"
/** How flat the view is, which is how much sky still water mirrors: none looking straight down, 1 toward the horizon. */
const GLANCING = "float glancing = clamp(1. - normalize(cameraPosition - vWhere).y, 0., 1.);"

/** The crawlerway: two lanes of pale river rock with grass between, `x` from its middle. */
const LANES = /* glsl */ `
    float lanes(float x, float fine){ return smoothstep(.12, 0., abs(abs(x) - 3.1) - 1.45 + fine * .2); }`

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
            float stain = smoothstep(.62, .86, broad), scorch = (1. - smoothstep(4., 10., away + (broad - .78) * 8.));
            float ring = smoothstep(.12, .09, abs(away - 9.4)) + smoothstep(.12, .09, abs(away - 13.7)), worn = smoothstep(.66, .8, fine);
            diffuseColor.rgb *= (.82 + .26 * tone) * mix(.62, 1.1, stain) * mix(.8, 1.12, fine) * (1. - .55 * joint) * (1. - .6 * scorch);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .38, .07), clamp(ring, 0., 1.) * worn * .75);
            float damp = (1. - smoothstep(.6, .76, texture2D(uMottle, spot * .021 + .6).r)) * (1. - joint * .5);
            diffuseColor.rgb *= 1. - .35 * damp;`,
        emissivemap_fragment: `${GLANCING} totalEmissiveRadiance += uSky * damp * glancing * glancing * .1;`,
    },
}

/** The ramp and the slopes of the pad: gravel lanes in front, and pale, weathered concrete everywhere else. */
const SLOPE = {
    vertexShader: PLACE,
    fragmentShader: {
        common: DECLARE + LANES,
        color_fragment: /* glsl */ `
            float broad = texture2D(uMottle, vWhere.xz * .06).r, fine = texture2D(uMottle, vWhere.xz * .5).r;
            float lane = lanes(vWhere.x, fine) * step(0., vWhere.z);
            diffuseColor.rgb = mix(mix(vec3(.3, .25, .19), vec3(.47, .41, .32), smoothstep(.62, .88, broad)), vec3(.4, .37, .33) * mix(.7, 1.15, fine), lane) * mix(.82, 1.08, fine);
            // Joints between the slabs, running straight down the slope.
            float across = abs(fract((abs(vWhere.x) > abs(vWhere.z) ? vWhere.z : vWhere.x) / 2.4) - .5) * 2.4;
            diffuseColor.rgb *= 1. - .3 * smoothstep(1.16, 1.2, across) * (1. - lane);`,
    },
}

/**
 * The coast at Cape Canaveral: green scrub with long, still lagoons between that mirror the sunrise, roads to the pad and
 * around it, and behind a beach with surf, the ocean.
 */
const COAST = {
    vertexShader: PLACE,
    fragmentShader: {
        common: DECLARE + LANES,
        color_fragment: /* glsl */ `
            vec2 spot = vWhere.xz;
            float away = length(spot), broad = texture2D(uMottle, vec2(dot(spot, vec2(.785, .62)) * .0024, dot(spot, vec2(.62, -.785)) * .0062) + .37).r, middle = texture2D(uMottle, spot * .013).r, fine = texture2D(uMottle, spot * .13).r;
            float east = dot(spot, vec2(.62, -.785)) + (broad - .78) * 60.;
            float sea = smoothstep(104., 105.5, east), sand = smoothstep(90., 97., east + fine * 8.) * (1. - sea);
            float surf = max(smoothstep(1.6, 0., abs(east - 106. - fine * 2.)), smoothstep(1.1, 0., abs(east - 113. - middle * 5.)) * smoothstep(.72, .85, middle));
            float lagoon = smoothstep(.755, .785, broad + (middle - .78) * .3) * smoothstep(34., 46., away) * (1. - smoothstep(70., 84., east));
            float water = max(lagoon, sea);
            float road = smoothstep(.15, 0., abs(away - 27.) - .75), way = lanes(spot.x, fine) * step(0., spot.y);
            // The causeway to the assembly building.
            vec2 along = normalize(vec2(-.16, -1.)); road = max(road, smoothstep(.2, 0., abs(dot(spot, vec2(-along.y, along.x))) - .9) * step(27., dot(spot, along)));
            diffuseColor.rgb = mix(vec3(.03, .052, .018), vec3(.12, .13, .055), smoothstep(.7, .9, middle)) * mix(.45, 1.3, smoothstep(.6, .95, fine));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .42, .32), sand);
            diffuseColor.rgb *= 1. - water * .92;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .19, .18), road);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .36, .31) * mix(.6, 1.2, fine), way);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .76, .72), surf * (1. - lagoon));
            water *= (1. - surf) * (1. - road) * (1. - way);`,
        emissivemap_fragment: `${GLANCING} totalEmissiveRadiance += uSky * water * pow(glancing, 5.) * mix(.62, .92, middle);`,
    },
}

/** The raised pad: eight-sided, with sloping sides, and the long ramp the rocket was brought up by. */
function createPad(concrete: THREE.Material, slope: THREE.Material) {
    const high = GROUND - LAND, sides = new THREE.CylinderGeometry(16, 22, high, 8, 1).toNonIndexed()
    sides.computeVertexNormals()
    const pad = new THREE.Mesh(sides, [slope, concrete, slope])
    pad.rotation.y = Math.PI / 8
    pad.position.y = GROUND - high / 2
    const { width, from, to } = RAMP, ramp = new THREE.Mesh(new THREE.BoxGeometry(width, high, from - to + 1), slope)
    ramp.rotation.x = Math.atan2(high, from - to)
    ramp.position.set(0, LAND - 0.02, (from + to) / 2)
    return [pad, ramp]
}

/** Low scrub in thickets, thinning out with distance. None on the crawlerway or the road around the pad. */
function createScrub() {
    const count = 1100, random = seeded(12), shape = reshape(ball(1), (point) => point.multiplyScalar(0.55 + fbm3(point.x * 2.6 + 5, point.y * 2.6 + 5, point.z * 2.6 + 5, 2) * 0.9))
    const scrub = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ color: "#3b4027", roughness: 1 }), count)
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), middle = { x: 0, z: 0 }
    for (let i = 0; i < count; i++) {
        // Every thirteenth starts a thicket somewhere else, and the next ones gather around it.
        if (i % 13 === 0) {
            const angle = random() * Math.PI * 2, far = 33 + Math.pow(random(), 1.4) * 85
            Object.assign(middle, { x: Math.cos(angle) * far, z: Math.sin(angle) * far })
        }
        const x = middle.x + (random() - 0.5) * 7, z = middle.z + (random() - 0.5) * 5
        const size = Math.abs(x) < 6 && z > 0 ? 0 : 0.09 + Math.pow(random(), 3) * 0.3
        scrub.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, LAND + size * 0.1, z), turn.setFromAxisAngle(up, random() * 6.3), new THREE.Vector3(size * 1.6, size * (0.5 + random() * 0.4), size * 1.3)))
    }
    scrub.frustumCulled = false
    return scrub
}

/** Everything flat around the rocket. `sky` is the color of the horizon. */
export function createLaunchGround(mottle: THREE.Texture, sky: THREE.Color) {
    const uniforms = { uMottle: { value: mottle }, uSky: { value: sky } }
    const painted = (patch: typeof CONCRETE | typeof SLOPE, color = "#fff") => {
        const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95 })
        patchShader(material, patch, uniforms)
        return material
    }
    const coast = lay(new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), painted(COAST)), "up")
    coast.position.y = LAND
    const ground = [coast, ...createPad(painted(CONCRETE, "#9a9793"), painted(SLOPE))]
    // Drawn after the solid things that stand on it, so what they cover is never painted.
    for (const mesh of ground) Object.assign(mesh, { receiveShadow: true, renderOrder: 1 })
    return [...ground, createScrub()]
}
