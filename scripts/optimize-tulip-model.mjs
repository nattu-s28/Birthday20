import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { SimplifyModifier } from 'three/examples/jsm/modifiers/SimplifyModifier.js'

const sourcePath = new URL('../public/models/tulips/Tulips.glb', import.meta.url)
const outputPath = new URL('../public/models/tulips/Tulips-optimized.glb', import.meta.url)
const TARGET_VERTEX_RATIO = 0.05

class NodeFileReader {
  result = null
  onloadend = null

  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result
      this.onloadend?.()
    })
  }
}

globalThis.FileReader = NodeFileReader

const source = await readFile(sourcePath)
const arrayBuffer = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength)
const { scene } = await new GLTFLoader().parseAsync(arrayBuffer, '')
const modifier = new SimplifyModifier()
let beforeTriangles = 0
let afterTriangles = 0
let meshCount = 0

scene.traverse((object) => {
  if (!object.isMesh) return
  if (Array.isArray(object.material) || object.geometry.groups.length) {
    throw new Error(`Cannot safely simplify multi-material mesh "${object.name}".`)
  }

  const geometry = object.geometry
  const positionCount = geometry.attributes.position.count
  const triangleCount = geometry.index ? geometry.index.count / 3 : positionCount / 3
  const targetVertexCount = Math.max(64, Math.ceil(positionCount * TARGET_VERTEX_RATIO))
  const simplified = modifier.modify(geometry, Math.max(0, positionCount - targetVertexCount))

  simplified.computeBoundingBox()
  simplified.computeBoundingSphere()
  object.geometry = simplified
  beforeTriangles += triangleCount
  afterTriangles += simplified.index.count / 3
  meshCount++
})

if (meshCount === 0 || beforeTriangles === 0 || afterTriangles === 0) {
  throw new Error('The Blender model did not contain usable mesh geometry.')
}

const exported = await new GLTFExporter().parseAsync(scene, { binary: true })
await writeFile(outputPath, Buffer.from(exported))

console.log(`Optimized ${meshCount} meshes: ${beforeTriangles.toLocaleString()} to ${afterTriangles.toLocaleString()} triangles (${Math.round((1 - afterTriangles / beforeTriangles) * 100)}% reduction).`)
console.log(`Wrote ${fileURLToPath(outputPath)}.`)
