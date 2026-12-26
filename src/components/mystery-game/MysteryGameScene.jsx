import { useEffect, useMemo, useRef } from 'react'
import { Sparkles } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { DIM } from '../../lib/utils'

const BOX_W = 1.02
const BOX_H = 0.84
const LID_H = 0.22

function createHeartShape(scale = 1) {
  const s = new THREE.Shape()
  s.moveTo(0, -0.18 * scale)
  s.bezierCurveTo(-0.26 * scale, 0.02 * scale, -0.24 * scale, 0.24 * scale, 0, 0.1 * scale)
  s.bezierCurveTo(0.24 * scale, 0.24 * scale, 0.26 * scale, 0.02 * scale, 0, -0.18 * scale)
  return s
}

export function GoldenKeyMesh({ scale = 1, glow = true, mobile = false }) {
  const assets = useMemo(() => {
    const shape = createHeartShape(1.45)
    const hole = new THREE.Path()
    hole.absellipse(0, 0.02, 0.11, 0.11, 0, Math.PI * 2, false, 0)
    shape.holes.push(hole)
    const bowGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })
    const collarGeo = new THREE.TorusGeometry(0.095, 0.028, 10, 20)
    const shaftGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.88, 14)
    const tipGeo = new THREE.SphereGeometry(0.048, 12, 10)
    const tooth1Geo = new THREE.BoxGeometry(0.16, 0.075, 0.05)
    const tooth2Geo = new THREE.BoxGeometry(0.24, 0.065, 0.05)
    const mat = mobile
      ? new THREE.MeshStandardMaterial({
        color: '#f5c957',
        metalness: 0.88,
        roughness: 0.2,
        emissive: '#ffbe3b',
        emissiveIntensity: glow ? 0.56 : 0.22,
      })
      : new THREE.MeshPhysicalMaterial({
        color: '#f5c957',
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.75,
        emissive: '#ffbe3b',
        emissiveIntensity: glow ? 0.52 : 0.2,
      })
    return { bowGeo, collarGeo, shaftGeo, tipGeo, tooth1Geo, tooth2Geo, mat }
  }, [glow, mobile])

  useEffect(() => () => {
    assets.bowGeo.dispose()
    assets.collarGeo.dispose()
    assets.shaftGeo.dispose()
    assets.tipGeo.dispose()
    assets.tooth1Geo.dispose()
    assets.tooth2Geo.dispose()
    assets.mat.dispose()
  }, [assets])

  return (
    <group scale={scale}>
      <mesh geometry={assets.bowGeo} material={assets.mat} position={[0, 0.42, -0.04]} />
      <mesh geometry={assets.collarGeo} material={assets.mat} position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={assets.shaftGeo} material={assets.mat} position={[0, -0.24, 0]} />
      <mesh geometry={assets.tipGeo} material={assets.mat} position={[0, -0.7, 0]} />
      <mesh geometry={assets.tooth1Geo} material={assets.mat} position={[0.1, -0.5, 0]} />
      <mesh geometry={assets.tooth2Geo} material={assets.mat} position={[0.14, -0.61, 0]} />
    </group>
  )
}

function RomanticEnvelopePrize({ openProgress, assets }) {
  const ref = useRef(null)

  useFrame(({ clock }) => {
    if (!ref.current) return
    const p = Math.max(0, Math.min(1, openProgress.current))
    ref.current.visible = p > 0.05
    if (!ref.current.visible) return
    ref.current.position.y = 0.5 + Math.pow(p, 0.85) * 1.15 + Math.sin(clock.elapsedTime * 2.2) * 0.04 * p
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 1.4) * 0.22
    ref.current.rotation.x = -0.1
    ref.current.scale.setScalar(0.32 + p * 0.68)
  })

  return (
    <group ref={ref} visible={false}>
      <mesh geometry={assets.envBodyGeo} material={assets.envBodyMat} castShadow />
      <mesh geometry={assets.envFlapGeo} material={assets.envFlapMat} position={[0, 0.11, 0.03]} rotation={[0, 0, Math.PI]} />
      <mesh geometry={assets.envHeartGeo} material={assets.envHeartMat} position={[0, 0.02, 0.04]} />
    </group>
  )
}

function GoldenKeyPrize({ openProgress, mobile }) {
  const ref = useRef(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const p = Math.max(0, Math.min(1, openProgress.current))
    ref.current.visible = p > 0.04
    if (!ref.current.visible) return
    const t = clock.elapsedTime
    ref.current.position.y = 0.45 + Math.pow(p, 0.85) * 1.45 + Math.sin(t * 2.4) * 0.06 * p
    ref.current.rotation.y = t * 1.45
    ref.current.rotation.z = Math.sin(t * 1.5) * 0.12
    ref.current.scale.setScalar(0.3 + p * 0.78)
  })
  return (
    <group ref={ref} visible={false}>
      <GoldenKeyMesh scale={1} glow mobile={mobile} />
    </group>
  )
}

function IdenticalGiftBox({ position, phaseOffset, isOpened, isKeyBox, canPick, onPick, assets, mobile }) {
  const groupRef = useRef(null)
  const lidRef = useRef(null)
  const ribbonRef = useRef(null)
  const openProgress = useRef(0)
  const hoveredRef = useRef(false)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    openProgress.current = THREE.MathUtils.damp(openProgress.current, isOpened ? 1 : 0, 2.8, dt)

    if (lidRef.current) lidRef.current.rotation.x = -openProgress.current * 1.85
    if (ribbonRef.current) {
      const fade = Math.max(0.01, 1 - openProgress.current * 0.88)
      ribbonRef.current.scale.setScalar(fade)
      ribbonRef.current.visible = openProgress.current < 0.92
    }
    if (groupRef.current) {
      groupRef.current.position.y = isOpened ? 0 : Math.sin(t * 2.0 + phaseOffset) * 0.045
      const targetS = hoveredRef.current && canPick ? 1.09 : (isOpened ? 1.05 : 1.0)
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, targetS, 0.14))
    }
  })

  const boxMat = isOpened && isKeyBox ? assets.keyBoxMat : assets.boxMat
  const ringMat = isOpened && isKeyBox
    ? assets.ringKeyMat
    : (isOpened ? assets.ringOpenedMat : (canPick ? assets.ringReadyMat : assets.ringIdleMat))

  return (
    <group position={position}>
      <group
        ref={groupRef}
        onClick={(e) => {
          e.stopPropagation()
          if (canPick) onPick?.()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (canPick) {
            hoveredRef.current = true
            document.body.style.cursor = 'pointer'
          }
        }}
        onPointerOut={() => {
          hoveredRef.current = false
          document.body.style.cursor = ''
        }}
      >
        <mesh geometry={assets.bodyGeo} material={boxMat} position={[0, BOX_H / 2, 0]} castShadow receiveShadow />
        <mesh geometry={assets.ribXGeo} material={assets.ribbonMat} position={[0, BOX_H / 2, 0]} />
        <mesh geometry={assets.ribZGeo} material={assets.ribbonMat} position={[0, BOX_H / 2, 0]} />

        {/* Hinged Lid */}
        <group ref={lidRef} position={[0, BOX_H, -BOX_W / 2]}>
          <mesh geometry={assets.lidGeo} material={assets.boxMat} position={[0, LID_H / 2, BOX_W / 2]} castShadow />
          <mesh geometry={assets.lidRibXGeo} material={assets.ribbonMat} position={[0, LID_H / 2 + 0.008, BOX_W / 2]} />
          <mesh geometry={assets.lidRibZGeo} material={assets.ribbonMat} position={[0, LID_H / 2 + 0.008, BOX_W / 2]} />
          {/* Gold bow on top */}
          <group ref={ribbonRef} position={[0, LID_H + 0.055, BOX_W / 2]}>
            <mesh geometry={assets.bowLoopGeo} material={assets.ribbonMat} position={[-0.12, 0.06, 0]} rotation={[0.2, 0, -0.55]} scale={[1.25, 0.85, 0.68]} />
            <mesh geometry={assets.bowLoopGeo} material={assets.ribbonMat} position={[0.12, 0.06, 0]} rotation={[0.2, 0, 0.55]} scale={[1.25, 0.85, 0.68]} />
            <mesh geometry={assets.bowKnotGeo} material={assets.ribbonMat} />
          </group>
        </group>

        {/* Always-mounted lightweight prizes toggled via openProgress (no shader recompile!) */}
        {isKeyBox ? (
          <GoldenKeyPrize openProgress={openProgress} mobile={mobile} />
        ) : (
          <RomanticEnvelopePrize openProgress={openProgress} assets={assets} />
        )}
      </group>

      {/* Shared ground ring */}
      <mesh geometry={assets.ringGeo} material={ringMat} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      {isOpened && isKeyBox && (
        <Sparkles count={32} scale={[2.2, 2.6, 2.2]} position={[0, 1.2, 0]} size={3.6} speed={0.55} color="#ffe07a" />
      )}
    </group>
  )
}

export function DoorKeyUnlockSequence({ active, onComplete }) {
  const keyRef = useRef(null)
  const progressRef = useRef(0)
  const finishedRef = useRef(false)
  const lockY = DIM.H * 0.44
  const doorZ = 0.45

  useEffect(() => {
    if (!active) {
      progressRef.current = 0
      finishedRef.current = false
    }
  }, [active])

  useFrame((_, delta) => {
    if (!active || !keyRef.current) return
    progressRef.current = Math.min(1, progressRef.current + Math.min(delta, 0.05) * 0.34)
    const p = progressRef.current

    if (p < 0.55) {
      const t = p / 0.55
      const ease = 1 - Math.pow(1 - t, 3)
      keyRef.current.position.set(
        0,
        THREE.MathUtils.lerp(2.2, lockY, ease),
        THREE.MathUtils.lerp(9.5, doorZ + 0.55, ease),
      )
      keyRef.current.rotation.set(0, THREE.MathUtils.lerp(0.65, Math.PI / 2, ease), 0)
      keyRef.current.scale.setScalar(THREE.MathUtils.lerp(0.95, 0.52, ease))
      keyRef.current.visible = true
    } else if (p < 0.85) {
      const t = (p - 0.55) / 0.3
      const ease = t * t * (3 - 2 * t)
      keyRef.current.position.set(0, lockY, doorZ + 0.42)
      keyRef.current.rotation.set(ease * Math.PI * 0.5, Math.PI / 2, 0)
      keyRef.current.scale.setScalar(0.52)
      keyRef.current.visible = true
    } else {
      keyRef.current.visible = false
    }

    if (p >= 1 && !finishedRef.current) {
      finishedRef.current = true
      onComplete?.()
    }
  })

  if (!active) return null
  return (
    <group ref={keyRef}>
      <GoldenKeyMesh scale={1} glow />
    </group>
  )
}

export default function MysteryGameScene({
  mobile,
  boxes, // array of 5 { isKey, message }
  pickedIndex,
  canPick,
  onPickBox,
}) {
  const camera = useThree((s) => s.camera)
  const camTarget = useMemo(() => new THREE.Vector3(), [])

  // Shared geometries & materials across ALL 5 identical gift boxes (massive draw/shader savings)
  const assets = useMemo(() => {
    const bodyGeo = new THREE.BoxGeometry(BOX_W, BOX_H, BOX_W)
    const ribXGeo = new THREE.BoxGeometry(BOX_W + 0.025, BOX_H + 0.01, 0.12)
    const ribZGeo = new THREE.BoxGeometry(0.12, BOX_H + 0.01, BOX_W + 0.025)
    const lidGeo = new THREE.BoxGeometry(BOX_W + 0.08, LID_H, BOX_W + 0.08)
    const lidRibXGeo = new THREE.BoxGeometry(BOX_W + 0.1, LID_H + 0.01, 0.13)
    const lidRibZGeo = new THREE.BoxGeometry(0.13, LID_H + 0.01, BOX_W + 0.1)
    const bowLoopGeo = new THREE.TorusGeometry(0.095, 0.028, 10, 18)
    const bowKnotGeo = new THREE.SphereGeometry(0.056, 10, 8)
    const ringGeo = new THREE.RingGeometry(0.66, 0.82, 32)
    const envBodyGeo = new THREE.BoxGeometry(0.88, 0.58, 0.05)
    const envFlapGeo = new THREE.ConeGeometry(0.44, 0.26, 3)
    const envHeartGeo = new THREE.ExtrudeGeometry(createHeartShape(0.42), { depth: 0.02, bevelEnabled: false })

    const boxMat = mobile
      ? new THREE.MeshStandardMaterial({
        color: '#f5a9c0',
        metalness: 0.18,
        roughness: 0.3,
        emissive: '#f49bb7',
        emissiveIntensity: 0.2,
      })
      : new THREE.MeshPhysicalMaterial({
        color: '#f5a9c0',
        metalness: 0.14,
        roughness: 0.34,
        clearcoat: 0.55,
        emissive: '#f49bb7',
        emissiveIntensity: 0.18,
      })
    const keyBoxMat = mobile
      ? new THREE.MeshStandardMaterial({
        color: '#f5a9c0',
        metalness: 0.18,
        roughness: 0.3,
        emissive: '#ffca52',
        emissiveIntensity: 0.48,
      })
      : new THREE.MeshPhysicalMaterial({
        color: '#f5a9c0',
        metalness: 0.14,
        roughness: 0.34,
        clearcoat: 0.55,
        emissive: '#ffca52',
        emissiveIntensity: 0.45,
      })
    const ribbonMat = mobile
      ? new THREE.MeshStandardMaterial({
        color: '#e8bf5c',
        metalness: 0.78,
        roughness: 0.24,
      })
      : new THREE.MeshPhysicalMaterial({
        color: '#e8bf5c',
        metalness: 0.74,
        roughness: 0.23,
        clearcoat: 0.6,
      })
    const ringKeyMat = new THREE.MeshBasicMaterial({ color: '#ffe070', transparent: true, opacity: 0.82, toneMapped: false })
    const ringOpenedMat = new THREE.MeshBasicMaterial({ color: '#ffabc7', transparent: true, opacity: 0.82, toneMapped: false })
    const ringReadyMat = new THREE.MeshBasicMaterial({ color: '#ffabc7', transparent: true, opacity: 0.45, toneMapped: false })
    const ringIdleMat = new THREE.MeshBasicMaterial({ color: '#ffabc7', transparent: true, opacity: 0.22, toneMapped: false })
    const envBodyMat = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.6, emissive: '#4d2b35', emissiveIntensity: 0.22 })
    const envFlapMat = new THREE.MeshStandardMaterial({ color: '#f5e3c6', roughness: 0.62 })
    const envHeartMat = mobile
      ? new THREE.MeshStandardMaterial({ color: '#e04672', roughness: 0.24, metalness: 0.22, emissive: '#ff6b96', emissiveIntensity: 0.52 })
      : new THREE.MeshPhysicalMaterial({ color: '#e04672', roughness: 0.24, metalness: 0.18, clearcoat: 0.75, emissive: '#ff6b96', emissiveIntensity: 0.5 })

    return {
      bodyGeo, ribXGeo, ribZGeo, lidGeo, lidRibXGeo, lidRibZGeo, bowLoopGeo, bowKnotGeo, ringGeo,
      envBodyGeo, envFlapGeo, envHeartGeo,
      boxMat, keyBoxMat, ribbonMat, ringKeyMat, ringOpenedMat, ringReadyMat, ringIdleMat,
      envBodyMat, envFlapMat, envHeartMat,
    }
  }, [mobile])

  useEffect(() => () => {
    Object.values(assets).forEach((res) => res?.dispose?.())
  }, [assets])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    camTarget.set(0, mobile ? 3.3 : 2.35, mobile ? 9.8 : 7.4)
    camera.position.lerp(camTarget, dt * 3.8)
    camera.lookAt(0, 0.65, 0)
  })

  // Arrange 5 identical boxes in a graceful semicircle arc (2 rows cleanly on narrow mobile)
  const positions = useMemo(() => {
    if (mobile) {
      return [
        [-1.35, 0, -0.75],
        [0, 0, -0.95],
        [1.35, 0, -0.75],
        [-0.85, 0, 0.95],
        [0.85, 0, 0.95],
      ]
    }
    return [
      [-3.5, 0, -0.45],
      [-1.75, 0, 0.15],
      [0, 0, 0.35],
      [1.75, 0, 0.15],
      [3.5, 0, -0.45],
    ]
  }, [mobile])

  return (
    <group name="five-gift-boxes-stage">
      <color attach="background" args={['#321d2d']} />
      <fog attach="fog" args={['#321d2d', 12, 32]} />

      <ambientLight intensity={0.76} color="#ffe8ef" />
      <hemisphereLight args={['#ffd7e8', '#422633', 0.92]} />
      <directionalLight
        position={[4, 10, 6]}
        color="#fff0d8"
        intensity={1.55}
        castShadow={!mobile}
        shadow-mapSize={[mobile ? 512 : 1024, mobile ? 512 : 1024]}
      />
      <pointLight position={[0, 3.8, 2]} color="#ffcce0" intensity={5.2} distance={15} decay={2} />

      {/* Glossy pearl-blush marble circular stage */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <cylinderGeometry args={[7.2, 7.6, 0.04, 48]} />
        <meshStandardMaterial color="#f5e3e9" roughness={0.34} metalness={0.18} />
      </mesh>
      <mesh position={[0, -0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.9, 6.08, 64]} />
        <meshBasicMaterial color="#ecc271" toneMapped={false} />
      </mesh>

      <Sparkles count={mobile ? 40 : 95} scale={[11, 5.5, 6]} position={[0, 2.4, -0.4]} size={mobile ? 2.5 : 3.4} speed={0.28} color="#ffe09e" />
      <Sparkles count={mobile ? 20 : 42} scale={[9, 4.2, 4]} position={[0, 2.0, 0.4]} size={2.6} speed={0.35} color="#ffb6cf" />

      {boxes.map((box, i) => (
        <IdenticalGiftBox
          key={i}
          position={positions[i] || [0, 0, 0]}
          phaseOffset={i * 0.9}
          isOpened={pickedIndex === i}
          isKeyBox={box.isKey}
          canPick={canPick}
          onPick={() => onPickBox?.(i)}
          assets={assets}
          mobile={mobile}
        />
      ))}
    </group>
  )
}
