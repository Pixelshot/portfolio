import * as THREE from "three"
import { canvas, colorTexture, fill, fillDown, shaded } from "./canvas"
import { patchShader } from "./mesh"

/** The ship's round windows, in the nose section's own heights. */
export const PORTHOLE = { y: 0.225, r: 0.205 }

/** The cabin wall behind the window: padded panels, seams and a few lit instruments. */
function cabinTexture() {
    const { el, ctx } = canvas(1024, 512)
    fillDown(ctx, [[0, "#c9ab80"], [0.3, "#77685a"], [0.55, "#3b3734"], [1, "#121317"]], 0, 0, 1024, 512)
    ctx.strokeStyle = "rgba(0,0,0,.45)"
    ctx.lineWidth = 2
    for (let row = 0; row < 8; row++) for (let column = 0; column < 20; column++) {
        const x = column * 51.2, y = row * 64
        fill(ctx, shaded(ctx.createLinearGradient(0, y, 0, y + 64), [[0, "rgba(255,240,215,.14)"], [1, "rgba(0,0,0,.3)"]]), x + 2, y + 2, 47, 60)
        ctx.strokeRect(x + 1, y + 1, 49, 62)
    }
    for (let i = 0; i < 40; i++) fill(ctx, ["#ffb35c", "#7fd6ff", "#8dffb0", "#ff7a5c"][i % 4], (i * 389) % 1024, 205 + ((i * 71) % 110), 7, 4)
    return colorTexture(el)
}

/** Cuts a round opening through a nose material, on the +z side. */
export function cutPorthole(material: THREE.Material) {
    patchShader(material, {
        vertexShader: { common: "varying vec3 vSpot;", begin_vertex: "  vSpot = position;" },
        fragmentShader: {
            common: "varying vec3 vSpot;",
            clipping_planes_fragment: `  if (vSpot.z > 0. && distance(vSpot.xy, vec2(0., ${PORTHOLE.y.toFixed(4)})) < ${PORTHOLE.r.toFixed(4)}) discard;`,
        },
    })
}

/** What is behind that opening: a short sleeve, a small cabin and a clear pane. Built about the window's centre, hull axis at z = 0. */
export function createCabin(sleeve: THREE.Material) {
    const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), new THREE.MeshBasicMaterial({ map: cabinTexture(), side: THREE.BackSide, fog: false }))
    // Keeps the sun off whatever is inside.
    cabin.castShadow = true
    const wall = sleeve.clone()
    wall.side = THREE.DoubleSide
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(PORTHOLE.r, PORTHOLE.r, 0.16, 64, 1, true).rotateX(Math.PI / 2), wall)
    ring.position.z = 0.42
    // Clear glass: adds its reflections to what is behind it and nothing else.
    const pane = new THREE.Mesh(new THREE.SphereGeometry(PORTHOLE.r, 48, 24), new THREE.MeshPhysicalMaterial({ color: "#000", roughness: 0.04, ior: 1.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
    pane.scale.z = 0.16
    pane.position.z = 0.47
    return new THREE.Group().add(cabin, ring, pane)
}
