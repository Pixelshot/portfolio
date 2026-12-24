import * as THREE from "three"

const SOLID = 1

/** Marks everything solid in a group, so smoke and dust can fade where they meet it. */
export function markSolid(group: THREE.Object3D) {
    group.traverse((object) => {
        if (object instanceof THREE.Mesh && (object.userData.solid || ![object.material].flat().some((material) => material.transparent))) object.layers.enable(SOLID)
    })
}

/** Shared by every puff's shader: how far away the solid scenery is at each point of the screen. */
export const depthUniforms = {
    uDepth: { value: null as THREE.Texture | null },
    /** One over the drawing size, in pixels. */
    uScreen: { value: new THREE.Vector2(1, 1) },
    uRange: { value: new THREE.Vector2(0.1, 3000) },
}

/** A drawing of the solid scenery's distance only, made just before a frame that has smoke in it. */
export function createDepthPass(renderer: THREE.WebGLRenderer) {
    const target = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) })
    const material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false })
    depthUniforms.uDepth.value = target.depthTexture
    return {
        resize(width: number, height: number) {
            target.setSize(width, height)
            depthUniforms.uScreen.value.set(1 / width, 1 / height)
        },
        render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
            depthUniforms.uRange.value.set(camera.near, camera.far)
            camera.layers.set(SOLID)
            scene.overrideMaterial = material
            renderer.setRenderTarget(target)
            renderer.render(scene, camera)
            renderer.setRenderTarget(null)
            scene.overrideMaterial = null
            camera.layers.set(0)
        },
        dispose() {
            target.dispose()
            material.dispose()
        },
    }
}
