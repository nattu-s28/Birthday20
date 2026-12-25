import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { rng } from '../../lib/utils'
import { BRIDGE_LENGTH, BRIDGE_START_DISTANCE, WORLD_PATH_LENGTH } from './worldConfig'
import { sampleTunnelArch, tunnelPathBaseY } from './SerialLightTunnel'

// Load all 39 uploaded mini-card photos (p1.jpeg .. p39.jpeg) sorted numerically
const miniCardModules = import.meta.glob('../../images/mini-cards/*.{jpeg,jpg,png,webp}', {
  eager: true,
  import: 'default',
})

const FIRST_FOUR_KEYS = ['p36', 'p33', 'p23', 'p19']

const miniCardByKey = Object.fromEntries(
  Object.entries(miniCardModules).map(([path, url]) => [
    path.match(/([^/\\]+)\.[^.]+$/)?.[1]?.toLowerCase() ?? path,
    url,
  ]),
)

function buildOrderedMiniCards() {
  const pinned = FIRST_FOUR_KEYS.map((key) => miniCardByKey[key]).filter(Boolean)
  const pinnedSet = new Set(FIRST_FOUR_KEYS)
  const rest = Object.entries(miniCardByKey)
    .filter(([key]) => !pinnedSet.has(key))
    .map(([, url]) => url)

  // Fisher-Yates shuffle for all remaining photos
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = rest[i]
    rest[i] = rest[j]
    rest[j] = tmp
  }

  return [...pinned, ...rest]
}

const MINI_CARD_IMAGES = buildOrderedMiniCards()

const TOTAL_CARDS = 39
const ATLAS_COLS = 8
const ATLAS_ROWS = 5 // 40 slots for all 39 unique photos
const FRAME_W = 0.31
const FRAME_H = 0.39
const PHOTO_W = 0.26
const PHOTO_H = 0.32

// 39 distinct tulip bloom hues so every single hanging card has a unique tulip color!
const TULIP_COLORS_39 = Array.from({ length: TOTAL_CARDS }, (_, i) => {
  const hue = (i * 0.618033988749895) % 1 // Golden-ratio spacing for maximum distinctness
  const sat = 0.68 + (i % 3) * 0.11
  const light = 0.54 + (i % 4) * 0.065
  return new THREE.Color().setHSL(hue, sat, Math.min(0.82, light))
})

function createTulipStemGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.012, 0.09, 0.006),
    new THREE.Vector3(0, 0.22, 0),
  ])
  return new THREE.TubeGeometry(curve, 4, 0.013, 5, false)
}

function createTulipLeavesGeo() {
  const positions = []
  const indices = []
  let offset = 0
  for (let leaf = 0; leaf < 3; leaf++) {
    const yaw = leaf * (Math.PI * 2 / 3) + 0.3
    const cosY = Math.cos(yaw)
    const sinY = Math.sin(yaw)
    const rows = [
      { y: 0.02, r: 0.012, halfW: 0.018 },
      { y: 0.09, r: 0.055, halfW: 0.044 },
      { y: 0.17, r: 0.115, halfW: 0.036 },
      { y: 0.23, r: 0.165, halfW: 0.006 },
    ]
    rows.forEach((row, ri) => {
      positions.push(
        row.r * cosY - row.halfW * sinY, row.y, row.r * sinY + row.halfW * cosY,
        row.r * cosY + row.halfW * sinY, row.y, row.r * sinY - row.halfW * cosY,
      )
      if (ri < rows.length - 1) {
        const a = offset + ri * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    })
    offset += rows.length * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function createTulipPetalGeo() {
  const profile = [
    new THREE.Vector2(0.0, 0.205),
    new THREE.Vector2(0.036, 0.215),
    new THREE.Vector2(0.072, 0.255),
    new THREE.Vector2(0.082, 0.31),
    new THREE.Vector2(0.066, 0.365),
    new THREE.Vector2(0.046, 0.39),
  ]
  const geo = new THREE.LatheGeometry(profile, 10)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y > 0.33) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const angle = Math.atan2(z, x)
      pos.setXYZ(i, x * (1 + Math.cos(angle * 5) * 0.07), y + Math.sin(angle * 5) * 0.011, z * (1 + Math.cos(angle * 5) * 0.07))
    }
  }
  geo.computeVertexNormals()
  return geo
}

function createTunnelCardLayout() {
  const random = rng(392026)
  const cards = []
  const startD = 4.6
  const endD = 63.6

  for (let i = 0; i < TOTAL_CARDS; i++) {
    const t = i / (TOTAL_CARDS - 1)
    const d = startD + t * (endD - startD)
    const side = i % 2 === 0 ? -1 : 1
    const baseY = tunnelPathBaseY(d)
    const onBridge = d >= BRIDGE_START_DISTANCE && d <= BRIDGE_START_DISTANCE + BRIDGE_LENGTH
    const scaleX = onBridge ? 1.56 : 1.0
    const scaleY = onBridge ? 1.1 : 1.0

    // Pick hanging anchor right on the curved arch overhead
    const uAnchor = side < 0 ? 0.24 : 0.76
    const [archX, archY] = sampleTunnelArch(uAnchor)
    const pivotX = archX * scaleX * (onBridge ? 0.72 : 0.94)
    const pivotY = baseY + archY * scaleY - 0.06
    const pivotZ = -d

    // Varied organic drop height so cards dance gracefully along the walk (always clear eye-level view!)
    const targetCardCenterY = baseY + (onBridge ? 2.15 : 2.02) + (random() - 0.5) * 0.38
    const ribbonLen = Math.max(0.42, pivotY - (targetCardCenterY + FRAME_H / 2))

    cards.push({
      index: i,
      side,
      d,
      pivot: new THREE.Vector3(pivotX, pivotY, pivotZ),
      ribbonLen,
      // Face slightly inward toward the central walkway so every photo is unmistakably visible!
      baseYaw: side < 0 ? 0.52 : -0.52,
      phase: random() * Math.PI * 2,
      colorIndex: i,
    })
  }

  return cards
}

function createDynamicPhotoGeometry(cards) {
  // 2 faces per card (front + back) × 4 vertices = 8 vertices/card → 312 vertices total in 1 draw call!
  const positions = new Float32Array(cards.length * 8 * 3)
  const uvs = new Float32Array(cards.length * 8 * 2)
  const indices = []

  cards.forEach((card, i) => {
    const slot = i % (ATLAS_COLS * ATLAS_ROWS)
    const col = slot % ATLAS_COLS
    const row = Math.floor(slot / ATLAS_COLS)
    const u0 = col / ATLAS_COLS + 0.002
    const u1 = (col + 1) / ATLAS_COLS - 0.002
    const v1 = 1 - row / ATLAS_ROWS - 0.002
    const v0 = 1 - (row + 1) / ATLAS_ROWS + 0.002

    const vBase = i * 8
    // Front face UVs (facing +Z local)
    uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], vBase * 2)
    indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3)

    // Back face UVs (facing -Z local, un-mirrored so walking backward reads cleanly too!)
    uvs.set([u1, v0, u0, v0, u0, v1, u1, v1], (vBase + 4) * 2)
    indices.push(vBase + 4, vBase + 6, vBase + 5, vBase + 4, vBase + 7, vBase + 6)
  })

  const geo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(positions, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return { geo, posAttr }
}

const LOCAL_PHOTO_CORNERS = [
  // Front (+Z)
  new THREE.Vector3(-PHOTO_W / 2, -PHOTO_H / 2, 0.011),
  new THREE.Vector3(PHOTO_W / 2, -PHOTO_H / 2, 0.011),
  new THREE.Vector3(PHOTO_W / 2, PHOTO_H / 2, 0.011),
  new THREE.Vector3(-PHOTO_W / 2, PHOTO_H / 2, 0.011),
  // Back (-Z)
  new THREE.Vector3(-PHOTO_W / 2, -PHOTO_H / 2, -0.011),
  new THREE.Vector3(PHOTO_W / 2, -PHOTO_H / 2, -0.011),
  new THREE.Vector3(PHOTO_W / 2, PHOTO_H / 2, -0.011),
  new THREE.Vector3(-PHOTO_W / 2, PHOTO_H / 2, -0.011),
]

export default function TunnelPhotoCards({ mobile, windUniforms }) {
  const cards = useMemo(createTunnelCardLayout, [])

  const frameRef = useRef(null)
  const ribbonRef = useRef(null)
  const stemRef = useRef(null)
  const leafRef = useRef(null)
  const petalRef = useRef(null)
  const [atlasTexture, setAtlasTexture] = useState(null)

  // Real damped spring-pendulum physics state per card
  const physicsRef = useRef(null)
  if (!physicsRef.current) {
    physicsRef.current = cards.map(() => ({
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      yawOffset: 0,
      yawVel: 0,
    }))
  }
  const prevCamZRef = useRef(null)

  // Build single GPU Texture Atlas containing all 39 unique photos from src/images/mini-cards/
  useEffect(() => {
    let alive = true
    const tileW = mobile ? 128 : 256
    const tileH = mobile ? 160 : 320 // Portrait 4:5 matching photo frame ratio cleanly!
    const canvas = document.createElement('canvas')
    canvas.width = ATLAS_COLS * tileW
    canvas.height = ATLAS_ROWS * tileH
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#241a24'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false
    setAtlasTexture(texture)

    let dirty = false
    let rafId = 0
    const flush = () => {
      rafId = 0
      if (!alive || !dirty) return
      dirty = false
      texture.needsUpdate = true
    }

    MINI_CARD_IMAGES.slice(0, TOTAL_CARDS).forEach((src, slot) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        if (!alive) return
        const col = slot % ATLAS_COLS
        const row = Math.floor(slot / ATLAS_COLS)
        const dx = col * tileW
        const dy = row * tileH
        // Aspect-preserved cover crop biased slightly upward so faces/heads stay fully visible
        const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight)
        const dstAspect = tileW / tileH
        let sx = 0
        let sy = 0
        let sw = img.naturalWidth
        let sh = img.naturalHeight
        if (srcAspect > dstAspect) {
          sw = img.naturalHeight * dstAspect
          sx = (img.naturalWidth - sw) / 2
        } else {
          sh = img.naturalWidth / dstAspect
          sy = (img.naturalHeight - sh) * 0.25
        }
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, tileW, tileH)
        dirty = true
        if (!rafId) rafId = requestAnimationFrame(flush)
      }
      img.src = src
    })

    return () => {
      alive = false
      if (rafId) cancelAnimationFrame(rafId)
      texture.dispose()
    }
  }, [mobile])

  const assets = useMemo(() => {
    const frameGeo = new THREE.BoxGeometry(FRAME_W, FRAME_H, 0.018)
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#15151a',
      roughness: 0.4,
      metalness: 0.3,
    })

    const ribbonGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 5)
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: '#f7f3ec',
      emissive: '#3e3528',
      emissiveIntensity: 0.35,
      roughness: 0.52,
    })

    const stemGeo = createTulipStemGeo()
    const stemMat = new THREE.MeshStandardMaterial({ color: '#3f763c', roughness: 0.72 })

    const leafGeo = createTulipLeavesGeo()
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#4c8b44',
      emissive: '#112512',
      emissiveIntensity: 0.35,
      roughness: 0.68,
      side: THREE.DoubleSide,
    })

    const petalGeo = createTulipPetalGeo()
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.38,
      emissive: '#22141b',
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
    })

    const { geo: photoGeo, posAttr: photoPosAttr } = createDynamicPhotoGeometry(cards)

    return {
      frameGeo, frameMat,
      ribbonGeo, ribbonMat,
      stemGeo, stemMat,
      leafGeo, leafMat,
      petalGeo, petalMat,
      photoGeo, photoPosAttr,
    }
  }, [cards])

  // Apply unique 39 tulip colors once
  useEffect(() => {
    if (!petalRef.current) return
    cards.forEach((card, i) => {
      petalRef.current.setColorAt(i, TULIP_COLORS_39[card.colorIndex])
    })
    if (petalRef.current.instanceColor) petalRef.current.instanceColor.needsUpdate = true
  }, [cards])

  useEffect(() => () => {
    assets.frameGeo.dispose()
    assets.frameMat.dispose()
    assets.ribbonGeo.dispose()
    assets.ribbonMat.dispose()
    assets.stemGeo.dispose()
    assets.stemMat.dispose()
    assets.leafGeo.dispose()
    assets.leafMat.dispose()
    assets.petalGeo.dispose()
    assets.petalMat.dispose()
    assets.photoGeo.dispose()
  }, [assets])

  // Reusable scratch objects (zero per-frame GC allocation!)
  const tmpPivotMat = useMemo(() => new THREE.Matrix4(), [])
  const tmpOffsetMat = useMemo(() => new THREE.Matrix4(), [])
  const tmpFinalMat = useMemo(() => new THREE.Matrix4(), [])
  const tmpQuat = useMemo(() => new THREE.Quaternion(), [])
  const tmpEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), [])
  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpScl = useMemo(() => new THREE.Vector3(), [])
  const tmpPivotPos = useMemo(() => new THREE.Vector3(), [])
  const tmpCorner = useMemo(() => new THREE.Vector3(), [])
  const idQuat = useMemo(() => new THREE.Quaternion(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const frames = frameRef.current
    const ribbons = ribbonRef.current
    const stems = stemRef.current
    const leaves = leafRef.current
    const petals = petalRef.current
    if (!frames || !ribbons || !stems || !leaves || !petals) return

    // Compute camera Z inside BirthdayWorld local coordinates (matches CameraRig path)
    const progress = scrollState.cameraPathProgress
    const eased = progress * progress * (3 - 2 * progress)
    const camLocalZ = -eased * WORLD_PATH_LENGTH
    const prevZ = prevCamZRef.current ?? camLocalZ
    const camVelZ = THREE.MathUtils.clamp((camLocalZ - prevZ) / Math.max(dt, 1 / 120), -18, 18)
    prevCamZRef.current = camLocalZ

    const windX = windUniforms?.uTulipWindDirection?.value?.x ?? 1
    const windZ = windUniforms?.uTulipWindDirection?.value?.y ?? 0
    const windStrength = windUniforms?.uTulipWindStrength?.value ?? 0.24

    const posArray = assets.photoPosAttr.array
    const kSpring = 11.5 // Pendulum restoring stiffness
    const damping = 3.2  // Smooth silky damping

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i]
      const phys = physicsRef.current[i]

      // Smooth slow zig-zag gliding wave along with the live breeze direction
      const zigWave = Math.sin(t * 0.46 + card.phase) * 0.72 + Math.sin(t * 0.92 + card.phase * 1.35) * 0.28
      const zigVel = Math.cos(t * 0.46 + card.phase) * 0.33 + Math.cos(t * 0.92 + card.phase * 1.35) * 0.26
      const zigDriftX = zigWave * 0.26 * card.side + windX * windStrength * 0.14
      const zigDriftZ = Math.sin(t * 0.34 + card.phase * 0.8) * 0.18 + windZ * windStrength * 0.1
      const bobY = Math.sin(t * 0.68 + card.phase * 1.1) * 0.055

      // Natural breeze torque coupled gently to the zig-zag air motion
      const gust = Math.sin(t * 0.95 + card.phase) * 0.6 + Math.sin(t * 1.85 + card.phase * 1.7) * 0.4
      const windPitchTorque = windZ * windStrength * 0.55 + gust * 0.14 + Math.cos(t * 0.34 + card.phase * 0.8) * 0.08
      const windRollTorque = windX * windStrength * 0.5 + zigVel * 0.28 * card.side

      // Air wake impulse from visitor walking past the card!
      const dz = card.pivot.z - camLocalZ
      const proximity = Math.exp(-(dz * dz) / 14.0) // strong within ~3.7m as you pass
      const wakePush = camVelZ * proximity * 0.22
      const wakeSide = camVelZ * proximity * card.side * 0.08
      const wakeTwist = camVelZ * proximity * card.side * 0.055

      // Semi-implicit Euler damped pendulum update
      const pitchAccel = -kSpring * phys.pitch - damping * phys.pitchVel + windPitchTorque + wakePush
      const rollAccel = -kSpring * phys.roll - damping * phys.rollVel + windRollTorque + wakeSide
      const yawAccel = -7.0 * phys.yawOffset - 3.6 * phys.yawVel + zigWave * 0.22 + gust * 0.1 + wakeTwist

      phys.pitchVel += pitchAccel * dt
      phys.pitch = THREE.MathUtils.clamp(phys.pitch + phys.pitchVel * dt, -0.4, 0.4)

      phys.rollVel += rollAccel * dt
      phys.roll = THREE.MathUtils.clamp(phys.roll + phys.rollVel * dt, -0.34, 0.34)

      phys.yawVel += yawAccel * dt
      // Keep yaw strictly clamped so the photo ALWAYS stays clearly visible toward the walkway!
      phys.yawOffset = THREE.MathUtils.clamp(phys.yawOffset + phys.yawVel * dt, -0.32, 0.32)

      // World pivot matrix gliding smoothly in slow zig-zag with air
      tmpPivotPos.set(card.pivot.x + zigDriftX, card.pivot.y + bobY, card.pivot.z + zigDriftZ)
      tmpEuler.set(phys.pitch, card.baseYaw + phys.yawOffset, phys.roll, 'YXZ')
      tmpQuat.setFromEuler(tmpEuler)
      tmpScl.set(1, 1, 1)
      tmpPivotMat.compose(tmpPivotPos, tmpQuat, tmpScl)

      // 1) Hanging ribbon from pivot down to top of frame
      tmpPos.set(0, -card.ribbonLen / 2, 0)
      tmpScl.set(1, card.ribbonLen, 1)
      tmpOffsetMat.compose(tmpPos, idQuat, tmpScl)
      tmpFinalMat.multiplyMatrices(tmpPivotMat, tmpOffsetMat)
      ribbons.setMatrixAt(i, tmpFinalMat)

      // 2) Black matte card frame hanging cleanly below ribbon
      const cardCenterLocalY = -(card.ribbonLen + FRAME_H / 2)
      tmpPos.set(0, cardCenterLocalY, 0)
      tmpScl.set(1, 1, 1)
      tmpOffsetMat.compose(tmpPos, idQuat, tmpScl)
      tmpFinalMat.multiplyMatrices(tmpPivotMat, tmpOffsetMat)
      frames.setMatrixAt(i, tmpFinalMat)

      // 3) Dynamic front & back photo quads updated in the SAME transform (1 single draw call!)
      const vBase = i * 8 * 3
      for (let c = 0; c < 8; c++) {
        tmpCorner.copy(LOCAL_PHOTO_CORNERS[c]).applyMatrix4(tmpFinalMat)
        const idx = vBase + c * 3
        posArray[idx] = tmpCorner.x
        posArray[idx + 1] = tmpCorner.y
        posArray[idx + 2] = tmpCorner.z
      }

      // 4) Uniquely colored 3D tulip with green leaves mounted gracefully right on top of the frame clip!
      tmpPos.set(0, -card.ribbonLen - 0.015, 0.016)
      tmpScl.setScalar(0.68)
      tmpOffsetMat.compose(tmpPos, idQuat, tmpScl)
      tmpFinalMat.multiplyMatrices(tmpPivotMat, tmpOffsetMat)
      stems.setMatrixAt(i, tmpFinalMat)
      leaves.setMatrixAt(i, tmpFinalMat)
      petals.setMatrixAt(i, tmpFinalMat)
    }

    ribbons.instanceMatrix.needsUpdate = true
    frames.instanceMatrix.needsUpdate = true
    stems.instanceMatrix.needsUpdate = true
    leaves.instanceMatrix.needsUpdate = true
    petals.instanceMatrix.needsUpdate = true
    assets.photoPosAttr.needsUpdate = true
  })

  return (
    <group name="tunnel-photo-cards-39">
      <instancedMesh ref={ribbonRef} args={[assets.ribbonGeo, assets.ribbonMat, TOTAL_CARDS]} frustumCulled={false} />
      <instancedMesh ref={frameRef} args={[assets.frameGeo, assets.frameMat, TOTAL_CARDS]} frustumCulled={false} />
      <instancedMesh ref={stemRef} args={[assets.stemGeo, assets.stemMat, TOTAL_CARDS]} frustumCulled={false} />
      <instancedMesh ref={leafRef} args={[assets.leafGeo, assets.leafMat, TOTAL_CARDS]} frustumCulled={false} />
      <instancedMesh ref={petalRef} args={[assets.petalGeo, assets.petalMat, TOTAL_CARDS]} frustumCulled={false} />
      {atlasTexture && (
        <mesh geometry={assets.photoGeo} frustumCulled={false}>
          <meshBasicMaterial map={atlasTexture} color="#f5f1ea" />
        </mesh>
      )}
    </group>
  )
}
