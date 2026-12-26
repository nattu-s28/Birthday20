import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { BRIDGE_START_DISTANCE, WORLD_PATH_LENGTH } from './worldConfig'

const TULIP_MODEL_URL = '/models/tulips/Tulips-optimized.glb'
const BRIDGE_RAIN_DURATION = 10.0
const FADE_OUT_WINDOW = 3.0
const ROSE_PALETTE = ['#f49bb4', '#f9bdd0', '#e67e9d', '#ffd4e2', '#df6d8f']
const RED_TULIP_PALETTE = ['#d9142c', '#b80e24', '#ef233c', '#9e0b1e', '#f23850']

function createPetalGeometry() {
  // Delicate cupped heart/rose-petal silhouette for the bridge (only 6 triangles per petal!)
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.055)
  shape.quadraticCurveTo(0.058, -0.025, 0.048, 0.032)
  shape.quadraticCurveTo(0.028, 0.068, 0, 0.048)
  shape.quadraticCurveTo(-0.028, 0.068, -0.048, 0.032)
  shape.quadraticCurveTo(-0.058, -0.025, 0, -0.055)
  const geo = new THREE.ShapeGeometry(shape, 4)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    pos.setZ(i, (x * x + y * y) * 6.5)
  }
  geo.computeVertexNormals()
  return geo
}

function extractTulipPetalGeometry(scene) {
  scene.updateMatrixWorld(true)
  let target = null
  scene.traverse((obj) => {
    if (target || !obj.isMesh || !obj.geometry?.attributes?.position) return
    if (/petal_0?1/i.test(obj.name)) target = obj
  })
  if (!target) {
    scene.traverse((obj) => {
      if (target || !obj.isMesh || !obj.geometry?.attributes?.position) return
      if (/petal/i.test(obj.name) || /petal/i.test(obj.material?.name || '')) target = obj
    })
  }
  if (!target) return null
  const geo = target.geometry.clone()
  geo.applyMatrix4(target.matrixWorld)
  geo.computeBoundingBox()
  const box = geo.boundingBox
  const center = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  const maxDim = Math.max(size.x, size.y, size.z, 0.001)
  const targetSize = 0.165
  const s = targetSize / maxDim
  geo.translate(-center.x, -center.y, -center.z)
  geo.scale(s, s, s)
  if (!geo.attributes.normal) geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function createPetalPool(count) {
  return Array.from({ length: count }, () => ({
    active: false,
    x: 0,
    y: -99,
    z: 0,
    vy: 1.4,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    swayAmp: 0.4,
    swayFreq: 1.8,
    phase: 0,
    scale: 1,
  }))
}

function CelebrationTulipPetalRain({ mobile, welcomeStarted, windUniforms }) {
  const { scene } = useGLTF(TULIP_MODEL_URL)
  const count = mobile ? 220 : 460
  const meshRef = useRef(null)

  const assets = useMemo(() => {
    const geometry = extractTulipPetalGeometry(scene) || createPetalGeometry()
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.43,
      metalness: 0.04,
      emissive: '#380812',
      emissiveIntensity: 0.46,
      side: THREE.DoubleSide,
    })
    return { geometry, material, petals: createPetalPool(count) }
  }, [scene, count])

  const stateRef = useRef({ active: false, timeLeft: 0, seeded: false })
  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])
  const euler = useMemo(() => new THREE.Euler(), [])
  const scl = useMemo(() => new THREE.Vector3(), [])
  const colorObj = useMemo(() => new THREE.Color(), [])

  useEffect(() => () => {
    assets.geometry.dispose()
    assets.material.dispose()
  }, [assets])

  const seed = () => {
    const mesh = meshRef.current
    for (let i = 0; i < count; i++) {
      const p = assets.petals[i]
      p.active = true
      p.x = (Math.random() - 0.5) * 17.5
      p.y = 3.8 + Math.random() * 8.2
      p.z = -72.0 + (Math.random() - 0.5) * 19
      p.vy = 1.0 + Math.random() * 0.8
      p.rx = Math.random() * Math.PI * 2
      p.ry = Math.random() * Math.PI * 2
      p.rz = Math.random() * Math.PI * 2
      p.vrx = (Math.random() - 0.5) * 2.4
      p.vry = (Math.random() - 0.5) * 2.0
      p.vrz = (Math.random() - 0.5) * 2.2
      p.swayAmp = 0.35 + Math.random() * 0.55
      p.swayFreq = 1.15 + Math.random() * 1.35
      p.phase = Math.random() * Math.PI * 2
      p.scale = (mobile ? 0.92 : 0.98) + Math.random() * 0.58
      if (mesh) mesh.setColorAt(i, colorObj.set(RED_TULIP_PALETTE[i % RED_TULIP_PALETTE.length]))
    }
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const st = stateRef.current

    const progress = scrollState.cameraPathProgress
    const eased = progress * progress * (3 - 2 * progress)
    const camZ = -eased * WORLD_PATH_LENGTH
    const inCelebration = welcomeStarted || camZ <= -56
    const leftCelebration = !welcomeStarted && camZ > -48

    if (inCelebration) {
      if (!st.active) {
        st.active = true
        st.seeded = true
        seed()
      }
      st.timeLeft = Infinity
    } else if (leftCelebration && st.active) {
      if (st.timeLeft > FADE_OUT_WINDOW) st.timeLeft = FADE_OUT_WINDOW
    }

    if (!st.seeded || st.timeLeft <= 0) {
      if (leftCelebration) st.active = false
      if (mesh.visible) mesh.visible = false
      return
    }

    mesh.visible = true
    if (Number.isFinite(st.timeLeft)) st.timeLeft -= dt

    const windX = windUniforms?.uTulipWindDirection?.value?.x ?? 1
    const windZ = windUniforms?.uTulipWindDirection?.value?.y ?? 0
    const fadeFactor = st.timeLeft < FADE_OUT_WINDOW
      ? Math.max(0, st.timeLeft / FADE_OUT_WINDOW)
      : 1

    for (let i = 0; i < count; i++) {
      const p = assets.petals[i]
      p.y -= p.vy * dt
      p.x += (Math.sin(t * p.swayFreq + p.phase) * p.swayAmp + windX * 0.45) * dt
      p.z += (Math.cos(t * p.swayFreq * 0.75 + p.phase) * p.swayAmp * 0.55 + windZ * 0.28) * dt
      p.rx += p.vrx * dt
      p.ry += p.vry * dt
      p.rz += p.vrz * dt

      if (p.y < -0.12) {
        if (fadeFactor > 0.25) {
          p.y = 9.5 + Math.random() * 2.2
          p.x = (Math.random() - 0.5) * 16.5
          p.z = -72.0 + (Math.random() - 0.5) * 18
        } else {
          p.y = -99
        }
      }

      pos.set(p.x, p.y, p.z)
      euler.set(p.rx, p.ry, p.rz)
      quat.setFromEuler(euler)
      scl.setScalar(Math.max(0.0001, p.scale * fadeFactor))
      matrix.compose(pos, quat, scl)
      mesh.setMatrixAt(i, matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[assets.geometry, assets.material, count]}
      frustumCulled={false}
      visible={false}
      name="celebration-red-tulip-petal-rain"
    />
  )
}

function BridgeRosePetalRain({ mobile, welcomeStarted, windUniforms }) {
  const count = mobile ? 90 : 185
  const meshRef = useRef(null)

  const assets = useMemo(() => {
    const geometry = createPetalGeometry()
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.48,
      metalness: 0.05,
      emissive: '#2a0912',
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
    })
    return { geometry, material, petals: createPetalPool(count) }
  }, [count])

  const stateRef = useRef({ bridgeTriggered: false, timeLeft: 0 })
  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])
  const euler = useMemo(() => new THREE.Euler(), [])
  const scl = useMemo(() => new THREE.Vector3(), [])
  const colorObj = useMemo(() => new THREE.Color(), [])

  useEffect(() => () => {
    assets.geometry.dispose()
    assets.material.dispose()
  }, [assets])

  const seed = () => {
    const mesh = meshRef.current
    for (let i = 0; i < count; i++) {
      const p = assets.petals[i]
      p.active = true
      p.x = (Math.random() - 0.5) * 11.5
      p.y = 3.8 + Math.random() * 8.2
      p.z = -25.5 + (Math.random() - 0.5) * 28
      p.vy = 1.05 + Math.random() * 0.85
      p.rx = Math.random() * Math.PI * 2
      p.ry = Math.random() * Math.PI * 2
      p.rz = Math.random() * Math.PI * 2
      p.vrx = (Math.random() - 0.5) * 2.8
      p.vry = (Math.random() - 0.5) * 2.2
      p.vrz = (Math.random() - 0.5) * 2.5
      p.swayAmp = 0.35 + Math.random() * 0.55
      p.swayFreq = 1.2 + Math.random() * 1.4
      p.phase = Math.random() * Math.PI * 2
      p.scale = (mobile ? 0.95 : 1.0) + Math.random() * 0.65
      if (mesh) mesh.setColorAt(i, colorObj.set(ROSE_PALETTE[i % ROSE_PALETTE.length]))
    }
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const st = stateRef.current

    const progress = scrollState.cameraPathProgress
    const eased = progress * progress * (3 - 2 * progress)
    const camZ = -eased * WORLD_PATH_LENGTH
    const inCelebration = welcomeStarted || camZ <= -56

    if (camZ > -(BRIDGE_START_DISTANCE - 4)) st.bridgeTriggered = false

    if (!inCelebration && !st.bridgeTriggered && camZ <= -(BRIDGE_START_DISTANCE - 1.5) && camZ > -44) {
      st.bridgeTriggered = true
      st.timeLeft = BRIDGE_RAIN_DURATION
      seed()
    }

    if (st.timeLeft <= 0) {
      if (mesh.visible) mesh.visible = false
      return
    }

    mesh.visible = true
    st.timeLeft -= dt
    const windX = windUniforms?.uTulipWindDirection?.value?.x ?? 1
    const windZ = windUniforms?.uTulipWindDirection?.value?.y ?? 0
    const fadeFactor = st.timeLeft < FADE_OUT_WINDOW
      ? Math.max(0, st.timeLeft / FADE_OUT_WINDOW)
      : 1

    for (let i = 0; i < count; i++) {
      const p = assets.petals[i]
      p.y -= p.vy * dt
      p.x += (Math.sin(t * p.swayFreq + p.phase) * p.swayAmp + windX * 0.45) * dt
      p.z += (Math.cos(t * p.swayFreq * 0.75 + p.phase) * p.swayAmp * 0.55 + windZ * 0.28) * dt
      p.rx += p.vrx * dt
      p.ry += p.vry * dt
      p.rz += p.vrz * dt

      if (p.y < 0.25) {
        if (fadeFactor > 0.25) {
          p.y = 8.8 + Math.random() * 2.2
          p.x = (Math.random() - 0.5) * 11.5
          p.z = -25.5 + (Math.random() - 0.5) * 28
        } else {
          p.y = -99
        }
      }

      pos.set(p.x, p.y, p.z)
      euler.set(p.rx, p.ry, p.rz)
      quat.setFromEuler(euler)
      scl.setScalar(Math.max(0.0001, p.scale * fadeFactor))
      matrix.compose(pos, quat, scl)
      mesh.setMatrixAt(i, matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[assets.geometry, assets.material, count]}
      frustumCulled={false}
      visible={false}
      name="bridge-rose-petal-rain"
    />
  )
}

export default function PetalRain({ mobile, welcomeStarted, windUniforms }) {
  return (
    <>
      <BridgeRosePetalRain mobile={mobile} welcomeStarted={welcomeStarted} windUniforms={windUniforms} />
      <Suspense fallback={null}>
        <CelebrationTulipPetalRain mobile={mobile} welcomeStarted={welcomeStarted} windUniforms={windUniforms} />
      </Suspense>
    </>
  )
}
