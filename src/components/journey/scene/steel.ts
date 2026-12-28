import * as THREE from "three"

/** Steelwork: any number of straight beams or plain blocks, each kind drawn as one mesh. */

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export type Line = readonly [from: THREE.Vector3, to: THREE.Vector3, width: number]
export type Block = readonly [middle: THREE.Vector3, size: THREE.Vector3]

function boxes(material: THREE.Material, count: number, place: (matrix: THREE.Matrix4, index: number) => void) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count), matrix = new THREE.Matrix4()
    for (let i = 0; i < count; i++) {
        place(matrix, i)
        mesh.setMatrixAt(i, matrix)
    }
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
}

export function beams(material: THREE.Material, lines: readonly Line[]) {
    const up = v(0, 1, 0), turn = new THREE.Quaternion(), dir = v(0, 0, 0)
    return boxes(material, lines.length, (matrix, i) => {
        const [a, b, width] = lines[i], length = dir.subVectors(b, a).length()
        turn.setFromUnitVectors(up, dir.normalize())
        matrix.compose(v(0, 0, 0).addVectors(a, b).multiplyScalar(0.5), turn, v(width, length, width))
    })
}

export const blocks = (material: THREE.Material, list: readonly Block[]) =>
    boxes(material, list.length, (matrix, i) => matrix.compose(list[i][0], new THREE.Quaternion(), list[i][1]))

/** A cable hanging between two points, in short straight pieces. */
export function cable(from: THREE.Vector3, to: THREE.Vector3, sag: number, width: number, pieces = 8): Line[] {
    const at = (t: number) => v(0, 0, 0).lerpVectors(from, to, t).setY(from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * sag)
    return Array.from({ length: pieces }, (_, i) => [at(i / pieces), at((i + 1) / pieces), width])
}

/** A square lattice mast: posts, then a ring and a diagonal on every side of every floor. */
export type Lattice = { x: number; z: number; half: number; foot: number; levels: number; step: number; thick: readonly [post: number, ring: number, brace: number] }

export const corner = ({ x, z, half }: Lattice, i: number, y: number) =>
    v(x + (i === 0 || i === 3 ? -half : half), y, z + (i < 2 ? -half : half))

export function latticeLines(mast: Lattice): Line[] {
    const { foot, levels, step, thick: [post, ring, brace] } = mast, lines: Line[] = []
    for (let i = 0; i < 4; i++) lines.push([corner(mast, i, foot), corner(mast, i, foot + levels * step), post])
    for (let level = 0; level < levels; level++) for (let i = 0; i < 4; i++) {
        const y = foot + level * step, top = y + step, next = (i + 1) % 4
        // The diagonals change direction from floor to floor.
        const [from, to] = level % 2 ? [i, next] : [next, i]
        lines.push([corner(mast, i, top), corner(mast, next, top), ring], [corner(mast, from, y), corner(mast, to, top), brace])
    }
    return lines
}
