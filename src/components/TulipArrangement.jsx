import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { rng } from '../lib/utils'
import { attachWindShader, createWindUniforms, useWindField } from './TulipWind'

const MODEL_URL = '/models/tulips/Tulips-optimized.glb'
const COLORS = ['#a80f2d', '#edbd3f', '#e89bac', '#f4eee0', '#6c3b8f', '#ed7136', '#e8a47f', '#6c1834']
const PETAL_NAMES = /petal|corolla|blossom|bloom|flower[\s_-]*head/i
const TULIP_SCALE = 1.25
const ENTRANCE_RING = createEntranceRingPath()

function createEntranceRingPath() {
  const points = []
  const add = (x, y, nx, ny) => {
    const length = Math.hypot(nx, ny)
    points.push({ x, y, nx: nx / length, ny: ny / length })
  }

  for (let i = 0; i <= 24; i++) add(-3.62, 4.48 * i / 24, -1, 0)
  for (let i = 1; i <= 72; i++) {
    const angle = Math.PI - i / 72 * Math.PI
    add(Math.cos(angle) * 3.62, 4.48 + Math.sin(angle) * 2.25, Math.cos(angle) / 3.62, Math.sin(angle) / 2.25)
  }
  for (let i = 1; i <= 24; i++) add(3.62, 4.48 * (1 - i / 24), 1, 0)

  let totalLength = 0
  for (let i = 0; i < points.length; i++) {
    if (i > 0) totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    points[i].distance = totalLength
  }
  return { points, totalLength }
}

function sampleEntranceRing(distance) {
  const target = distance * ENTRANCE_RING.totalLength
  let next = 1
  while (next < ENTRANCE_RING.points.length - 1 && ENTRANCE_RING.points[next].distance < target) next++

  const a = ENTRANCE_RING.points[next - 1]
  const b = ENTRANCE_RING.points[next]
  const span = b.distance - a.distance || 1
  const t = (target - a.distance) / span
  const nx = THREE.MathUtils.lerp(a.nx, b.nx, t)
  const ny = THREE.MathUtils.lerp(a.ny, b.ny, t)
  const normalLength = Math.hypot(nx, ny) || 1
  return {
    x: THREE.MathUtils.lerp(a.x, b.x, t),
    y: THREE.MathUtils.lerp(a.y, b.y, t),
    nx: nx / normalLength,
    ny: ny / normalLength,
  }
}

function createPlacements(mobile) {
  const random = rng(731)
  const flowers = []
  const layers = mobile ? 2 : 3
  const countPerLayer = mobile ? 120 : 580
  const mobileBoost = mobile ? 1.22 : 1

  for (let layer = 0; layer < layers; layer++) {
    for (let i = 0; i < countPerLayer; i++) {
      const u = THREE.MathUtils.clamp((i + random() * 0.5 + layer * 0.34) / countPerLayer, 0.002, 0.998)
      const point = sampleEntranceRing(u)
      const hanging = random() < 0.12
      const radialOffset = 0.045 + layer * 0.015 + (random() - 0.5) * 0.025
      flowers.push({
        p: [
          point.x + point.nx * radialOffset,
          point.y + point.ny * radialOffset,
          1.35 + layer * 0.34 + random() * 0.18,
        ],
        r: [
          random() * 0.24 - 0.12,
          random() * Math.PI * 2,
          Math.atan2(-point.nx, point.ny) + (hanging ? Math.PI : 0) + random() * 0.2 - 0.1,
        ],
        scale: (0.74 + random() * 0.34) * TULIP_SCALE * mobileBoost,
        color: Math.floor(random() * COLORS.length),
      })
    }
  }

  return flowers
}

function getModelParts(scene) {
  scene.updateMatrixWorld(true)
  const meshes = []
  const parts = []
  const bounds = new THREE.Box3()
  const meshBounds = new THREE.Box3()

  const addPart = (mesh, geometry, material, ownsGeometry = false) => {
    geometry.computeBoundingBox()
    if (!geometry.attributes.uv) {
      const sourcePosition = geometry.attributes.position
      const box = geometry.boundingBox
      const size = box.getSize(new THREE.Vector3())
      const uv = new Float32Array(sourcePosition.count * 2)
      for (let i = 0; i < sourcePosition.count; i++) {
        uv[i * 2] = size.x > 0 ? (sourcePosition.getX(i) - box.min.x) / size.x : 0.5
        uv[i * 2 + 1] = size.y > 0 ? (sourcePosition.getY(i) - box.min.y) / size.y : 0
      }
      geometry = geometry.clone()
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      ownsGeometry = true
    }
    const name = [mesh.name, material?.name].filter(Boolean).join(' ')
    const role = PETAL_NAMES.test(name) ? 'petal' : /leaf/i.test(name) ? 'leaf' : /stem/i.test(name) ? 'stem' : 'other'
    parts.push({
      geometry,
      material,
      matrix: mesh.matrixWorld.clone(),
      bounds: geometry.boundingBox.clone(),
      petals: role === 'petal',
      role,
      name: mesh.name || material?.name || 'unnamed mesh',
      ownsGeometry,
    })
  }

  scene.traverse((object) => {
    if (!object.isMesh || !object.geometry?.attributes?.position) return
    object.geometry.computeBoundingBox()
    meshBounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld)
    bounds.union(meshBounds)
    meshes.push(object)

    if (Array.isArray(object.material) && object.geometry.groups.length) {
      object.material.forEach((material, materialIndex) => {
        const groups = object.geometry.groups.filter((group) => group.materialIndex === materialIndex)
        if (!groups.length) return

        const sourceIndices = object.geometry.index?.array
        const indexCount = sourceIndices?.length ?? object.geometry.attributes.position.count
        const indices = []
        for (const group of groups) {
          const end = Math.min(group.start + group.count, indexCount)
          for (let i = group.start; i < end; i++) indices.push(sourceIndices ? sourceIndices[i] : i)
        }

        const geometry = new THREE.BufferGeometry()
        for (const [name, attribute] of Object.entries(object.geometry.attributes)) {
          geometry.setAttribute(name, attribute)
        }
        geometry.morphAttributes = object.geometry.morphAttributes
        geometry.morphTargetsRelative = object.geometry.morphTargetsRelative
        geometry.setIndex(indices)
        addPart(object, geometry, material, true)
      })
    } else if (!Array.isArray(object.material)) {
      addPart(object, object.geometry, object.material)
    }
  })

  if (!meshes.length || bounds.isEmpty()) {
    return { parts: [], meshCount: meshes.length, scale: 1, center: new THREE.Vector3() }
  }

  const height = bounds.max.y - bounds.min.y
  if (height <= 0) return { parts: [], meshCount: meshes.length, scale: 1, center: new THREE.Vector3() }

  return {
    parts,
    meshCount: meshes.length,
    bounds: bounds.clone(),
    scale: 0.72 / height,
    center: new THREE.Vector3(
      (bounds.min.x + bounds.max.x) / 2,
      bounds.min.y,
      (bounds.min.z + bounds.max.z) / 2,
    ),
  }
}

function createInstances(part, placements, normalization, mobile, modelBounds, windUniforms) {
  const material = Array.isArray(part.material)
    ? part.material.map((source) => source?.clone()).filter(Boolean)
    : part.material?.clone()
  if (!material || (Array.isArray(material) && !material.length)) return null
  for (const cloned of Array.isArray(material) ? material : [material]) {
    if (!cloned.map && cloned.color?.getHex() === 0xffffff) {
      if (part.role === 'leaf') cloned.color.set('#5b7f43')
      if (part.role === 'stem') cloned.color.set('#477341')
    }
    if (cloned.isMeshPhysicalMaterial && part.role === 'petal') {
      cloned.sheen = Math.max(cloned.sheen, 0.14)
      cloned.sheenColor.set('#fff0e9')
      cloned.sheenRoughness = 0.48
    }
    if (cloned.isMeshPhysicalMaterial && part.role === 'leaf') {
      cloned.sheen = Math.max(cloned.sheen, 0.08)
      cloned.sheenColor.set('#d7e8ba')
      cloned.sheenRoughness = 0.62
    }
    attachWindShader(cloned, part, modelBounds, windUniforms)
  }
  const mesh = new THREE.InstancedMesh(part.geometry, material, placements.length)
  mesh.name = `tulip-${part.name}`
  mesh.userData.ownsGeometry = part.ownsGeometry
  mesh.castShadow = !mobile
  mesh.receiveShadow = !mobile
  mesh.frustumCulled = true
  if (!mobile) {
    const depthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: (Array.isArray(material) ? material[0] : material).side,
    })
    attachWindShader(depthMaterial, part, modelBounds, windUniforms, true)
    mesh.customDepthMaterial = depthMaterial
    mesh.userData.customDepthMaterial = depthMaterial
  }

  const flowerTransform = new THREE.Matrix4()
  const matrix = new THREE.Matrix4()
  const rotation = new THREE.Quaternion()
  const position = new THREE.Vector3()
  const scale = new THREE.Vector3()
  const white = new THREE.Color('#ffffff')
  const colors = COLORS.map((color) => new THREE.Color(color))

  placements.forEach((flower, index) => {
    position.set(...flower.p)
    rotation.setFromEuler(new THREE.Euler(...flower.r))
    scale.setScalar(flower.scale)
    flowerTransform.compose(position, rotation, scale)
    matrix.multiplyMatrices(flowerTransform, normalization).multiply(part.matrix)
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, part.petals ? colors[flower.color] : white)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return mesh
}

export default function TulipArrangement({ mobile }) {
  const { scene } = useGLTF(MODEL_URL)
  const placements = useMemo(() => createPlacements(mobile), [mobile])
  const model = useMemo(() => getModelParts(scene), [scene])
  const windUniforms = useMemo(createWindUniforms, [])
  useWindField(windUniforms)
  const petalParts = model.parts.filter((part) => part.petals)
  const normalization = useMemo(() => {
    const scale = new THREE.Matrix4().makeScale(model.scale, model.scale, model.scale)
    const translate = new THREE.Matrix4().makeTranslation(
      -model.center.x * model.scale,
      -model.center.y * model.scale,
      -model.center.z * model.scale,
    )
    return translate.multiply(scale)
  }, [model])
  const instances = useMemo(
    () => model.parts.map((part) => createInstances(part, placements, normalization, mobile, model.bounds, windUniforms)).filter(Boolean),
    [model, placements, normalization, mobile, windUniforms],
  )

  useEffect(() => {
    if (!model.parts.length) {
      const reason = model.meshCount ? 'no usable material groups' : 'no mesh geometry'
      console.error(`The tulip GLB at ${MODEL_URL} loaded with ${reason}.`)
    } else if (!petalParts.length) {
      console.error(`No separately named tulip petal meshes were found in ${MODEL_URL}; no model materials were recolored.`)
    }
    if (petalParts.length && petalParts.length < model.parts.length) {
      console.info(`Tulip petal coloring is limited to ${petalParts.map((part) => part.name).join(', ')}; all other model materials are preserved.`)
    }
  }, [model, petalParts.length])

  useEffect(() => () => {
    instances.forEach((instance) => {
      for (const material of Array.isArray(instance.material) ? instance.material : [instance.material]) {
        material.dispose()
      }
      instance.userData.customDepthMaterial?.dispose()
      if (instance.userData.ownsGeometry) instance.geometry.dispose()
      instance.dispose()
    })
  }, [instances])

  return (
    <group>
      <pointLight position={[0, 6.7, -0.25]} color="#fff1e5" intensity={2.2} distance={12} decay={2} />
      {instances.map((instance) => <primitive key={instance.uuid} object={instance} />)}
    </group>
  )
}

useGLTF.preload(MODEL_URL)
