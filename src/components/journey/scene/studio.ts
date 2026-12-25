import * as THREE from "three"

/** A light panel that faces the middle of the room. */
function strip(color: string, power: number, [width, height]: [number, number], ...place: [number, number, number]) {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    light.position.set(...place)
    light.lookAt(0, 0, 0)
    return light
}

/** A dark studio with strip lights: gives the hull and engines long, soft reflections. */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
    const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: "#1b2434", side: THREE.BackSide }))
    const studio = new THREE.Scene().add(
        room,
        strip("#fff0dc", 9, [3.4, 22], -13, 2, 5),
        strip("#a9c4ff", 5, [2, 22], 13, 1, -5),
        strip("#ffffff", 2.2, [9, 9], 0, 15, 2),
        strip("#ffb27a", 1.3, [16, 4], 4, -10, 10),
    )
    const generator = new THREE.PMREMGenerator(renderer)
    const { texture } = generator.fromScene(studio, 0.03)
    generator.dispose()
    return texture
}
