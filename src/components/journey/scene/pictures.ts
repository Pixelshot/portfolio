import * as THREE from "three"

/** An empty map for a planet. Its picture comes later. */
function createMap(colorSpace: THREE.ColorSpace) {
    const texture = new THREE.Texture()
    texture.colorSpace = colorSpace
    texture.wrapS = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
}

/** Downloads the maps of the Earth and the Moon. `onLoad` runs as each one is ready to draw. */
export function createPictures(renderer: THREE.WebGLRenderer, onLoad: () => void) {
    const loader = new THREE.TextureLoader()
    const underway: Promise<void>[] = []
    let stopped = false

    const fill = async (texture: THREE.Texture, url: string, done: () => void) => {
        const { image } = await loader.loadAsync(url)
        await image.decode?.()
        if (stopped) return
        texture.image = image
        texture.needsUpdate = true
        // Upload now, not in the middle of a scroll.
        renderer.initTexture(texture)
        done()
        onLoad()
    }
    return {
        /** The two maps of one planet: its colours, and a plain one of heights or clouds. `loaded` tells when both have arrived. */
        pair(colors: string, plain: string) {
            const maps = [createMap(THREE.SRGBColorSpace), createMap(THREE.NoColorSpace)] as const
            let missing: number = maps.length
            // A picture that fails to arrive leaves its planet out, and everything else goes on.
            for (const [i, url] of [colors, plain].entries()) underway.push(fill(maps[i], url, () => missing--).catch(() => undefined))
            return { maps, loaded: () => missing === 0 }
        },
        /** Resolves once every picture has arrived, or failed to. */
        settled: () => Promise.all(underway).then(() => undefined),
        stop() {
            stopped = true
        },
    }
}
