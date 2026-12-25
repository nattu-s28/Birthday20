import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { rng } from '../../lib/utils'
import { attachWindShader } from '../TulipWind'
import { isExcludedFromMeadow, isOutsideVision, WORLD_EXCLUSIONS } from './worldConfig'

const MODEL_URL = '/models/tulips/Tulips-optimized.glb'
const GROUND_Y = -0.23
const PETAL_COLORS = [
  '#e98aad',
  '#fff5ec',
  '#b998df',
  '#f0a781',
  '#dc5a85',
  '#f7d7de',
  '#f4c678',
  '#d2779b',
]
const LEAF_COLORS = ['#3f743b', '#4d8342', '#5b8f48']
const STEM_COLORS = ['#3e703a', '#4d7f42']

function createStemGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.014, 0.3, 0.008),
    new THREE.Vector3(0.005, 0.62, -0.006),
    new THREE.Vector3(0, 0.84, 0),
  ])
  const geo = new THREE.TubeGeometry(curve, 3, 0.022, 5, false)
  geo.computeBoundingBox()
  return geo
}

function createLeafGeometry() {
  const positions = []
  const uvs = []
  const indices = []
  let vertexOffset = 0

  for (let leaf = 0; leaf < 3; leaf++) {
    const yaw = leaf * (Math.PI * 2 / 3) + (leaf === 1 ? 0.18 : 0)
    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    const rows = [
      { y: 0.03, r: 0.018, halfW: 0.032, v: 0 },
      { y: 0.24, r: 0.11, halfW: 0.088, v: 0.36 },
      { y: 0.48, r: 0.22, halfW: 0.072, v: 0.72 },
      { y: 0.64, r: 0.31, halfW: 0.008, v: 1 },
    ]

    rows.forEach((row, ri) => {
      const leftX = row.r * cosY - row.halfW * sinY
      const leftZ = row.r * sinY + row.halfW * cosY
      const rightX = row.r * cosY + row.halfW * sinY
      const rightZ = row.r * sinY - row.halfW * cosY
      positions.push(leftX, row.y, leftZ, rightX, row.y, rightZ)
      uvs.push(0.25, row.v, 0.75, row.v)
      if (ri < rows.length - 1) {
        const a = vertexOffset + ri * 2
        const b = a + 1
        const c = a + 2
        const d = a + 3
        indices.push(a, b, c, b, d, c)
      }
    })
    vertexOffset += rows.length * 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  return geo
}

function createPetalCupGeometry() {
  const profile = [
    new THREE.Vector2(0.0, 0.79),
    new THREE.Vector2(0.068, 0.81),
    new THREE.Vector2(0.145, 0.89),
    new THREE.Vector2(0.165, 1.0),
    new THREE.Vector2(0.132, 1.12),
    new THREE.Vector2(0.095, 1.17),
  ]
  const geo = new THREE.LatheGeometry(profile, 10)
  const pos = geo.attributes.position
  // Subtle organic 5-petal rim scallop for unmistakable tulip silhouette
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y > 1.05) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const angle = Math.atan2(z, x)
      const lobe = Math.sin(angle * 5) * 0.018
      const pull = 1 + Math.cos(angle * 5) * 0.06
      pos.setXYZ(i, x * pull, y + lobe, z * pull)
    }
  }
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  return geo
}

function pickDriftColorIndex(x, z, random) {
  const wave = Math.sin(x * 0.13 + z * 0.07) * 0.55
    + Math.cos(x * 0.055 - z * 0.145) * 0.45
    + (random() - 0.5) * 0.45
  const normalized = THREE.MathUtils.clamp((wave + 1.2) / 2.4, 0, 0.999)
  return Math.floor(normalized * PETAL_COLORS.length)
}

function createMeadowPlacements(mobile) {
  const random = rng(88421)
  const placements = []
  const innerSpacing = mobile ? 0.48 : 0.34
  const innerHalfX = mobile ? 14 : 18
  const outerSpacing = mobile ? 0.85 : 0.62
  const outerHalfX = mobile ? 24 : 28

  // Dense inner carpet strictly inside the visible corridor at natural tulip height (1/3 previous size)
  for (let z = -86; z <= 2; z += innerSpacing) {
    for (let x = -innerHalfX; x <= innerHalfX; x += innerSpacing) {
      const px = x + (random() - 0.5) * innerSpacing * 0.72
      const pz = z + (random() - 0.5) * innerSpacing * 0.72
      if (isOutsideVision(px, pz, mobile) || isExcludedFromMeadow(px, pz)) continue
      placements.push({
        x: px,
        z: pz,
        rotY: random() * Math.PI * 2,
        tiltX: (random() - 0.5) * 0.14,
        tiltZ: (random() - 0.5) * 0.14,
        scale: (mobile ? 0.34 : 0.30) + random() * 0.15,
        colorIndex: pickDriftColorIndex(px, pz, random),
        leafIndex: Math.floor(random() * LEAF_COLORS.length),
        stemIndex: Math.floor(random() * STEM_COLORS.length),
      })
    }
  }

  // Outer visible carpet stopping cleanly at hills & camera frustum bounds
  for (let z = -86; z <= 2; z += outerSpacing) {
    for (let x = -outerHalfX; x <= outerHalfX; x += outerSpacing) {
      if (Math.abs(x) < innerHalfX) continue
      const px = x + (random() - 0.5) * outerSpacing * 0.78
      const pz = z + (random() - 0.5) * outerSpacing * 0.78
      if (isOutsideVision(px, pz, mobile) || isExcludedFromMeadow(px, pz)) continue
      placements.push({
        x: px,
        z: pz,
        rotY: random() * Math.PI * 2,
        tiltX: (random() - 0.5) * 0.16,
        tiltZ: (random() - 0.5) * 0.16,
        scale: (mobile ? 0.42 : 0.38) + random() * 0.16,
        colorIndex: pickDriftColorIndex(px, pz, random),
        leafIndex: Math.floor(random() * LEAF_COLORS.length),
        stemIndex: Math.floor(random() * STEM_COLORS.length),
      })
    }
  }

  return placements
}

function createHeroPlacements(mobile) {
  const random = rng(2846)
  const placements = []
  const step = mobile ? 1.5 : 0.75
  const { pathHalfWidth } = WORLD_EXCLUSIONS

  // High-detail Blender GLB tulips right along the walking path edge (never on bridge)
  for (let z = 1; z >= -66; z -= step) {
    for (const side of [-1, 1]) {
      const px = side * (pathHalfWidth + 0.12 + random() * 0.52)
      const pz = z + (random() - 0.5) * step * 0.65
      if (isOutsideVision(px, pz, mobile) || isExcludedFromMeadow(px, pz)) continue
      placements.push({
        x: px,
        z: pz,
        rotY: random() * Math.PI * 2,
        tiltX: (random() - 0.5) * 0.1,
        tiltZ: (random() - 0.5) * 0.12,
        scale: 0.25 + random() * 0.11,
        colorIndex: pickDriftColorIndex(px, pz, random),
        leafIndex: Math.floor(random() * LEAF_COLORS.length),
        stemIndex: Math.floor(random() * STEM_COLORS.length),
      })
    }
  }

  return placements
}

function MeadowTulipCarpet({ mobile, windUniforms }) {
  const placements = useMemo(() => createMeadowPlacements(mobile), [mobile])

  const assets = useMemo(() => {
    const stemGeo = createStemGeometry()
    const leafGeo = createLeafGeometry()
    const petalGeo = createPetalCupGeometry()
    const plantBounds = new THREE.Box3(
      new THREE.Vector3(-0.32, 0, -0.32),
      new THREE.Vector3(0.32, 1.18, 0.32),
    )

    const stemMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 })
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.72,
      emissive: '#0e2214',
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    })
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.42,
      emissive: '#221520',
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    })

    if (windUniforms) {
      attachWindShader(stemMat, { bounds: stemGeo.boundingBox, role: 'stem', name: 'meadow-stem' }, plantBounds, windUniforms, false, 0.16)
      attachWindShader(leafMat, { bounds: leafGeo.boundingBox, role: 'leaf', name: 'meadow-leaf' }, plantBounds, windUniforms, false, 0.16)
      attachWindShader(petalMat, { bounds: petalGeo.boundingBox, role: 'petal', name: 'meadow-petal' }, plantBounds, windUniforms, false, 0.16)
    }

    const count = placements.length
    const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, count)
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, count)
    const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, count)

    stemMesh.name = 'meadow-tulip-stems'
    leafMesh.name = 'meadow-tulip-leaves'
    petalMesh.name = 'meadow-tulip-petals'

    const matrix = new THREE.Matrix4()
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const scl = new THREE.Vector3()
    const petalCols = PETAL_COLORS.map((hex) => new THREE.Color(hex))
    const leafCols = LEAF_COLORS.map((hex) => new THREE.Color(hex))
    const stemCols = STEM_COLORS.map((hex) => new THREE.Color(hex))

    placements.forEach((p, i) => {
      pos.set(p.x, GROUND_Y, p.z)
      euler.set(p.tiltX, p.rotY, p.tiltZ)
      quat.setFromEuler(euler)
      scl.setScalar(p.scale)
      matrix.compose(pos, quat, scl)
      stemMesh.setMatrixAt(i, matrix)
      leafMesh.setMatrixAt(i, matrix)
      petalMesh.setMatrixAt(i, matrix)
      stemMesh.setColorAt(i, stemCols[p.stemIndex])
      leafMesh.setColorAt(i, leafCols[p.leafIndex])
      petalMesh.setColorAt(i, petalCols[p.colorIndex])
    })

    for (const mesh of [stemMesh, leafMesh, petalMesh]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.frustumCulled = false
    }

    return {
      meshes: [stemMesh, leafMesh, petalMesh],
      geometries: [stemGeo, leafGeo, petalGeo],
      materials: [stemMat, leafMat, petalMat],
    }
  }, [placements, windUniforms])

  useEffect(() => () => {
    assets.meshes.forEach((m) => m.dispose())
    assets.geometries.forEach((g) => g.dispose())
    assets.materials.forEach((m) => m.dispose())
  }, [assets])

  return assets.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)
}

function HeroBorderTulips({ mobile, windUniforms }) {
  const { scene } = useGLTF(MODEL_URL)
  const placements = useMemo(() => createHeroPlacements(mobile), [mobile])

  const instances = useMemo(() => {
    scene.updateMatrixWorld(true)
    const bounds = new THREE.Box3()
    const sourceMeshes = []
    const meshBounds = new THREE.Box3()

    scene.traverse((object) => {
      if (!object.isMesh || !object.geometry?.attributes?.position) return
      object.geometry.computeBoundingBox()
      meshBounds.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld)
      bounds.union(meshBounds)
      sourceMeshes.push(object)
    })

    const height = bounds.max.y - bounds.min.y
    if (!sourceMeshes.length || height <= 0 || !placements.length) return []

    const center = bounds.getCenter(new THREE.Vector3())
    const normalization = new THREE.Matrix4()
      .makeTranslation(-center.x, -bounds.min.y, -center.z)
      .multiply(new THREE.Matrix4().makeScale(1.18 / height, 1.18 / height, 1.18 / height))

    const placementsWithMatrices = placements.map((p) => {
      const placementMatrix = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, GROUND_Y, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tiltX, p.rotY, p.tiltZ)),
        new THREE.Vector3().setScalar(p.scale),
      )
      return {
        ...p,
        matrix: new THREE.Matrix4().multiplyMatrices(placementMatrix, normalization),
      }
    })

    return sourceMeshes.map((source) => {
      const materials = Array.isArray(source.material)
        ? source.material.map((material) => material.clone())
        : source.material.clone()
      const sourceMaterials = Array.isArray(source.material) ? source.material : [source.material]
      const materialNames = sourceMaterials.map((material) => material.name).join(' ')
      const partName = `${source.name} ${materialNames}`
      const role = /petal|corolla|blossom|bloom|flower[\s_-]*head/i.test(partName)
        ? 'petal'
        : /leaf/i.test(partName)
          ? 'leaf'
          : /stem/i.test(partName)
            ? 'stem'
            : 'other'
      const part = {
        geometry: source.geometry,
        bounds: source.geometry.boundingBox.clone(),
        role,
        name: source.name || materialNames || 'tulip-part',
      }
      for (const material of Array.isArray(materials) ? materials : [materials]) {
        if (material.color && role !== 'other') material.color.set('#ffffff')
        if (role === 'petal' && material.emissive) {
          material.emissive.set('#221520')
          material.emissiveIntensity = 0.45
        }
        if (windUniforms) attachWindShader(material, part, bounds, windUniforms, false, 0.16)
      }

      const instance = new THREE.InstancedMesh(source.geometry, materials, placements.length)
      instance.name = `hero-garden-${source.name || 'tulip-part'}`
      instance.castShadow = false
      instance.receiveShadow = false
      instance.frustumCulled = false

      const matrix = new THREE.Matrix4()
      const tint = new THREE.Color()
      placementsWithMatrices.forEach((placement, index) => {
        matrix.multiplyMatrices(placement.matrix, source.matrixWorld)
        instance.setMatrixAt(index, matrix)
        const color = role === 'petal'
          ? PETAL_COLORS[placement.colorIndex]
          : role === 'leaf'
            ? LEAF_COLORS[placement.leafIndex]
            : role === 'stem'
              ? STEM_COLORS[placement.stemIndex]
              : '#ffffff'
        tint.set(color)
        instance.setColorAt(index, tint)
      })
      instance.instanceMatrix.needsUpdate = true
      if (instance.instanceColor) instance.instanceColor.needsUpdate = true
      return instance
    })
  }, [scene, placements, windUniforms])

  useEffect(() => () => {
    instances.forEach((instance) => {
      for (const material of Array.isArray(instance.material) ? instance.material : [instance.material]) {
        material.dispose()
      }
      instance.dispose()
    })
  }, [instances])

  return instances.map((instance) => <primitive key={instance.uuid} object={instance} />)
}

export default function GardenTulips({ mobile, windUniforms }) {
  return (
    <group>
      <MeadowTulipCarpet mobile={mobile} windUniforms={windUniforms} />
      <HeroBorderTulips mobile={mobile} windUniforms={windUniforms} />
    </group>
  )
}

useGLTF.preload(MODEL_URL)
