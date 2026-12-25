import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import Scatter from './Scatter'
import TulipArrangement from './TulipArrangement'
import { DIM } from '../lib/utils'

function createEntranceHeartShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.22)
  s.bezierCurveTo(-0.32, 0.03, -0.28, 0.28, 0, 0.12)
  s.bezierCurveTo(0.28, 0.28, 0.32, 0.03, 0, -0.22)
  return s
}

function EntranceDoubleDoors({ unlocked = false, unlocking = false }) {
  const { W, H } = DIM
  const halfW = W / 2
  const leftPivot = useRef(null)
  const rightPivot = useRef(null)
  const lockMatRef = useRef(null)
  const openAngle = useRef(unlocked ? 1.48 : 0)

  const heartGeo = useMemo(
    () => new THREE.ExtrudeGeometry(createEntranceHeartShape(), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 2 }),
    [],
  )
  useEffect(() => () => heartGeo.dispose(), [heartGeo])

  useFrame(({ clock }, delta) => {
    const target = unlocked ? 1.48 : 0
    openAngle.current = THREE.MathUtils.damp(openAngle.current, target, 1.9, Math.min(delta, 0.05))
    // Swing both doors inward into the corridor so the tulip arch frames the opening cleanly
    if (leftPivot.current) leftPivot.current.rotation.y = openAngle.current
    if (rightPivot.current) rightPivot.current.rotation.y = -openAngle.current
    if (lockMatRef.current) {
      lockMatRef.current.emissiveIntensity = unlocking
        ? 1.5 + Math.sin(clock.elapsedTime * 11) * 0.5
        : 0.38 + Math.sin(clock.elapsedTime * 2.4) * 0.14
    }
  })

  const renderPanel = (side) => {
    const sign = side === 'left' ? 1 : -1
    const doorX = sign * (halfW / 2)
    return (
      <>
        {/* Main ivory-cream luxury wooden door slab */}
        <mesh position={[doorX, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[halfW - 0.04, H - 0.06, 0.12]} />
          <meshStandardMaterial color="#f3eadb" roughness={0.56} />
        </mesh>
        {/* Outer gold trim frame */}
        <mesh position={[doorX, H / 2, 0.068]}>
          <boxGeometry args={[halfW - 0.38, H - 0.5, 0.025]} />
          <meshStandardMaterial color="#d4ab55" metalness={0.72} roughness={0.28} />
        </mesh>
        {/* Upper recessed cream panel */}
        <mesh position={[doorX, H * 0.68, 0.082]}>
          <boxGeometry args={[halfW - 0.58, H * 0.38, 0.025]} />
          <meshStandardMaterial color="#f7f0e4" roughness={0.52} />
        </mesh>
        {/* Lower recessed cream panel */}
        <mesh position={[doorX, H * 0.25, 0.082]}>
          <boxGeometry args={[halfW - 0.58, H * 0.34, 0.025]} />
          <meshStandardMaterial color="#f7f0e4" roughness={0.52} />
        </mesh>
        {/* Inner golden handle */}
        <mesh position={[sign * (halfW - 0.28), H * 0.44, 0.095]}>
          <boxGeometry args={[0.09, 0.42, 0.024]} />
          <meshStandardMaterial color="#dbb358" metalness={0.86} roughness={0.22} />
        </mesh>
        <mesh position={[sign * (halfW - 0.28), H * 0.44, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.032, 0.12, 14]} />
          <meshStandardMaterial color="#e5c16c" metalness={0.88} roughness={0.2} />
        </mesh>
      </>
    )
  }

  return (
    <group position={[0, 0, 0.45]} name="entrance-double-doors">
      <group ref={leftPivot} position={[-halfW, 0, 0]}>
        {renderPanel('left')}
      </group>
      <group ref={rightPivot} position={[halfW, 0, 0]}>
        {renderPanel('right')}
      </group>

      {/* Center glowing 3D heart-shaped golden lock while door is locked */}
      {!unlocked && (
        <group position={[0, H * 0.44, 0.22]}>
          <mesh position={[0, 0.17, 0.03]}>
            <torusGeometry args={[0.12, 0.026, 10, 22, Math.PI]} />
            <meshStandardMaterial color="#ecc568" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh geometry={heartGeo}>
            <meshPhysicalMaterial
              ref={lockMatRef}
              color="#f5c656"
              metalness={0.92}
              roughness={0.18}
              clearcoat={0.85}
              emissive="#ffbb38"
              emissiveIntensity={0.42}
            />
          </mesh>
          {/* Keyhole */}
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

const PLASTER = '#d7cdb9'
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

function FloralFabric({ side }) {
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
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshPhysicalMaterial color="#fffaf1" roughness={0.82} sheen={0.42} sheenColor="#fff4d8" side={THREE.DoubleSide} />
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

export default function Entrance({ mobile, doorUnlocked = false, doorUnlocking = false }) {
  const { W, H } = DIM
  return (
    <group>
      {/* Facade with opening */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 5), 4.5, 0.3]} receiveShadow>
          <boxGeometry args={[10, 9, 0.6]} />
          <meshStandardMaterial color={PLASTER} roughness={0.92} />
        </mesh>
      ))}
      <mesh position={[0, H + 2.4, 0.3]}>
        <boxGeometry args={[W, 9 - H, 0.6]} />
        <meshStandardMaterial color={PLASTER} roughness={0.92} />
      </mesh>
      {/* Wooden surround */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.12), H / 2, 0.45]}>
          <boxGeometry args={[0.25, H, 0.9]} />
          <meshStandardMaterial color={WOOD} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, H + 0.15, 0.45]}>
        <boxGeometry args={[W + 0.5, 0.3, 0.9]} />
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
      <FloralFabric side={-1} />
      <FloralFabric side={1} />
      <EntranceDoubleDoors unlocked={doorUnlocked} unlocking={doorUnlocking} />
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
