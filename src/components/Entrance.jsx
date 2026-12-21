import { useMemo } from 'react'
import * as THREE from 'three'
import Scatter from './Scatter'
import TulipArrangement from './TulipArrangement'
import { DIM } from '../lib/utils'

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

export default function Entrance({ mobile }) {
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
