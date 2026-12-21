import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import Scatter from './Scatter'
import { rng, pick, TABLE_Z, DIM } from '../lib/utils'

const TOP = 0.78
const PLATE_Y = 0.99
const CAKE_Y = PLATE_Y + 0.0125
const A = { r: 0.42, h: 0.24 }
const B = { r: 0.29, h: 0.2 }
const TOP_Y = CAKE_Y + A.h + B.h
const GOLD = { color: '#c9a24b', metalness: 0.6, roughness: 0.35, emissive: '#3a2a08' }
const pinks = ['#f1c4c8', '#e8a5b0', '#f6e3d3', '#fff1e2']
const greens = ['#4f6f3f', '#5f8450', '#3f5c34', '#74935c']

function ring(count, radius, y, make) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2
    return make(Math.cos(a) * radius, y, Math.sin(a) * radius, a, i)
  })
}

function Gift({ position, size, rotY, color, ribbon }) {
  const [w, h, d] = size
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w + 0.01, h + 0.01, 0.05]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[0.05, h + 0.01, d + 0.01]} />
        <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.3} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.05, h + 0.03, 0]} rotation={[Math.PI / 2, 0, s * 0.5]}>
          <torusGeometry args={[0.055, 0.013, 8, 16]} />
          <meshStandardMaterial color={ribbon} roughness={0.35} metalness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

function Cake({ wished }) {
  const flames = useRef([])
  const light = useRef()
  const wishAt = useRef(null)
  const clock = useThree((s) => s.clock)

  useEffect(() => {
    wishAt.current = wished ? clock.elapsedTime : null
  }, [wished, clock])

  const candles = useMemo(() => ring(5, 0.13, TOP_Y, (x, y, z) => [x, y, z]), [])
  const decor = useMemo(() => {
    const r = rng(3)
    const pearlsA = ring(40, A.r + 0.004, CAKE_Y + 0.015, (x, y, z) => ({ p: [x, y, z], s: [0.017, 0.017, 0.017], c: '#fff4e4' }))
    const pearlsB = ring(28, B.r + 0.004, CAKE_Y + A.h + 0.015, (x, y, z) => ({ p: [x, y, z], s: [0.015, 0.015, 0.015], c: '#fff4e4' }))
    const dripsA = ring(34, A.r + 0.006, 0, (x, _y, z) => {
      const len = 0.035 + r() * 0.05
      return { p: [x, CAKE_Y + A.h - len * 0.6, z], s: [0.017, len, 0.017], c: '#f6e3d3' }
    })
    const dripsB = ring(24, B.r + 0.006, 0, (x, _y, z) => {
      const len = 0.03 + r() * 0.045
      return { p: [x, CAKE_Y + A.h + B.h - len * 0.6, z], s: [0.015, len, 0.015], c: '#fff1e2' }
    })
    const swirls = ring(10, 0.22, TOP_Y + 0.02, (x, y, z) => ({ p: [x, y, z], s: [0.032, 0.03, 0.032], c: '#fff4e4' }))
    const berries = ring(5, 0.21, TOP_Y + 0.05, (x, y, z, a) => ({ p: [Math.cos(a + 0.6) * 0.21, y, Math.sin(a + 0.6) * 0.21], s: [0.034, 0.045, 0.034], c: '#a3202e' }))
    return { cream: [...pearlsA, ...pearlsB, ...dripsA, ...dripsB, ...swirls], berries }
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    let k = 1
    let calm = 1
    if (wishAt.current !== null) {
      const w = t - wishAt.current
      calm = 0.4
      k = w < 0.5 ? 1 - w / 0.5 : w < 1.6 ? 0 : Math.min(1.5, (w - 1.6) * 1.2)
    }
    flames.current.forEach((m, i) => {
      if (!m) return
      const f = 1 + (Math.sin(t * 17 + i * 2.1) * 0.07 + Math.sin(t * 29 + i) * 0.04) * calm
      m.scale.set(k * f, k * f * (1.6 + Math.sin(t * 11 + i) * 0.1 * calm), k * f)
      m.visible = k > 0.02
    })
    if (light.current) light.current.intensity = 2.4 * k * (1 + Math.sin(t * 13) * 0.05 * calm) + 0.2
  })

  return (
    <group>
      {/* stand */}
      <mesh position={[0, 0.81, 0]} castShadow><cylinderGeometry args={[0.25, 0.27, 0.02, 40]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.035, 0.05, 0.17, 20]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, PLATE_Y, 0]} castShadow receiveShadow><cylinderGeometry args={[0.5, 0.5, 0.025, 48]} /><meshStandardMaterial color="#fbf3e6" roughness={0.3} /></mesh>
      {/* tiers: sponge, filling band, frosted coat */}
      <mesh position={[0, CAKE_Y + A.h / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[A.r, A.r, A.h, 56]} /><meshStandardMaterial color="#f6d9d6" roughness={0.45} /></mesh>
      <mesh position={[0, CAKE_Y + A.h / 2, 0]}><cylinderGeometry args={[A.r + 0.002, A.r + 0.002, 0.025, 56]} /><meshStandardMaterial color="#7a3f33" roughness={0.6} /></mesh>
      <mesh position={[0, CAKE_Y + A.h + B.h / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[B.r, B.r, B.h, 56]} /><meshStandardMaterial color="#f2c3c9" roughness={0.45} /></mesh>
      <mesh position={[0, CAKE_Y + A.h + B.h / 2, 0]}><cylinderGeometry args={[B.r + 0.002, B.r + 0.002, 0.022, 56]} /><meshStandardMaterial color="#7a3f33" roughness={0.6} /></mesh>
      <Scatter items={decor.cream} roughness={0.35} shadow><sphereGeometry args={[1, 12, 10]} /></Scatter>
      <Scatter items={decor.berries} roughness={0.3} shadow><sphereGeometry args={[1, 12, 10]} /></Scatter>
      {/* candles */}
      {candles.map((p, i) => (
        <group key={i} position={p}>
          <mesh position={[0, 0.06, 0]} castShadow><cylinderGeometry args={[0.009, 0.009, 0.12, 12]} /><meshStandardMaterial color={i % 2 ? '#f1c4c8' : '#fff1e2'} roughness={0.6} /></mesh>
          <mesh position={[0, 0.125, 0]}><cylinderGeometry args={[0.0015, 0.0015, 0.015, 6]} /><meshBasicMaterial color="#2a1a12" /></mesh>
          <mesh ref={(el) => (flames.current[i] = el)} position={[0, 0.15, 0]}>
            <sphereGeometry args={[0.013, 10, 8]} />
            <meshBasicMaterial color="#ffd27a" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <pointLight ref={light} position={[0, TOP_Y + 0.2, 0]} color="#ffb454" distance={4} decay={2} />
      {wished && <Sparkles count={70} scale={[1.6, 1.3, 1.6]} position={[0, TOP_Y, 0]} size={4} speed={0.5} color="#ffd9a0" />}
    </group>
  )
}

function Setting({ mobile }) {
  const { floral, bulbs } = useMemo(() => {
    const r = rng(11)
    const blooms = []
    const leaves = []
    const bloom = (p, s = 0.05 + r() * 0.04) => blooms.push({ p, s: [s, s, s], c: pick(r, pinks) })
    const leaf = (p) => leaves.push({ p, s: [0.1 + r() * 0.06, 0.03, 0.15 + r() * 0.07], r: [r() * 3, r() * 3, r() * 3], c: pick(r, greens) })
    // floor ring around the table skirt
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.28
      const d = 1.3 + r() * 0.3
      const p = [Math.cos(a) * d, 0.06 + r() * 0.12, Math.sin(a) * d]
      leaf(p)
      if (i % 2) bloom([p[0], p[1] + 0.04, p[2]])
    }
    // two bouquets in urns
    for (const s of [-1, 1]) for (let i = 0; i < 40; i++) {
      const p = [s * 1.75 + (r() - 0.5) * 0.45, 0.7 + r() * 0.5, -1.3 + (r() - 0.5) * 0.45]
      leaf([p[0], p[1] - 0.1, p[2]])
      bloom(p, 0.07)
    }
    // floral arch on the back wall (z = -60 relative to the table group is -4)
    const n = mobile ? 70 : 130
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI
      const rad = 1.9 + (r() - 0.5) * 0.35
      const p = [Math.cos(a) * rad, 0.2 + Math.sin(a) * rad * 1.15, -3.85 + r() * 0.1]
      leaf(p)
      if (i % 2 === 0) bloom([p[0], p[1], p[2] + 0.07])
    }
    // fairy-light strings: three on the back wall, two across the corridor
    const bulbs = []
    const string = (x0, x1, y, sag, z, count) => {
      for (let i = 0; i <= count; i++) {
        const u = i / count
        bulbs.push({ p: [x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI) * sag, z], s: [0.028, 0.028, 0.028], c: '#ffd9a0' })
      }
    }
    string(-2.4, 2.4, 3.8, 0.5, -3.8, 22)
    string(-2.4, 2.4, 3.3, 0.45, -3.8, 22)
    string(-2.4, 2.4, 2.8, 0.4, -3.8, 20)
    string(-2.45, 2.45, 3.95, 0.5, -2, 22)
    string(-2.45, 2.45, 3.95, 0.5, 1.8, 22)
    return { floral: { blooms, leaves }, bulbs }
  }, [mobile])

  return (
    <group>
      {/* round table with cloth */}
      <mesh position={[0, TOP / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[0.95, 1.25, TOP, 56]} /><meshStandardMaterial color="#f1e6d2" roughness={0.92} /></mesh>
      <mesh position={[0, TOP + 0.01, 0]} receiveShadow><cylinderGeometry args={[0.98, 0.98, 0.03, 56]} /><meshStandardMaterial color="#f6eddc" roughness={0.9} /></mesh>
      <mesh position={[0, TOP - 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.97, 0.012, 8, 64]} /><meshStandardMaterial {...GOLD} /></mesh>
      {[[1.75, 0.2, 0.3, 0.5, 0.4, 0.5, '#2f1d14', '#d9b06a'], [2.1, -0.4, -0.35, 0.35, 0.3, 0.35, '#f1c4c8', '#fff1e2'], [-1.85, 0.1, 0.35, 0.45, 0.55, 0.45, '#f4e8d2', '#6f8f5a']].map(([x, z, ry, w, h, d, c, rb], i) => (
        <Gift key={i} position={[x, 0, z]} size={[w, h, d]} rotY={ry} color={c} ribbon={rb} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.75, 0.3, -1.3]} castShadow><cylinderGeometry args={[0.16, 0.12, 0.6, 24]} /><meshStandardMaterial {...GOLD} /></mesh>
      ))}
      <Scatter items={floral.leaves} roughness={0.8}><sphereGeometry args={[1, 5, 4]} /></Scatter>
      <Scatter items={floral.blooms} roughness={0.6}><sphereGeometry args={[1, 8, 6]} /></Scatter>
      <Scatter items={bulbs} basic><sphereGeometry args={[1, 8, 6]} /></Scatter>
      <pointLight position={[0, 3.3, -2.5]} color="#ffcf94" intensity={14} distance={9} decay={2} />
    </group>
  )
}

export default function CakeTable({ wished, mobile }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, 1.0, 0)
    return o
  }, [])
  return (
    <group position={[0, 0, TABLE_Z]}>
      <primitive object={target} />
      <spotLight position={[0.8, 5.2, 1.8]} target={target} angle={0.55} penumbra={0.9} intensity={130} distance={14} color="#ffd9a8" castShadow={!mobile} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <Setting mobile={mobile} />
      <Cake wished={wished} />
    </group>
  )
}
