import * as THREE from "three"
import { createDepthPass } from "./depth"

function createRenderer(canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    return renderer
}

/** Puts a scene on the canvas. */
export function createPainter(canvas: HTMLCanvasElement) {
    const renderer = createRenderer(canvas), depth = createDepthPass(renderer)
    return {
        renderer,
        resize(width: number, height: number, pixelRatio: number) {
            renderer.setPixelRatio(pixelRatio)
            renderer.setSize(width, height, false)
            depth.resize(canvas.width, canvas.height)
        },
        /** `misty` while there is smoke, cloud or dust: they need to know how far away everything solid is. */
        paint(scene: THREE.Scene, camera: THREE.PerspectiveCamera, misty: boolean) {
            if (misty) depth.render(scene, camera)
            renderer.render(scene, camera)
        },
        /** The same picture, but only one pixel of it. Everything in it gets ready on the graphics card at hardly any cost. */
        rehearse(paint: () => void) {
            renderer.setScissorTest(true)
            renderer.setScissor(0, 0, 1, 1)
            paint()
            renderer.setScissorTest(false)
        },
        dispose() {
            depth.dispose()
            renderer.dispose()
        },
    }
}

/** Frees everything the graphics card holds for a scene. */
export function disposeAll(scene: THREE.Scene) {
    scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Sprite)) return
        object.geometry.dispose()
        for (const material of [object.material].flat()) {
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
            material.dispose()
        }
    })
}
