import * as THREE from "three"

/** Shape helpers shared by every model in the scene. */

/** A mesh that casts shadows and catches them. */
export function solid<G extends THREE.BufferGeometry, M extends THREE.Material>(geometry: G, material: M, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
}

/** For things too far off to show their shadows: each one would be drawn a second time for nothing. */
export function withoutShadows<T extends THREE.Object3D>(object: T) {
    object.traverse((part) => { part.castShadow = part.receiveShadow = false })
    return object
}

/** Lays a flat shape, a ring or a short cylinder on its side: it faces `up` or `down` instead of the viewer. */
export function lay<T extends THREE.Object3D>(object: T, facing: "up" | "down" = "down") {
    object.rotation.x = facing === "up" ? -Math.PI / 2 : Math.PI / 2
    return object
}

/** Moves every corner of a shape. `move` changes the point it is given. */
export function reshape<G extends THREE.BufferGeometry>(geometry: G, move: (point: THREE.Vector3, index: number) => void) {
    const position = geometry.getAttribute("position"), point = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
        move(point.fromBufferAttribute(position, i), i)
        position.setXYZ(i, point.x, point.y, point.z)
    }
    geometry.computeVertexNormals()
    return geometry
}

/** A round shape from its outline: `at` gives the radius and height for `t` 0..1. */
export function turned(steps: number, segments: number, at: (t: number) => readonly [radius: number, height: number]) {
    return new THREE.LatheGeometry(Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector2(...at(i / steps))), segments)
}

/** Four mounts around the hull, a quarter turn apart and clear of its front. Whatever `fill` adds sits on each. */
export function fourAround(fill: (mount: THREE.Group, index: number) => void) {
    return Array.from({ length: 4 }, (_, i) => {
        const mount = new THREE.Group()
        mount.rotation.y = Math.PI / 4 + (i * Math.PI) / 2
        fill(mount, i)
        return mount
    })
}

type Patch = Partial<Record<"vertexShader" | "fragmentShader", Record<string, string>>>

/** Adds lines to one of three's own materials, each right after the named `#include`. */
export function patchShader(material: THREE.Material, patch: Patch, uniforms: Record<string, THREE.IUniform> = {}) {
    // Two materials with the same settings would share one program, and so the first one's lines.
    material.customProgramCacheKey = () => JSON.stringify(patch)
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        for (const stage of ["vertexShader", "fragmentShader"] as const) {
            for (const [chunk, code] of Object.entries(patch[stage] ?? {})) {
                shader[stage] = shader[stage].replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`)
            }
        }
    }
}
