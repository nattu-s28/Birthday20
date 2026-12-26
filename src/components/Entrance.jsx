import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Scatter from './Scatter'
import TulipArrangement from './TulipArrangement'
import { DIM } from '../lib/utils'
import { getGraphicsProfile, getSafeAnisotropy } from '../lib/graphicsProfile'

const WALL_POSTER_URL = '/images/entrance-wall-poster.webp'
const WALL_PARCHMENT = '#eadcc3'
const WALL_BURGUNDY = '#4a0f20'

function createEntranceHeartShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.22)
  s.bezierCurveTo(-0.32, 0.03, -0.28, 0.28, 0, 0.12)
  s.bezierCurveTo(0.28, 0.28, 0.32, 0.03, 0, -0.22)
  return s
}

// Exact tulip arch opening dimensions so the arched double doors seal it with ZERO gap
const ARCH_DOOR_HALF_W = 3.55
const ARCH_DOOR_SPRING_Y = 4.48
const ARCH_DOOR_RY = 2.22
const ARCH_DOOR_Z = 0.96

function createArchedDoorLeafShape(halfW, springY, ry, side) {
  const s = new THREE.Shape()
  const segs = 28
  if (side === 'left') {
    // Pivot sits at outer-left hinge (x = 0); door spans +X to x = halfW
    s.moveTo(0, 0)
    s.lineTo(halfW, 0)
    s.lineTo(halfW, springY + ry)
    for (let i = 1; i <= segs; i++) {
      const a = Math.PI / 2 + (i / segs) * (Math.PI / 2)
      s.lineTo(halfW + Math.cos(a) * halfW, springY + Math.sin(a) * ry)
    }
    s.lineTo(0, 0)
  } else {
    // Pivot sits at outer-right hinge (x = 0); door spans -X to x = -halfW
    s.moveTo(0, 0)
    s.lineTo(-halfW, 0)
    s.lineTo(-halfW, springY + ry)
    for (let i = 1; i <= segs; i++) {
      const a = Math.PI / 2 - (i / segs) * (Math.PI / 2)
      s.lineTo(-halfW + Math.cos(a) * halfW, springY + Math.sin(a) * ry)
    }
    s.lineTo(0, 0)
  }
  return s
}

function EntranceDoubleDoors({ unlocked = false, unlocking = false, mobile = false }) {
  const { H } = DIM
  const halfW = ARCH_DOOR_HALF_W
  const lockY = H * 0.44 // Matches DoorKeyUnlockSequence target cleanly
  const leftPivot = useRef(null)
  const rightPivot = useRef(null)
  const doorsGroupRef = useRef(null)
  const lockMatRef = useRef(null)
  const openAngle = useRef(unlocked ? 1.62 : 0)

  const assets = useMemo(() => {
    const heartGeo = new THREE.ExtrudeGeometry(createEntranceHeartShape(), {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2,
    })
    const leftLeafGeo = new THREE.ExtrudeGeometry(
      createArchedDoorLeafShape(halfW - 0.02, ARCH_DOOR_SPRING_Y, ARCH_DOOR_RY, 'left'),
      { depth: 0.14, bevelEnabled: false },
    )
    const rightLeafGeo = new THREE.ExtrudeGeometry(
      createArchedDoorLeafShape(halfW - 0.02, ARCH_DOOR_SPRING_Y, ARCH_DOOR_RY, 'right'),
      { depth: 0.14, bevelEnabled: false },
    )

    // Full arched panel molding sweeping cleanly along the curved door top all the way to the crown
    const makeArchPanelGeo = (side, yBottom, outerMargin, innerMargin, depth = 0.026) => {
      const s = new THREE.Shape()
      const segs = 24
      const rx = halfW - outerMargin - innerMargin
      const ry = ARCH_DOOR_RY - outerMargin * 0.85
      if (side === 'left') {
        const cx = halfW - innerMargin
        s.moveTo(outerMargin, yBottom)
        s.lineTo(cx, yBottom)
        s.lineTo(cx, ARCH_DOOR_SPRING_Y + ry)
        for (let i = 1; i <= segs; i++) {
          const a = Math.PI / 2 + (i / segs) * (Math.PI / 2)
          s.lineTo(cx + Math.cos(a) * rx, ARCH_DOOR_SPRING_Y + Math.sin(a) * ry)
        }
        s.lineTo(outerMargin, yBottom)
      } else {
        const cx = -(halfW - innerMargin)
        s.moveTo(-outerMargin, yBottom)
        s.lineTo(cx, yBottom)
        s.lineTo(cx, ARCH_DOOR_SPRING_Y + ry)
        for (let i = 1; i <= segs; i++) {
          const a = Math.PI / 2 - (i / segs) * (Math.PI / 2)
          s.lineTo(cx + Math.cos(a) * rx, ARCH_DOOR_SPRING_Y + Math.sin(a) * ry)
        }
        s.lineTo(-outerMargin, yBottom)
      }
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
    }

    const leftArchFrameGeo = makeArchPanelGeo('left', 2.45, 0.34, 0.24, 0.022)
    const rightArchFrameGeo = makeArchPanelGeo('right', 2.45, 0.34, 0.24, 0.022)
    const leftArchInsetGeo = makeArchPanelGeo('left', 2.6, 0.48, 0.36, 0.028)
    const rightArchInsetGeo = makeArchPanelGeo('right', 2.6, 0.48, 0.36, 0.028)

    // Outer continuous gold arch tube molding right near the door edge
    const makeArchPts = (inset, side) => {
      const pts = []
      const w = halfW - inset
      const ry = ARCH_DOOR_RY - inset * 0.65
      const segs = 22
      pts.push(new THREE.Vector3(side === 'left' ? inset : -inset, 0.28, 0.155))
      for (let i = 0; i <= segs; i++) {
        const t = i / segs
        const a = side === 'left' ? Math.PI - t * (Math.PI / 2) : t * (Math.PI / 2)
        const cx = side === 'left' ? halfW : -halfW
        pts.push(new THREE.Vector3(cx + Math.cos(a) * w, ARCH_DOOR_SPRING_Y + Math.sin(a) * ry, 0.155))
      }
      return pts
    }
    const leftArchTrimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(makeArchPts(0.18, 'left')), 28, 0.042, 8, false)
    const rightArchTrimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(makeArchPts(0.18, 'right')), 28, 0.042, 8, false)

    return {
      heartGeo, leftLeafGeo, rightLeafGeo,
      leftArchFrameGeo, rightArchFrameGeo,
      leftArchInsetGeo, rightArchInsetGeo,
      leftArchTrimGeo, rightArchTrimGeo,
    }
  }, [halfW])

  useEffect(() => () => {
    Object.values(assets).forEach((g) => g?.dispose?.())
  }, [assets])

  useFrame(({ clock }, delta) => {
    const target = unlocked ? 1.62 : 0
    openAngle.current = THREE.MathUtils.damp(openAngle.current, target, 2.2, Math.min(delta, 0.05))
    // Hide the wide door leaves cleanly once fully open so they never block the mural or arch!
    if (doorsGroupRef.current) {
      doorsGroupRef.current.visible = !(unlocked && openAngle.current > 1.38)
    }
    if (leftPivot.current) leftPivot.current.rotation.y = -openAngle.current
    if (rightPivot.current) rightPivot.current.rotation.y = openAngle.current
    if (lockMatRef.current) {
      lockMatRef.current.emissiveIntensity = unlocking
        ? 1.5 + Math.sin(clock.elapsedTime * 11) * 0.5
        : 0.38 + Math.sin(clock.elapsedTime * 2.4) * 0.14
    }
  })

  const renderPanelDetails = (side) => {
    const sign = side === 'left' ? 1 : -1
    const centerX = sign * (halfW / 2)
    return (
      <>
        <mesh geometry={side === 'left' ? assets.leftLeafGeo : assets.rightLeafGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#f3eadb" roughness={0.56} />
        </mesh>
        {/* Upper full-arch recessed panel framed cleanly in gold */}
        <mesh geometry={side === 'left' ? assets.leftArchFrameGeo : assets.rightArchFrameGeo} position={[0, 0, 0.142]}>
          <meshStandardMaterial color="#d4ab55" metalness={0.76} roughness={0.26} />
        </mesh>
        <mesh geometry={side === 'left' ? assets.leftArchInsetGeo : assets.rightArchInsetGeo} position={[0, 0, 0.148]}>
          <meshStandardMaterial color="#f8f1e5" roughness={0.5} />
        </mesh>
        {/* Lower classic recessed cream panel framed cleanly in gold */}
        <mesh position={[centerX, 1.24, 0.146]}>
          <boxGeometry args={[halfW - 0.58, 1.62, 0.024]} />
          <meshStandardMaterial color="#d4ab55" metalness={0.76} roughness={0.26} />
        </mesh>
        <mesh position={[centerX, 1.24, 0.158]}>
          <boxGeometry args={[halfW - 0.84, 1.38, 0.024]} />
          <meshStandardMaterial color="#f8f1e5" roughness={0.5} />
        </mesh>
        {/* Continuous outer gold arch edge molding */}
        <mesh geometry={side === 'left' ? assets.leftArchTrimGeo : assets.rightArchTrimGeo}>
          <meshStandardMaterial color="#d4ab55" metalness={0.78} roughness={0.25} />
        </mesh>
        {/* Center seam gold strip running straight into arch crown */}
        <mesh position={[sign * (halfW - 0.05), (ARCH_DOOR_SPRING_Y + ARCH_DOOR_RY) / 2, 0.148]}>
          <boxGeometry args={[0.08, ARCH_DOOR_SPRING_Y + ARCH_DOOR_RY, 0.026]} />
          <meshStandardMaterial color="#c99f49" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Golden handle */}
        <mesh position={[sign * (halfW - 0.34), lockY, 0.165]}>
          <boxGeometry args={[0.1, 0.46, 0.024]} />
          <meshStandardMaterial color="#dbb358" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[sign * (halfW - 0.34), lockY, 0.23]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.048, 0.034, 0.13, 14]} />
          <meshStandardMaterial color="#e5c16c" metalness={0.88} roughness={0.2} />
        </mesh>
      </>
    )
  }

  return (
    <group ref={doorsGroupRef} position={[0, 0, ARCH_DOOR_Z]} name="entrance-double-doors">
      <group ref={leftPivot} position={[-halfW, 0, 0]}>
        {renderPanelDetails('left')}
      </group>
      <group ref={rightPivot} position={[halfW, 0, 0]}>
        {renderPanelDetails('right')}
      </group>

      {/* Center glowing 3D heart-shaped golden lock while door is locked */}
      {!unlocked && (
        <group position={[0, lockY, 0.26]}>
          <mesh position={[0, 0.17, 0.03]}>
            <torusGeometry args={[0.12, 0.026, 10, 22, Math.PI]} />
            <meshStandardMaterial color="#ecc568" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh geometry={assets.heartGeo}>
            {mobile ? (
              <meshStandardMaterial
                ref={lockMatRef}
                color="#f5c656"
                metalness={0.9}
                roughness={0.2}
                emissive="#ffbb38"
                emissiveIntensity={0.44}
              />
            ) : (
              <meshPhysicalMaterial
                ref={lockMatRef}
                color="#f5c656"
                metalness={0.92}
                roughness={0.18}
                clearcoat={0.85}
                emissive="#ffbb38"
                emissiveIntensity={0.42}
              />
            )}
          </mesh>
          <mesh position={[0, -0.02, 0.105]}>
            <circleGeometry args={[0.042, 12]} />
            <meshBasicMaterial color="#2a1608" />
          </mesh>
          <pointLight color="#ffd175" intensity={unlocking ? 8 : 3} distance={6} decay={2} />
        </group>
      )}
    </group>
  )
}

const GOLD = '#b99a5c'
const WOOD = '#2a1a12'

function ArchTube() {
  const geometry = useMemo(() => {
    const points = []
    for (let i = 0; i <= 28; i++) {
      const angle = Math.PI - (i / 28) * Math.PI
      points.push(new THREE.Vector3(Math.cos(angle) * 3.62, 4.48 + Math.sin(angle) * 2.25, 1.45))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.095, 10, false)
  }, [])
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={GOLD} metalness={0.72} roughness={0.28} />
    </mesh>
  )
}

function FloralFabric({ side, mobile = false }) {
  const geometry = useMemo(() => {
    const widthSegments = 16
    const heightSegments = 28
    const vertices = []
    const indices = []
    for (let iy = 0; iy <= heightSegments; iy++) {
      const v = iy / heightSegments
      for (let ix = 0; ix <= widthSegments; ix++) {
        const u = ix / widthSegments
        const x = (u - 0.5) * 0.8
        const y = 4.45 - v * 3.15
        const fold = Math.sin(u * Math.PI * 5) * 0.025
        const sag = Math.sin(v * Math.PI) * 0.14
        vertices.push(side * (2.42 + x * 0.15) + fold, y - sag, 1.25 + Math.sin(u * Math.PI) * 0.12)
      }
    }
    for (let iy = 0; iy < heightSegments; iy++) {
      for (let ix = 0; ix < widthSegments; ix++) {
        const a = iy * (widthSegments + 1) + ix
        const b = a + 1
        const c = a + widthSegments + 1
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }, [side])
  return (
    <mesh geometry={geometry} castShadow={!mobile} receiveShadow={!mobile}>
      {mobile ? (
        <meshStandardMaterial color="#fffaf1" roughness={0.8} side={THREE.DoubleSide} />
      ) : (
        <meshPhysicalMaterial color="#fffaf1" roughness={0.82} sheen={0.42} sheenColor="#fff4d8" side={THREE.DoubleSide} />
      )}
    </mesh>
  )
}

function EntranceAccentLights({ mobile }) {
  const bulbs = useMemo(() => {
    const items = []
    const archCount = mobile ? 26 : 46
    for (let i = 0; i < archCount; i++) {
      const u = i / (archCount - 1)
      const angle = Math.PI - u * Math.PI
      items.push({
        p: [Math.cos(angle) * 4.18, 4.4 + Math.sin(angle) * 2.72, 2.28],
        s: [0.035, 0.035, 0.035],
        c: i % 3 === 0 ? '#fff3bd' : '#ffd79b',
      })
    }
    for (const side of [-1, 1]) {
      const count = mobile ? 6 : 10
      for (let i = 0; i < count; i++) {
        items.push({ p: [side * 2.72, 0.7 + i * 0.42, 2.28], s: [0.032, 0.032, 0.032], c: '#ffdda8' })
      }
    }
    return items
  }, [mobile])

  return (
    <group>
      <Scatter items={bulbs} basic>
        <sphereGeometry args={[1, 8, 6]} />
      </Scatter>
      {[-1, 1].map((side) => (
        <pointLight key={side} position={[side * 2.85, 3.2, 2.45]} color="#ffb95f" intensity={mobile ? 7 : 12} distance={9} decay={2} />
      ))}
      <pointLight position={[0, 5.8, 2.8]} color="#ffc27a" intensity={mobile ? 8 : 14} distance={12} decay={2} />
    </group>
  )
}

function EntranceWallPosters({ mobile }) {
  const gl = useThree((s) => s.gl)
  const [textures, setTextures] = useState(null)

  useEffect(() => {
    let alive = true
    let baseTex = null
    let rightTex = null
    let headerTex = null
    const loader = new THREE.TextureLoader()
    loader.load(WALL_POSTER_URL, (tex) => {
      if (!alive) {
        tex.dispose()
        return
      }
      const aniso = getSafeAnisotropy(gl, getGraphicsProfile(mobile).textAnisotropy)
      const setup = (t, repeatX, repeatY, offsetX, offsetY) => {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = aniso
        t.minFilter = THREE.LinearMipmapLinearFilter
        t.magFilter = THREE.LinearFilter
        t.wrapS = THREE.ClampToEdgeWrapping
        t.wrapT = THREE.ClampToEdgeWrapping
        t.repeat.set(repeatX, repeatY)
        t.offset.set(offsetX, offsetY)
        t.needsUpdate = true
      }

      // Facade side slabs are 10m x 9m (aspect 1.111) vs poster 1448x1086 (aspect 1.333)
      // Full-bleed edge-to-edge cover (repeatX = 1.111/1.333 = 0.8333) with zero distortion & zero gaps:
      // Left wall anchors to left edge (keeps tulips + left/mid photos clear of arch)
      // Right wall anchors to right edge (keeps "Our Memories" + checklist + right photos clear of arch)
      const sideRepeatX = (10 / 9) / (1448 / 1086)
      baseTex = tex
      setup(baseTex, sideRepeatX, 1, 0, 0)

      rightTex = tex.clone()
      setup(rightTex, sideRepeatX, 1, 1 - sideRepeatX, 0)

      // Center header slab (5m x 4.8m behind arch top) blends seamlessly with poster parchment & edge tone
      headerTex = tex.clone()
      setup(headerTex, 0.34, 0.42, 0.33, 0.56)

      setTextures({ left: baseTex, right: rightTex, header: headerTex })
    })
    return () => {
      alive = false
      baseTex?.dispose()
      rightTex?.dispose()
      headerTex?.dispose()
    }
  }, [gl, mobile])

  if (!textures) return null

  const { W, H } = DIM
  const matProps = {
    roughness: 0.92,
    metalness: 0.02,
    emissive: '#ffffff',
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.8,
  }

  return (
    <group name="entrance-wall-posters">
      {/* Left wall full-bleed surface: x ∈ [-12.5, -2.5], y ∈ [0, 9] */}
      <mesh position={[-(W / 2 + 5), 4.5, 0.604]} receiveShadow>
        <planeGeometry args={[10, 9]} />
        <meshStandardMaterial map={textures.left} emissiveMap={textures.left} {...matProps} />
      </mesh>
      {/* Right wall full-bleed surface: x ∈ [2.5, 12.5], y ∈ [0, 9] */}
      <mesh position={[W / 2 + 5, 4.5, 0.604]} receiveShadow>
        <planeGeometry args={[10, 9]} />
        <meshStandardMaterial map={textures.right} emissiveMap={textures.right} {...matProps} />
      </mesh>
      {/* Center header full-bleed poster surface above doorway: x ∈ [-2.5, 2.5], y ∈ [4.2, 9] */}
      <mesh position={[0, H + 2.4, 0.604]} receiveShadow>
        <planeGeometry args={[W, 9 - H]} />
        <meshStandardMaterial map={textures.header} emissiveMap={textures.header} {...matProps} />
      </mesh>
    </group>
  )
}

function createBulbGlowTexture() {
  const size = 64
  const c = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(c, c, 0, c, c, c)
  g.addColorStop(0, 'rgba(255, 255, 245, 0.95)')
  g.addColorStop(0.28, 'rgba(255, 232, 175, 0.55)')
  g.addColorStop(0.65, 'rgba(255, 198, 130, 0.16)')
  g.addColorStop(1, 'rgba(255, 180, 120, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * High-density, bright animated serial curtain & garland lights across the entire 25m x 9m facade:
 * - Only 3 draw calls total: 1 InstancedMesh (crisp cores) + 1 InstancedMesh (glow halos) + 1 LineSegments (wires)
 * - No extra dynamic point lights; ~20 Hz color updates with zero per-frame allocations
 */
function BuildingSerialLights({ mobile }) {
  const bulbsRef = useRef(null)
  const halosRef = useRef(null)
  const animAccumRef = useRef(0)
  const colorTmp = useMemo(() => new THREE.Color(), [])

  const data = useMemo(() => {
    const z = 0.72
    const bulbs = [] // { x, y, z, s, phase, group, baseIdx }
    const wireVerts = []
    const pushWire = (x1, y1, x2, y2) => {
      wireVerts.push(x1, y1, z - 0.02, x2, y2, z - 0.02)
    }

    // 1. Dense full-width roofline marquee garland (y = 8.9)
    const roofSteps = mobile ? 78 : 148
    pushWire(-12.46, 8.9, 12.46, 8.9)
    for (let i = 0; i <= roofSteps; i++) {
      const u = i / roofSteps
      const x = THREE.MathUtils.lerp(-12.42, 12.42, u)
      bulbs.push({ x, y: 8.9, z: z + 0.03, s: 0.095, phase: u * 22, group: 0, baseIdx: i % 4 })
    }

    // 2. Vertical edge border strings along both far corners
    const edgeSteps = mobile ? 24 : 40
    for (const side of [-1, 1]) {
      const ex = side * 12.4
      pushWire(ex, 0.14, ex, 8.9)
      for (let i = 0; i <= edgeSteps; i++) {
        const v = i / edgeSteps
        const y = THREE.MathUtils.lerp(0.18, 8.82, v)
        bulbs.push({ x: ex, y, z: z + 0.03, s: 0.084, phase: (1 - v) * 12 + (side > 0 ? 1.5 : 0), group: 1, baseIdx: (i + (side > 0 ? 2 : 0)) % 4 })
      }
    }

    // 3. Bottom wing base border strings
    const botSteps = mobile ? 14 : 26
    for (const [x0, x1] of [[-12.4, -4.15], [4.15, 12.4]]) {
      pushWire(x0, 0.22, x1, 0.22)
      for (let i = 0; i <= botSteps; i++) {
        const u = i / botSteps
        bulbs.push({ x: THREE.MathUtils.lerp(x0, x1, u), y: 0.22, z: z + 0.03, s: 0.078, phase: u * 10, group: 0, baseIdx: i % 4 })
      }
    }

    // 4. High-density vertical waterfall curtains across BOTH building wings
    const wingXs = []
    const wingStep = mobile ? 1.05 : 0.62
    for (let x = -11.95; x <= -4.3; x += wingStep) wingXs.push(Number(x.toFixed(2)))
    for (let x = 4.3; x <= 11.95; x += wingStep) wingXs.push(Number(x.toFixed(2)))

    const dropSpacing = mobile ? 0.46 : 0.3
    wingXs.forEach((cx, colIdx) => {
      const minY = 0.26
      pushWire(cx, minY, cx, 8.9)
      let row = 0
      for (let y = 8.66; y >= minY; y -= dropSpacing) {
        const wave = Math.sin(row * 0.7 + colIdx * 0.9) * 0.025
        bulbs.push({
          x: cx + wave,
          y,
          z,
          s: 0.068,
          phase: colIdx * 0.68 + row * 0.42,
          group: 2,
          baseIdx: (colIdx + row) % 4,
        })
        row++
      }
    })

    // Dense upper center waterfall drops filling cleanly above the tulip arch curve
    const centerStep = mobile ? 0.82 : 0.48
    let cIdx = 0
    for (let cx = -3.75; cx <= 3.75; cx += centerStep) {
      const archRatio = Math.min(1, Math.abs(cx) / 4.0)
      const archTopAtX = 4.65 + Math.sqrt(Math.max(0, 1 - archRatio * archRatio)) * 2.55
      const stopY = Math.min(8.5, archTopAtX + 0.14)
      pushWire(cx, stopY, cx, 8.9)
      let row = 0
      for (let y = 8.66; y >= stopY; y -= dropSpacing) {
        bulbs.push({
          x: cx,
          y,
          z,
          s: 0.066,
          phase: cIdx * 0.6 + row * 0.46,
          group: 2,
          baseIdx: (cIdx + row) % 4,
        })
        row++
      }
      cIdx++
    }

    // 5. Three tiers of glowing scalloped horizontal swags across both wings
    const swagDefs = [
      [-12.4, -4.25, 8.62, 0.75],
      [4.25, 12.4, 8.62, 0.75],
      [-12.4, -4.25, 5.95, 0.56],
      [4.25, 12.4, 5.95, 0.56],
      [-12.4, -4.25, 3.25, 0.46],
      [4.25, 12.4, 3.25, 0.46],
    ]
    const swagSteps = mobile ? 20 : 36
    swagDefs.forEach(([x0, x1, topY, sag], si) => {
      let px = x0
      let py = topY
      for (let i = 0; i <= swagSteps; i++) {
        const u = i / swagSteps
        const x = THREE.MathUtils.lerp(x0, x1, u)
        const y = topY - Math.sin(u * Math.PI) * sag
        if (i > 0) pushWire(px, py, x, y)
        px = x
        py = y
        bulbs.push({ x, y, z: z + 0.045, s: 0.082, phase: u * 14 + si * 1.3, group: 0, baseIdx: (i + si) % 4 })
      }
    })

    const glowTex = createBulbGlowTexture()
    const bulbGeo = new THREE.SphereGeometry(1, 6, 5)
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const haloGeo = new THREE.PlaneGeometry(1, 1)
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const wireGeo = new THREE.BufferGeometry()
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3))
    const wireMat = new THREE.LineBasicMaterial({ color: '#3b2820', transparent: true, opacity: 0.5 })

    return { bulbs, glowTex, bulbGeo, bulbMat, haloGeo, haloMat, wireGeo, wireMat }
  }, [mobile])

  // High-visibility warm fairy palette (HDR multipliers make bulbs pop brightly on both desktop & mobile)
  const palette = useMemo(() => [
    [1.0, 0.88, 0.54], // bright champagne gold
    [1.0, 0.97, 0.85], // brilliant warm ivory
    [1.0, 0.68, 0.82], // vibrant blush rose
    [1.0, 0.74, 0.36], // luminous amber
  ], [])

  useEffect(() => {
    const bulbMesh = bulbsRef.current
    const haloMesh = halosRef.current
    if (bulbMesh && haloMesh) {
      const m = new THREE.Matrix4()
      const p = new THREE.Vector3()
      const q = new THREE.Quaternion()
      const sc = new THREE.Vector3()
      data.bulbs.forEach((b, i) => {
        p.set(b.x, b.y, b.z)
        sc.setScalar(b.s)
        m.compose(p, q, sc)
        bulbMesh.setMatrixAt(i, m)

        // Large soft additive glow halo right behind each bulb core (huge visibility boost!)
        p.set(b.x, b.y, b.z - 0.008)
        sc.setScalar(b.s * 5.8)
        m.compose(p, q, sc)
        haloMesh.setMatrixAt(i, m)

        const [r, g, bl] = palette[b.baseIdx]
        colorTmp.setRGB(r * 1.45, g * 1.45, bl * 1.45)
        bulbMesh.setColorAt(i, colorTmp)
        haloMesh.setColorAt(i, colorTmp)
      })
      bulbMesh.instanceMatrix.needsUpdate = true
      haloMesh.instanceMatrix.needsUpdate = true
      if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true
      if (haloMesh.instanceColor) haloMesh.instanceColor.needsUpdate = true
    }
    return () => {
      data.glowTex.dispose()
      data.bulbGeo.dispose()
      data.bulbMat.dispose()
      data.haloGeo.dispose()
      data.haloMat.dispose()
      data.wireGeo.dispose()
      data.wireMat.dispose()
    }
  }, [colorTmp, data, palette])

  useFrame(({ clock }, delta) => {
    const bulbMesh = bulbsRef.current
    const haloMesh = halosRef.current
    if (!bulbMesh || !haloMesh) return
    animAccumRef.current += Math.min(delta, 0.05)
    if (animAccumRef.current < 0.05) return // ~20 Hz smooth animation, ultra-light GPU load
    animAccumRef.current = 0

    const t = clock.elapsedTime
    const { bulbs } = data
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i]
      const [r, g, bl] = palette[b.baseIdx]
      let brightness
      if (b.group === 0) {
        brightness = 1.05 + 0.32 * (0.5 + 0.5 * Math.sin(t * 2.8 - b.phase))
      } else if (b.group === 1) {
        brightness = 1.02 + 0.34 * (0.5 + 0.5 * Math.sin(t * 3.1 - b.phase))
      } else {
        const chase = 0.5 + 0.5 * Math.sin(t * 2.4 + b.y * 1.15 - b.phase)
        const sparkle = 0.5 + 0.5 * Math.sin(t * 4.2 + b.phase * 3.1)
        brightness = 0.98 + chase * 0.28 + sparkle * 0.14
      }
      colorTmp.setRGB(r * brightness, g * brightness, bl * brightness)
      bulbMesh.setColorAt(i, colorTmp)
      colorTmp.setRGB(r * brightness * 0.72, g * brightness * 0.72, bl * brightness * 0.72)
      haloMesh.setColorAt(i, colorTmp)
    }
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true
    if (haloMesh.instanceColor) haloMesh.instanceColor.needsUpdate = true
  })

  return (
    <group name="building-serial-lights">
      <lineSegments geometry={data.wireGeo} material={data.wireMat} />
      <instancedMesh
        ref={halosRef}
        args={[data.haloGeo, data.haloMat, data.bulbs.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={bulbsRef}
        args={[data.bulbGeo, data.bulbMat, data.bulbs.length]}
        frustumCulled={false}
      />
    </group>
  )
}

const LED_SIGN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const LED_SIGN_FRAG = `
  uniform sampler2D uMap;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.015) discard;

    // Gentle fairytale neon shimmer wave traveling left -> right
    float wave = 0.5 + 0.5 * sin(vUv.x * 8.0 - uTime * 2.2);
    float sparkle = 0.5 + 0.5 * sin(vUv.x * 24.0 - uTime * 4.2 + vUv.y * 5.0);
    float breath = 0.94 + 0.09 * sin(uTime * 1.9);
    float lum = (1.06 + wave * 0.24 + sparkle * 0.14) * breath;

    gl_FragColor = vec4(tex.rgb * lum, tex.a);
  }
`

function strokeNeonPath(ctx, drawFn, outerColor, coreColor, outerWidth, coreWidth, blur) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = outerColor
  ctx.shadowBlur = blur
  ctx.strokeStyle = outerColor
  ctx.lineWidth = outerWidth
  ctx.beginPath()
  drawFn()
  ctx.stroke()

  ctx.shadowColor = outerColor
  ctx.shadowBlur = blur * 0.35
  ctx.strokeStyle = coreColor
  ctx.lineWidth = coreWidth
  ctx.beginPath()
  drawFn()
  ctx.stroke()
  ctx.restore()
}

function drawNeonCrown(ctx, cx, baseY, s) {
  // 5-peak royal golden crown perched gracefully above "Birthday"
  const drawBody = () => {
    ctx.moveTo(cx - 88 * s, baseY)
    ctx.quadraticCurveTo(cx - 102 * s, baseY - 38 * s, cx - 110 * s, baseY - 62 * s)
    ctx.quadraticCurveTo(cx - 72 * s, baseY - 36 * s, cx - 50 * s, baseY - 78 * s)
    ctx.quadraticCurveTo(cx - 24 * s, baseY - 40 * s, cx, baseY - 100 * s)
    ctx.quadraticCurveTo(cx + 24 * s, baseY - 40 * s, cx + 50 * s, baseY - 78 * s)
    ctx.quadraticCurveTo(cx + 72 * s, baseY - 36 * s, cx + 110 * s, baseY - 62 * s)
    ctx.quadraticCurveTo(cx + 102 * s, baseY - 38 * s, cx + 88 * s, baseY)
    ctx.quadraticCurveTo(cx, baseY + 14 * s, cx - 88 * s, baseY)
  }
  strokeNeonPath(ctx, drawBody, '#ffaa44', '#fff5d4', 10 * s, 4.2 * s, 28 * s)
  strokeNeonPath(ctx, () => {
    ctx.moveTo(cx - 82 * s, baseY + 16 * s)
    ctx.quadraticCurveTo(cx, baseY + 28 * s, cx + 82 * s, baseY + 16 * s)
  }, '#ffaa44', '#fff5d4', 9 * s, 3.8 * s, 22 * s)

  // Glowing pearl dots atop each peak + band jewels
  const dots = [
    [cx - 110 * s, baseY - 68 * s, 7 * s],
    [cx - 50 * s, baseY - 84 * s, 8 * s],
    [cx, baseY - 108 * s, 10 * s],
    [cx + 50 * s, baseY - 84 * s, 8 * s],
    [cx + 110 * s, baseY - 68 * s, 7 * s],
    [cx - 46 * s, baseY - 18 * s, 5 * s],
    [cx, baseY - 22 * s, 6.5 * s],
    [cx + 46 * s, baseY - 18 * s, 5 * s],
  ]
  ctx.save()
  ctx.shadowColor = '#ffbe55'
  ctx.shadowBlur = 18 * s
  ctx.fillStyle = '#fff9e6'
  dots.forEach(([x, y, r]) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()
}

function drawNeonButterfly(ctx, cx, cy, s, flip = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(flip, 1)
  ctx.rotate(-0.22)
  const drawWings = () => {
    // Upper wing
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-18 * s, -48 * s, -68 * s, -52 * s, -58 * s, -12 * s)
    ctx.bezierCurveTo(-50 * s, 6 * s, -16 * s, 8 * s, 0, 0)
    // Lower wing
    ctx.bezierCurveTo(-24 * s, 2 * s, -48 * s, 26 * s, -24 * s, 38 * s)
    ctx.bezierCurveTo(-10 * s, 44 * s, -2 * s, 22 * s, 0, 0)
    // Far wing profile for 3D tilt feel
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(10 * s, -42 * s, 44 * s, -46 * s, 38 * s, -10 * s)
    ctx.bezierCurveTo(32 * s, 6 * s, 10 * s, 6 * s, 0, 0)
    ctx.bezierCurveTo(14 * s, 4 * s, 28 * s, 24 * s, 14 * s, 32 * s)
    ctx.bezierCurveTo(6 * s, 36 * s, 2 * s, 18 * s, 0, 0)
    // Delicate antennae
    ctx.moveTo(0, -6 * s)
    ctx.quadraticCurveTo(-8 * s, -26 * s, -18 * s, -30 * s)
    ctx.moveTo(0, -6 * s)
    ctx.quadraticCurveTo(6 * s, -24 * s, 14 * s, -28 * s)
  }
  strokeNeonPath(ctx, drawWings, '#ff80ab', '#fff2f7', 6.5 * s, 2.8 * s, 20 * s)
  ctx.restore()
}

function drawHeartSwoosh(ctx, startX, midY, dir, s) {
  // Smooth flowing horizontal golden neon flourish curling through an open heart loop
  const drawCurve = () => {
    const sx = startX
    ctx.moveTo(sx, midY + 4 * s)
    ctx.bezierCurveTo(sx + dir * 75 * s, midY + 42 * s, sx + dir * 130 * s, midY - 38 * s, sx + dir * 210 * s, midY - 12 * s)
    // Subtle open cursive heart loop along the flourish
    const hx = sx + dir * 245 * s
    const hy = midY - 8 * s
    ctx.moveTo(hx, hy + 28 * s)
    ctx.bezierCurveTo(hx - 48 * s, hy - 8 * s, hx - 32 * s, hy - 54 * s, hx, hy - 22 * s)
    ctx.bezierCurveTo(hx + 32 * s, hy - 54 * s, hx + 48 * s, hy - 8 * s, hx, hy + 28 * s)
    // Trailing outer flourish toward corner bouquet
    ctx.moveTo(hx + dir * 32 * s, hy - 4 * s)
    ctx.bezierCurveTo(hx + dir * 95 * s, midY + 26 * s, hx + dir * 170 * s, midY - 36 * s, hx + dir * 260 * s, midY + 8 * s)
  }
  strokeNeonPath(ctx, drawCurve, '#ffae4a', '#fff6dc', 9 * s, 4 * s, 26 * s)
}

function paintRooftopLedCanvas(canvas) {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')
  const s = w / 2048
  ctx.clearRect(0, 0, w, h)

  const cx = w * 0.5
  const textY = h * 0.72
  const wText = 'Welcome'
  const bText = 'Birthday'
  const gText = 'Girl'
  const maxTextW = w * 0.72 // leaves generous margin for butterflies, swooshes & bouquets

  ctx.save()
  ctx.textBaseline = 'middle'
  let fontSize = Math.round(h * 0.5)
  let gap = 36 * s
  ctx.font = `${fontSize}px "Quiska", "Emilys Candy", Georgia, serif`

  let wW = ctx.measureText(wText).width
  let bW = ctx.measureText(bText).width
  let gW = ctx.measureText(gText).width
  let totalW = wW + bW + gW + gap * 2
  if (totalW > maxTextW) {
    const fit = maxTextW / totalW
    fontSize = Math.max(24, Math.floor(fontSize * fit))
    gap *= fit
    ctx.font = `${fontSize}px "Quiska", "Emilys Candy", Georgia, serif`
    wW = ctx.measureText(wText).width
    bW = ctx.measureText(bText).width
    gW = ctx.measureText(gText).width
    totalW = wW + bW + gW + gap * 2
  }
  const startX = cx - totalW / 2

  const drawNeonWord = (txt, x, outerCol, coreCol) => {
    ctx.textAlign = 'left'
    ctx.shadowColor = outerCol
    ctx.shadowBlur = 42 * s
    ctx.fillStyle = outerCol
    ctx.fillText(txt, x, textY)
    ctx.shadowColor = outerCol
    ctx.shadowBlur = 16 * s
    ctx.fillStyle = coreCol
    ctx.fillText(txt, x, textY)
    ctx.shadowBlur = 0
    ctx.fillStyle = coreCol
    ctx.fillText(txt, x, textY)
  }

  // Exact palette matching reference: Golden "Welcome", Rose-Pink "Birthday", Golden "Girl"
  drawNeonWord(wText, startX, '#ffad42', '#fff7e0')
  drawNeonWord(bText, startX + wW + gap, '#ff6d9c', '#fff0f6')
  drawNeonWord(gText, startX + wW + bW + gap * 2, '#ffad42', '#fff7e0')
  ctx.restore()

  // Ornate golden neon crown right above "Birthday"
  const bCenterX = startX + wW + gap + bW * 0.5
  drawNeonCrown(ctx, bCenterX, h * 0.34, s * 0.92)

  // Symmetrical delicate neon butterflies framing "Welcome" and "Girl"
  drawNeonButterfly(ctx, startX - 58 * s, h * 0.5, s * 0.9, 1)
  drawNeonButterfly(ctx, startX + totalW + 58 * s, h * 0.5, s * 0.9, -1)

  // Symmetrical glowing golden heart-swoosh flourishes sweeping out to the floral corners
  drawHeartSwoosh(ctx, startX - 16 * s, h * 0.72, -1, s * 0.88)
  drawHeartSwoosh(ctx, startX + totalW + 16 * s, h * 0.72, 1, s * 0.88)
}

function RooftopCornerDecor({ mobile }) {
  const assets = useMemo(() => {
    const leafPositions = []
    const bloomPositions = []
    const bloomPalette = ['#f8b8ca', '#fff3ed', '#eb88aa', '#f5c7d4', '#fffaf5']
    const leafPalette = ['#2d502b', '#3d6636', '#234022', '#4c7540']

    // Left & right lush tulip bouquets draped over both building corners
    const leafCountPerSide = mobile ? 34 : 62
    const bloomCountPerSide = mobile ? 18 : 34
    let seed = 7731
    const r = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }

    for (const side of [-1, 1]) {
      const baseX = side * 12.05
      for (let i = 0; i < leafCountPerSide; i++) {
        const spread = r()
        const cascade = r() < 0.36 ? -r() * 1.45 : r() * 0.55
        leafPositions.push({
          p: [baseX + side * (spread * 1.15 - 0.35), 9.18 + cascade, 0.72 + (r() - 0.5) * 0.5],
          r: [r() * Math.PI, r() * Math.PI, r() * Math.PI],
          s: [0.16 + r() * 0.14, 0.08 + r() * 0.08, 0.18 + r() * 0.14],
          c: leafPalette[Math.floor(r() * leafPalette.length)],
        })
      }
      for (let i = 0; i < bloomCountPerSide; i++) {
        const spread = (r() - 0.4) * 1.55
        const sz = 0.1 + r() * 0.085
        bloomPositions.push({
          p: [baseX + side * spread, 9.25 + r() * 0.72, 0.8 + (r() - 0.5) * 0.38],
          s: [sz * 0.85, sz * 1.25, sz * 0.85],
          c: bloomPalette[Math.floor(r() * bloomPalette.length)],
        })
      }
    }

    const leafGeo = new THREE.DodecahedronGeometry(1, 0)
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84 })
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafPositions.length)

    const bloomGeo = new THREE.SphereGeometry(1, 8, 7)
    const bloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.48,
      emissive: '#381822',
      emissiveIntensity: 0.32,
    })
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomPositions.length)

    const m = new THREE.Matrix4()
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const eu = new THREE.Euler()
    const sc = new THREE.Vector3()
    const col = new THREE.Color()

    leafPositions.forEach((it, i) => {
      pos.set(...it.p)
      quat.setFromEuler(eu.set(...it.r))
      sc.set(...it.s)
      m.compose(pos, quat, sc)
      leafMesh.setMatrixAt(i, m)
      leafMesh.setColorAt(i, col.set(it.c))
    })
    bloomPositions.forEach((it, i) => {
      pos.set(...it.p)
      quat.identity()
      sc.set(...it.s)
      m.compose(pos, quat, sc)
      bloomMesh.setMatrixAt(i, m)
      bloomMesh.setColorAt(i, col.set(it.c))
    })
    leafMesh.instanceMatrix.needsUpdate = true
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true
    bloomMesh.instanceMatrix.needsUpdate = true
    if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true

    // Soft downward spotlight glow halos across the dark fascia rail (zero extra point lights!)
    const glowTex = createBulbGlowTexture()
    const spotGeo = new THREE.PlaneGeometry(1.9, 1.35)
    const spotMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: '#ffbe66',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const spotXs = [-10.6, -7.2, -3.6, 0, 3.6, 7.2, 10.6]
    const spotMesh = new THREE.InstancedMesh(spotGeo, spotMat, spotXs.length)
    spotXs.forEach((x, i) => {
      pos.set(x, 8.75, 0.77)
      quat.identity()
      sc.set(1, 1, 1)
      m.compose(pos, quat, sc)
      spotMesh.setMatrixAt(i, m)
    })
    spotMesh.instanceMatrix.needsUpdate = true

    const lanternBodyGeo = new THREE.BoxGeometry(0.32, 0.48, 0.32)
    const lanternCapGeo = new THREE.ConeGeometry(0.28, 0.2, 4)
    const lanternGlassMat = new THREE.MeshBasicMaterial({ color: '#ffcf78', toneMapped: false })
    const lanternFrameMat = new THREE.MeshStandardMaterial({ color: '#5c3c1e', metalness: 0.75, roughness: 0.35 })

    return {
      leafMesh, bloomMesh, spotMesh,
      leafGeo, leafMat, bloomGeo, bloomMat,
      glowTex, spotGeo, spotMat,
      lanternBodyGeo, lanternCapGeo, lanternGlassMat, lanternFrameMat,
    }
  }, [mobile])

  useEffect(() => () => {
    assets.leafMesh.dispose()
    assets.bloomMesh.dispose()
    assets.spotMesh.dispose()
    assets.leafGeo.dispose()
    assets.leafMat.dispose()
    assets.bloomGeo.dispose()
    assets.bloomMat.dispose()
    assets.glowTex.dispose()
    assets.spotGeo.dispose()
    assets.spotMat.dispose()
    assets.lanternBodyGeo.dispose()
    assets.lanternCapGeo.dispose()
    assets.lanternGlassMat.dispose()
    assets.lanternFrameMat.dispose()
  }, [assets])

  return (
    <group name="rooftop-corner-decor">
      <primitive object={assets.leafMesh} />
      <primitive object={assets.bloomMesh} />
      <primitive object={assets.spotMesh} />
      {/* Warm hanging corner lanterns positioned cleanly beneath both tulip bouquets */}
      {[-12.0, 12.0].map((x) => (
        <group key={x} position={[x, 7.68, 0.98]}>
          <mesh geometry={assets.lanternCapGeo} material={assets.lanternFrameMat} position={[0, 0.32, 0]} rotation={[0, Math.PI / 4, 0]} />
          <mesh geometry={assets.lanternBodyGeo} material={assets.lanternGlassMat} />
          <mesh geometry={assets.lanternCapGeo} material={assets.lanternFrameMat} position={[0, -0.28, 0]} rotation={[Math.PI, Math.PI / 4, 0]} scale={[0.85, 0.45, 0.85]} />
        </group>
      ))}
    </group>
  )
}

/**
 * Fairytale rooftop neon script banner matching the uploaded reference:
 * - Warm golden "Welcome" + rose-pink "Birthday" + golden "Girl"
 * - Ornate glowing neon crown, flanking butterflies & heart-swooshes
 * - Seated flush onto the building roofline with lush corner tulip bouquets & lanterns
 * - Zero per-frame canvas redraws (GPU GLSL shimmer shader)
 */
function RooftopLedSign({ mobile }) {
  const matRef = useRef(null)

  const assets = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 400
    paintRooftopLedCanvas(canvas)

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 4
    texture.needsUpdate = true

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
      },
      vertexShader: LED_SIGN_VERT,
      fragmentShader: LED_SIGN_FRAG,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })

    const signH = 4.35
    const signGeo = new THREE.PlaneGeometry(23.2, signH)
    const railGeo = new THREE.BoxGeometry(24.95, 0.22, 0.46)
    const railMat = new THREE.MeshStandardMaterial({ color: '#1b1615', metalness: 0.72, roughness: 0.4 })
    const glowStripGeo = new THREE.BoxGeometry(24.8, 0.055, 0.06)
    const glowStripMat = new THREE.MeshBasicMaterial({ color: '#ffca78', toneMapped: false })

    return { canvas, texture, mat, signH, signGeo, railGeo, railMat, glowStripGeo, glowStripMat }
  }, [mobile])

  useEffect(() => {
    let alive = true
    const repaint = () => {
      if (!alive) return
      paintRooftopLedCanvas(assets.canvas)
      assets.texture.needsUpdate = true
    }
    document.fonts?.load?.('400 96px "Emilys Candy"').then(repaint).catch(() => {})
    document.fonts?.ready?.then(repaint)
    return () => {
      alive = false
      assets.texture.dispose()
      assets.mat.dispose()
      assets.signGeo.dispose()
      assets.railGeo.dispose()
      assets.railMat.dispose()
      assets.glowStripGeo.dispose()
      assets.glowStripMat.dispose()
    }
  }, [assets])

  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <>
      <group name="rooftop-led-sign" position={[0, 9.0, 0.56]}>
        <mesh geometry={assets.railGeo} material={assets.railMat} position={[0, 0.06, -0.14]} />
        <mesh geometry={assets.glowStripGeo} material={assets.glowStripMat} position={[0, 0.14, 0.1]} />
        <mesh geometry={assets.signGeo} position={[0, assets.signH / 2 - 0.52, 0.14]}>
          <primitive ref={matRef} object={assets.mat} attach="material" />
        </mesh>
      </group>
      <RooftopCornerDecor mobile={mobile} />
    </>
  )
}

export default function Entrance({ mobile, doorUnlocked = false, doorUnlocking = false }) {
  const { W, H } = DIM
  return (
    <group>
      {/* Facade with opening (solid backing blended into poster edges) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 5), 4.5, 0.3]} receiveShadow>
          <boxGeometry args={[10, 9, 0.6]} />
          <meshStandardMaterial color={WALL_BURGUNDY} roughness={0.92} />
        </mesh>
      ))}
      <mesh position={[0, H + 2.4, 0.3]}>
        <boxGeometry args={[W, 9 - H, 0.6]} />
        <meshStandardMaterial color={WALL_PARCHMENT} roughness={0.92} />
      </mesh>
      <EntranceWallPosters mobile={mobile} />
      <BuildingSerialLights mobile={mobile} />
      <RooftopLedSign mobile={mobile} />
      {/* Wooden surround kept cleanly inside corridor behind arched doors */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.12), H / 2, 0.3]}>
          <boxGeometry args={[0.25, H, 0.56]} />
          <meshStandardMaterial color={WOOD} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, H + 0.15, 0.3]}>
        <boxGeometry args={[W + 0.5, 0.3, 0.56]} />
        <meshStandardMaterial color={WOOD} roughness={0.5} />
      </mesh>
      {/* Champagne-gold arch support */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 3.62, 2.25, 1.45]} castShadow receiveShadow>
            <cylinderGeometry args={[0.09, 0.12, 4.5, 20]} />
            <meshStandardMaterial color={GOLD} metalness={0.72} roughness={0.28} />
          </mesh>
          <mesh position={[s * 3.62, 4.48, 1.45]} castShadow receiveShadow>
            <sphereGeometry args={[0.14, 16, 10]} />
            <meshStandardMaterial color={GOLD} metalness={0.72} roughness={0.28} />
          </mesh>
        </group>
      ))}
      <ArchTube />
      <FloralFabric side={-1} mobile={mobile} />
      <FloralFabric side={1} mobile={mobile} />
      <EntranceDoubleDoors unlocked={doorUnlocked} unlocking={doorUnlocking} mobile={mobile} />
      <TulipArrangement mobile={mobile} />
      <EntranceAccentLights mobile={mobile} />
      {/* Ground and stone path */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 18]}>
        <planeGeometry args={[80, 60]} />
        <meshStandardMaterial color="#1a110c" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 8]}>
        <planeGeometry args={[W + 0.4, 18]} />
        <meshStandardMaterial color="#4a3a2e" roughness={0.6} />
      </mesh>
    </group>
  )
}
