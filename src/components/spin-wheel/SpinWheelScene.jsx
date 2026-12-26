import { useEffect, useMemo, useRef } from 'react'
import { Sparkles } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import * as THREE from 'three'
import { playWheelTick } from '../../lib/audio'
import { getGraphicsProfile, getSafeAnisotropy } from '../../lib/graphicsProfile'
import {
  computeTargetRotationZ,
  getSliceIndexAtPointer,
  SLICE_ANGLE,
  SLICE_COUNT,
  SPIN_WHEEL_REWARDS,
} from './spinWheelData'

const WHEEL_RADIUS = 2.42
const WHEEL_DEPTH = 0.28
const LIGHT_COUNT = 24

function createWheelFaceTexture() {
  const size = 1280
  const c = size / 2
  const r = c - 16
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  // Background disc base
  ctx.fillStyle = '#fff5f8'
  ctx.beginPath()
  ctx.arc(c, c, c, 0, Math.PI * 2)
  ctx.fill()

  // Draw all slices clockwise from 12 o'clock (-Math.PI / 2)
  SPIN_WHEEL_REWARDS.forEach((reward, i) => {
    const startA = -Math.PI / 2 + i * SLICE_ANGLE
    const endA = startA + SLICE_ANGLE
    const midA = startA + SLICE_ANGLE / 2

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(c, c)
    ctx.arc(c, c, r, startA, endA)
    ctx.closePath()

    const grad = ctx.createRadialGradient(c, c, 45, c, c, r)
    grad.addColorStop(0, '#fffaf5')
    grad.addColorStop(0.24, reward.color)
    grad.addColorStop(1, reward.color)
    ctx.fillStyle = grad
    ctx.fill()

    // Crisp metallic gold slice border
    ctx.strokeStyle = '#d4a644'
    ctx.lineWidth = 6
    ctx.stroke()

    // Small decorative heart near outer edge
    ctx.translate(c + Math.cos(midA) * (r * 0.91), c + Math.sin(midA) * (r * 0.91))
    ctx.rotate(midA + Math.PI / 2)
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = reward.isKey ? '#7a4b06' : '#e06d93'
    ctx.fillText(reward.isKey ? '★' : '♥', 0, 0)
    ctx.restore()

    // Icon + readable auto-fitted label neatly inside each 24° slice
    ctx.save()
    ctx.translate(c, c)
    ctx.rotate(midA)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.font = '50px sans-serif'
    ctx.fillText(reward.icon, r * 0.79, 0)

    const label = reward.shortLabel
    let fontSize = 34
    ctx.font = `700 ${fontSize}px "Courier Prime", "Courier New", monospace`
    const maxW = r * 0.47
    const measured = ctx.measureText(label).width
    if (measured > maxW) {
      fontSize = Math.max(22, Math.floor(fontSize * (maxW / measured)))
      ctx.font = `700 ${fontSize}px "Courier Prime", "Courier New", monospace`
    }
    ctx.lineWidth = 5
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.strokeText(label, r * 0.49, 0)
    ctx.fillStyle = '#2a0b16'
    ctx.fillText(label, r * 0.49, 0)
    ctx.restore()
  })

  // Decorative inner gold ring
  ctx.beginPath()
  ctx.arc(c, c, r * 0.21, 0, Math.PI * 2)
  ctx.strokeStyle = '#d4a644'
  ctx.lineWidth = 10
  ctx.stroke()

  // Outer gold trim ring
  ctx.beginPath()
  ctx.arc(c, c, r - 3, 0, Math.PI * 2)
  ctx.strokeStyle = '#c89635'
  ctx.lineWidth = 14
  ctx.stroke()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function createHeartShape(scale = 1) {
  const s = new THREE.Shape()
  s.moveTo(0, -0.18 * scale)
  s.bezierCurveTo(-0.26 * scale, 0.02 * scale, -0.24 * scale, 0.24 * scale, 0, 0.1 * scale)
  s.bezierCurveTo(0.24 * scale, 0.24 * scale, 0.26 * scale, 0.02 * scale, 0, -0.18 * scale)
  return s
}

export default function SpinWheelScene({
  mobile,
  spinRequest, // { id, targetIndex } | null
  onSpinComplete,
}) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const wheelRef = useRef(null)
  const pointerRef = useRef(null)
  const bulbsRef = useRef(null)
  const rotProxy = useRef({ value: 0 })
  const lastSliceRef = useRef(getSliceIndexAtPointer(0))
  const pointerBounceRef = useRef(0)
  const timelineRef = useRef(null)
  const handledSpinIdRef = useRef(null)

  const assets = useMemo(() => {
    const faceTex = createWheelFaceTexture()
    faceTex.anisotropy = getSafeAnisotropy(gl, getGraphicsProfile(mobile).textAnisotropy)

    const heartGeo = new THREE.ExtrudeGeometry(createHeartShape(0.75), {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
    })

    const spokeGeo = new THREE.BoxGeometry(0.036, WHEEL_RADIUS - 0.16, 0.038)
    const spokeMat = mobile
      ? new THREE.MeshStandardMaterial({ color: '#e5bc5c', metalness: 0.88, roughness: 0.22 })
      : new THREE.MeshPhysicalMaterial({ color: '#e5bc5c', metalness: 0.9, roughness: 0.2, clearcoat: 0.7 })

    const bulbGeo = new THREE.SphereGeometry(0.068, 10, 8)
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const pegGeo = new THREE.SphereGeometry(0.065, 10, 8)
    const pegMat = new THREE.MeshStandardMaterial({ color: '#ffe599', metalness: 0.92, roughness: 0.18 })

    // Fixed triangular golden pointer pointing downward onto 12 o'clock rim
    const ptrShape = new THREE.Shape()
    ptrShape.moveTo(0, -0.44)
    ptrShape.lineTo(-0.2, 0.08)
    ptrShape.lineTo(0.2, 0.08)
    ptrShape.closePath()
    const ptrGeo = new THREE.ExtrudeGeometry(ptrShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    })

    return { faceTex, heartGeo, spokeGeo, spokeMat, bulbGeo, bulbMat, pegGeo, pegMat, ptrGeo }
  }, [gl, mobile])

  useEffect(() => {
    // Re-draw canvas face once Courier Prime finishes loading so text is crisp
    let alive = true
    document.fonts?.ready?.then(() => {
      if (!alive || !assets.faceTex) return
      const fresh = createWheelFaceTexture()
      assets.faceTex.image = fresh.image
      assets.faceTex.needsUpdate = true
      fresh.dispose()
    })
    return () => {
      alive = false
      timelineRef.current?.kill()
      assets.faceTex.dispose()
      assets.heartGeo.dispose()
      assets.spokeGeo.dispose()
      assets.spokeMat.dispose()
      assets.bulbGeo.dispose()
      assets.bulbMat.dispose()
      assets.pegGeo.dispose()
      assets.pegMat.dispose()
      assets.ptrGeo.dispose()
    }
  }, [assets])

  // Position 24 marquee bulbs + 8 golden divider spokes once
  useEffect(() => {
    if (!bulbsRef.current) return
    const m = new THREE.Matrix4()
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(1, 1, 1)
    const c = new THREE.Color()
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const a = (i / LIGHT_COUNT) * Math.PI * 2
      p.set(Math.cos(a) * (WHEEL_RADIUS + 0.125), Math.sin(a) * (WHEEL_RADIUS + 0.125), WHEEL_DEPTH / 2 + 0.045)
      m.compose(p, q, s)
      bulbsRef.current.setMatrixAt(i, m)
      bulbsRef.current.setColorAt(i, c.set(i % 2 === 0 ? '#ffe59c' : '#ffb8cf'))
    }
    bulbsRef.current.instanceMatrix.needsUpdate = true
    if (bulbsRef.current.instanceColor) bulbsRef.current.instanceColor.needsUpdate = true
  }, [])

  // Trigger deterministic GSAP spin when a new spinRequest arrives
  useEffect(() => {
    if (!spinRequest || spinRequest.id === handledSpinIdRef.current) return
    handledSpinIdRef.current = spinRequest.id

    timelineRef.current?.kill()
    const targetRot = computeTargetRotationZ(rotProxy.current.value, spinRequest.targetIndex, 6)

    timelineRef.current = gsap.to(rotProxy.current, {
      value: targetRot,
      duration: 5.2,
      ease: 'power4.out',
      onUpdate: () => {
        if (wheelRef.current) wheelRef.current.rotation.z = rotProxy.current.value
        const idx = getSliceIndexAtPointer(rotProxy.current.value)
        if (idx !== lastSliceRef.current) {
          lastSliceRef.current = idx
          pointerBounceRef.current = 1.0
          playWheelTick()
        }
      },
      onComplete: () => {
        if (wheelRef.current) wheelRef.current.rotation.z = targetRot
        onSpinComplete?.(spinRequest.targetIndex)
      },
    })
  }, [spinRequest, onSpinComplete])

  const colorTmp = useMemo(() => new THREE.Color(), [])
  const camTarget = useMemo(() => new THREE.Vector3(), [])
  const bulbAccumRef = useRef(0)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime

    // Responsive camera framing for desktop & narrow mobile portrait (no per-frame allocation)
    camTarget.set(0, mobile ? 3.2 : 2.95, mobile ? 9.6 : 7.8)
    camera.position.lerp(camTarget, dt * 4)
    camera.lookAt(0, mobile ? 2.55 : 2.75, 0)

    // Subtle pointer bounce flick when section borders pass underneath
    if (pointerRef.current) {
      pointerBounceRef.current = Math.max(0, pointerBounceRef.current - dt * 5.8)
      pointerRef.current.rotation.z = Math.sin(pointerBounceRef.current * Math.PI) * 0.34
    }

    // Throttled (~15Hz) chasing twinkle on the 24 outer marquee lights to reduce GPU uploads
    bulbAccumRef.current += dt
    if (bulbsRef.current && bulbAccumRef.current >= 0.066) {
      bulbAccumRef.current = 0
      for (let i = 0; i < LIGHT_COUNT; i++) {
        const wave = 0.65 + 0.35 * Math.sin(t * 4.2 - i * 0.55)
        if (i % 2 === 0) colorTmp.setRGB(1.0 * wave, 0.89 * wave, 0.56 * wave)
        else colorTmp.setRGB(1.0 * wave, 0.66 * wave, 0.78 * wave)
        bulbsRef.current.setColorAt(i, colorTmp)
      }
      if (bulbsRef.current.instanceColor) bulbsRef.current.instanceColor.needsUpdate = true
    }
  })

  return (
    <group name="magical-spin-wheel-scene">
      <color attach="background" args={['#2b1627']} />
      <fog attach="fog" args={['#2b1627', 12, 32]} />

      <ambientLight intensity={0.78} color="#ffebf2" />
      <hemisphereLight args={['#ffe0ec', '#4a2838', 0.95]} />
      <directionalLight
        position={[5, 10, 7]}
        color="#fff3e0"
        intensity={1.6}
        castShadow={!mobile}
        shadow-mapSize={[mobile ? 512 : 1024, mobile ? 512 : 1024]}
      />
      <pointLight position={[0, 3.8, 3.2]} color="#ffd4e5" intensity={5} distance={14} decay={2} />
      <pointLight position={[-3.5, 4.5, 2]} color="#ffdfa0" intensity={3.5} distance={12} decay={2} />

      {/* Pearl-blush marble circular stage floor */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <cylinderGeometry args={[6.4, 6.8, 0.06, 48]} />
        <meshStandardMaterial color="#f5e3e9" roughness={0.34} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.4, 4.56, 64]} />
        <meshBasicMaterial color="#f0c975" toneMapped={false} />
      </mesh>

      {/* Ornate brushed-gold pedestal stand */}
      <group position={[0, 0, -0.36]}>
        <mesh position={[0, 0.14, 0]} castShadow={!mobile} receiveShadow={!mobile}>
          <cylinderGeometry args={[1.05, 1.32, 0.28, mobile ? 24 : 36]} />
          <meshStandardMaterial color="#dfb353" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, 1.48, 0]} castShadow={!mobile}>
          <cylinderGeometry args={[0.18, 0.34, 2.6, mobile ? 16 : 24]} />
          <meshStandardMaterial color="#d2a241" metalness={0.88} roughness={0.24} />
        </mesh>
      </group>

      {/* Rotating 3D Prize Wheel */}
      <group ref={wheelRef} position={[0, 2.95, 0]}>
        {/* Solid thick wheel drum body */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!mobile} receiveShadow={!mobile}>
          <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_DEPTH, mobile ? 40 : 64]} />
          <meshStandardMaterial color="#d8a846" metalness={0.84} roughness={0.24} />
        </mesh>

        {/* Crisp 8-slice illustrated front face */}
        <mesh position={[0, 0, WHEEL_DEPTH / 2 + 0.008]}>
          <circleGeometry args={[WHEEL_RADIUS - 0.05, mobile ? 40 : 64]} />
          <meshStandardMaterial map={assets.faceTex} roughness={0.36} metalness={0.08} />
        </mesh>

        {/* Beveled outer golden rim torus */}
        <mesh position={[0, 0, WHEEL_DEPTH / 2 - 0.01]}>
          <torusGeometry args={[WHEEL_RADIUS + 0.08, 0.16, mobile ? 12 : 18, mobile ? 48 : 72]} />
          <meshStandardMaterial color="#efc665" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0, -WHEEL_DEPTH / 2 + 0.01]}>
          <torusGeometry args={[WHEEL_RADIUS + 0.08, 0.14, mobile ? 10 : 14, mobile ? 48 : 72]} />
          <meshStandardMaterial color="#c9993a" metalness={0.88} roughness={0.24} />
        </mesh>

        {/* 8 raised metallic gold slice divider spokes */}
        {Array.from({ length: SLICE_COUNT }, (_, i) => {
          const angle = i * SLICE_ANGLE
          return (
            <group key={i} rotation={[0, 0, angle]}>
              <mesh
                geometry={assets.spokeGeo}
                material={assets.spokeMat}
                position={[0, WHEEL_RADIUS / 2, WHEEL_DEPTH / 2 + 0.025]}
              />
              {/* Outer peg pin at divider border (shared geometry + material) */}
              <mesh
                geometry={assets.pegGeo}
                material={assets.pegMat}
                position={[0, WHEEL_RADIUS - 0.02, WHEEL_DEPTH / 2 + 0.055]}
              />
            </group>
          )
        })}

        {/* 24 sparkling marquee lights around circumference (1 draw call!) */}
        <instancedMesh ref={bulbsRef} args={[assets.bulbGeo, assets.bulbMat, LIGHT_COUNT]} />

        {/* Tiered ornate golden center hub + blush heart emblem */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, WHEEL_DEPTH / 2 + 0.04]}>
          <cylinderGeometry args={[0.48, 0.56, 0.12, mobile ? 24 : 32]} />
          <meshStandardMaterial color="#ecc460" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, WHEEL_DEPTH / 2 + 0.11]}>
          <cylinderGeometry args={[0.36, 0.42, 0.08, mobile ? 24 : 32]} />
          <meshStandardMaterial color="#fff3f6" metalness={0.14} roughness={0.26} />
        </mesh>
        <mesh geometry={assets.heartGeo} position={[0, 0.015, WHEEL_DEPTH / 2 + 0.145]}>
          <meshStandardMaterial
            color="#ea648e"
            metalness={0.38}
            roughness={0.22}
            emissive="#ff709d"
            emissiveIntensity={0.44}
          />
        </mesh>
      </group>

      {/* Fixed golden pointer mounted at the top 12 o'clock position */}
      <group position={[0, 2.95 + WHEEL_RADIUS + 0.34, WHEEL_DEPTH / 2 + 0.13]}>
        <mesh position={[0, 0.04, 0.05]}>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color="#f5cf6c" metalness={0.95} roughness={0.15} />
        </mesh>
        <group ref={pointerRef}>
          <mesh geometry={assets.ptrGeo} position={[0, 0, -0.055]} castShadow={!mobile}>
            <meshStandardMaterial
              color="#ffd25e"
              metalness={0.92}
              roughness={0.16}
              emissive="#ffba3b"
              emissiveIntensity={0.34}
            />
          </mesh>
        </group>
      </group>

      {/* Romantic pink & golden floating sparkles */}
      <Sparkles count={mobile ? 48 : 115} scale={[9.5, 6.5, 5]} position={[0, 3.0, 0.3]} size={mobile ? 2.6 : 3.5} speed={0.3} color="#ffe09e" />
      <Sparkles count={mobile ? 24 : 55} scale={[8, 5.5, 4]} position={[0, 2.9, 0.5]} size={2.8} speed={0.38} color="#ffb6cf" />
    </group>
  )
}
