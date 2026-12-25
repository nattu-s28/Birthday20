import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { BRIDGE_START_DISTANCE, WORLD_PATH_LENGTH } from './worldConfig'

const BRIDGE_RAIN_DURATION = 10.0
const CELEBRATION_RAIN_DURATION = 60.0 // 1 full minute in Celebration Area
const FADE_OUT_WINDOW = 3.0
const ROSE_PALETTE = ['#f49bb4', '#f9bdd0', '#e67e9d', '#ffd4e2', '#df6d8f']
const RED_PALETTE = ['#d11432', '#b30d27', '#eb2342', '#990b21', '#f03852']

function createPetalGeometry() {
  // Delicate cupped heart/rose-petal silhouette (only 6 triangles per petal!)
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.055)
  shape.quadraticCurveTo(0.058, -0.025, 0.048, 0.032)
  shape.quadraticCurveTo(0.028, 0.068, 0, 0.048)
  shape.quadraticCurveTo(-0.028, 0.068, -0.048, 0.032)
  shape.quadraticCurveTo(-0.058, -0.025, 0, -0.055)
  const geo = new THREE.ShapeGeometry(shape, 4)
  // Slight gentle cup curvature so petals catch moonlight as they tumble
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    pos.setZ(i, (x * x + y * y) * 6.5)
  }
  geo.computeVertexNormals()
  return geo
}

export default function PetalRain({ mobile, welcomeStarted, windUniforms }) {
  const bridgeCount = mobile ? 90 : 185
  const celebrationCount = mobile ? 220 : 460
  const maxCount = celebrationCount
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
    const petals = Array.from({ length: maxCount }, () => ({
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
    return { geometry, material, petals }
  }, [maxCount])

  const stateRef = useRef({
    bridgeTriggered: false,
    celebrationTriggered: false,
    activeMode: null, // 'rose' | 'red' | null
    activeCount: 0,
    timeLeft: 0,
  })

  // Reusable scratch objects (zero per-frame GC allocation!)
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

  const seedPetals = (mode, targetCount, centerZ, spreadX, spreadZ, baseY) => {
    const palette = mode === 'red' ? RED_PALETTE : ROSE_PALETTE
    const mesh = meshRef.current
    if (mesh) mesh.count = targetCount
    for (let i = 0; i < targetCount; i++) {
      const p = assets.petals[i]
      p.active = true
      p.x = (Math.random() - 0.5) * spreadX
      p.y = baseY + Math.random() * 8.2
      p.z = centerZ + (Math.random() - 0.5) * spreadZ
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
      if (mesh) mesh.setColorAt(i, colorObj.set(palette[i % palette.length]))
    }
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const st = stateRef.current

    // Compute camera Z in BirthdayWorld local space
    const progress = scrollState.cameraPathProgress
    const eased = progress * progress * (3 - 2 * progress)
    const camZ = -eased * WORLD_PATH_LENGTH

    // Reset hysteresis if she walks back before each zone
    if (camZ > -(BRIDGE_START_DISTANCE - 4)) st.bridgeTriggered = false
    if (camZ > -48) st.celebrationTriggered = false

    // Trigger 10s ROSE petal rain when entering the bridge
    if (!st.bridgeTriggered && camZ <= -(BRIDGE_START_DISTANCE - 1.5) && camZ > -44) {
      st.bridgeTriggered = true
      st.activeMode = 'rose'
      st.activeCount = bridgeCount
      st.timeLeft = BRIDGE_RAIN_DURATION
      seedPetals('rose', bridgeCount, -25.5, 11.5, 28, 3.8)
    }

    // Trigger 1-minute lush RED petal rain when entering the Celebration Area
    if (!st.celebrationTriggered && (welcomeStarted || camZ <= -56)) {
      st.celebrationTriggered = true
      st.activeMode = 'red'
      st.activeCount = celebrationCount
      st.timeLeft = CELEBRATION_RAIN_DURATION
      seedPetals('red', celebrationCount, -72.0, 17.5, 19, 3.8)
    }

    // Idle when neither 10-second rain is active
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

    const isRed = st.activeMode === 'red'
    const minY = isRed ? -0.12 : 0.25
    const resetTopY = isRed ? 9.5 : 8.8
    const centerZ = isRed ? -72.0 : -25.5
    const spreadX = isRed ? 16.5 : 11.5
    const spreadZ = isRed ? 18 : 28

    for (let i = 0; i < st.activeCount; i++) {
      const p = assets.petals[i]
      p.y -= p.vy * dt
      p.x += (Math.sin(t * p.swayFreq + p.phase) * p.swayAmp + windX * 0.45) * dt
      p.z += (Math.cos(t * p.swayFreq * 0.75 + p.phase) * p.swayAmp * 0.55 + windZ * 0.28) * dt
      p.rx += p.vrx * dt
      p.ry += p.vry * dt
      p.rz += p.vrz * dt

      // Continuously recycle falling petals while inside the 10-second window
      if (p.y < minY) {
        if (fadeFactor > 0.25) {
          p.y = resetTopY + Math.random() * 2.2
          p.x = (Math.random() - 0.5) * spreadX
          p.z = centerZ + (Math.random() - 0.5) * spreadZ
        } else {
          p.y = -99
        }
      }

      const s = p.scale * fadeFactor
      pos.set(p.x, p.y, p.z)
      euler.set(p.rx, p.ry, p.rz)
      quat.setFromEuler(euler)
      scl.setScalar(Math.max(0.0001, s))
      matrix.compose(pos, quat, scl)
      mesh.setMatrixAt(i, matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[assets.geometry, assets.material, maxCount]}
      frustumCulled={false}
      visible={false}
      name="bridge-celebration-petal-rain"
    />
  )
}
