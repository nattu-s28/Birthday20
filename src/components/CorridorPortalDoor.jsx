import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DIM, rng } from '../lib/utils'

const DOOR_W = 1.62
const DOOR_RECT_H = 2.25
const ARCH_R = DOOR_W / 2
const PORTAL_Z = -DIM.L + 0.18

function createGlowingPortalTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')

  // Soft dreamy heavenly sky gradient (pale sky blue → lavender blush → radiant pearl white)
  const sky = ctx.createLinearGradient(0, 0, 0, 640)
  sky.addColorStop(0, '#a8c8f5')
  sky.addColorStop(0.32, '#e9d8f2')
  sky.addColorStop(0.62, '#ffe9ec')
  sky.addColorStop(1, '#fff9ee')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 640)

  // Soft glowing clouds
  const clouds = [
    [130, 440, 170, 'rgba(255,255,255,0.72)'],
    [390, 420, 180, 'rgba(255,244,248,0.72)'],
    [256, 300, 190, 'rgba(255,250,242,0.88)'],
    [160, 190, 130, 'rgba(255,232,240,0.58)'],
    [360, 160, 140, 'rgba(232,242,255,0.62)'],
    [256, 560, 240, 'rgba(255,248,225,0.95)'],
  ]
  clouds.forEach(([x, y, r, color]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  })

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createArchedDoorShape(w, rectH) {
  const r = w / 2
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(w, 0)
  shape.lineTo(w, rectH)
  shape.absarc(r, rectH, r, 0, Math.PI, false)
  shape.lineTo(0, 0)
  return shape
}

function createPortalBackdropShape(w, rectH) {
  const r = w / 2
  const shape = new THREE.Shape()
  shape.moveTo(-r, 0)
  shape.lineTo(r, 0)
  shape.lineTo(r, rectH)
  shape.absarc(0, rectH, r, 0, Math.PI, false)
  shape.lineTo(-r, 0)
  return shape
}

export default function CorridorPortalDoor({ mobile, transitioning, openProgressRef }) {
  const doorPivotRef = useRef(null)
  const portalLightRef = useRef(null)
  const openAngleRef = useRef(0) // initially fully closed!

  const assets = useMemo(() => {
    const random = rng(281226)
    const portalTex = createGlowingPortalTexture()
    const doorShape = createArchedDoorShape(DOOR_W, DOOR_RECT_H)
    const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
    const backdropGeo = new THREE.ShapeGeometry(createPortalBackdropShape(DOOR_W + 0.08, DOOR_RECT_H + 0.04), 24)

    // Dense lush pastel floral archway + cascading lavender wisteria matching the reference!
    const points = []
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(-(ARCH_R + 0.42), 0.1 + (i / 10) * (DOOR_RECT_H + 0.08), 0))
    for (let i = 1; i < 28; i++) {
      const a = Math.PI - (i / 28) * Math.PI
      points.push(new THREE.Vector3(Math.cos(a) * (ARCH_R + 0.42), DOOR_RECT_H + 0.18 + Math.sin(a) * (ARCH_R + 0.42), 0))
    }
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(ARCH_R + 0.42, DOOR_RECT_H + 0.18 - (i / 10) * (DOOR_RECT_H + 0.08), 0))
    const curve = new THREE.CatmullRomCurve3(points)

    const bloomPalette = ['#f8b8ca', '#f9d4be', '#fff1e8', '#e88aa9', '#f6c37e', '#f2a4c6', '#c59be6', '#ffdbe5']
    const leafPalette = ['#4b6e45', '#5d8351', '#3d5a38', '#6f915d']

    const leafCount = mobile ? 105 : 190
    const leafGeo = new THREE.DodecahedronGeometry(1, 0)
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount)

    const bloomCount = mobile ? 150 : 280
    const bloomGeo = new THREE.DodecahedronGeometry(1, 1)
    const bloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.56,
      emissive: '#3a222a',
      emissiveIntensity: 0.35,
    })
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomCount)

    const m = new THREE.Matrix4()
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const s = new THREE.Vector3()
    const c = new THREE.Color()

    for (let i = 0; i < leafCount; i++) {
      const pt = curve.getPoint(random())
      const rad = 0.08 + random() * 0.36
      const ang = random() * Math.PI * 2
      p.set(pt.x + Math.cos(ang) * rad, pt.y + Math.sin(ang) * rad * 0.65, pt.z + (random() - 0.5) * 0.25)
      q.setFromEuler(e.set(random() * Math.PI, random() * Math.PI, random() * Math.PI))
      s.set(0.14 + random() * 0.12, 0.08 + random() * 0.06, 0.14 + random() * 0.1)
      m.compose(p, q, s)
      leafMesh.setMatrixAt(i, m)
      leafMesh.setColorAt(i, c.set(leafPalette[Math.floor(random() * leafPalette.length)]))
    }

    for (let i = 0; i < bloomCount; i++) {
      // Reserve ~16% of blooms for dreamy cascading lavender wisteria hangs on both sides
      if (i > bloomCount * 0.84) {
        const side = i % 2 === 0 ? -1 : 1
        const hang = random()
        p.set(
          side * (ARCH_R + 0.24 + (random() - 0.5) * 0.24),
          DOOR_RECT_H + 0.25 - hang * 1.15,
          0.18 + (random() - 0.5) * 0.14,
        )
        const sz = 0.055 + (1 - hang) * 0.035
        q.identity()
        s.set(sz, sz * 1.18, sz)
        m.compose(p, q, s)
        bloomMesh.setMatrixAt(i, m)
        bloomMesh.setColorAt(i, c.set(i % 4 === 0 ? '#d6b6f0' : '#b789db'))
        continue
      }
      const pt = curve.getPoint(random())
      const rad = 0.05 + random() * 0.34
      const ang = random() * Math.PI * 2
      const sz = 0.075 + random() * 0.075
      p.set(pt.x + Math.cos(ang) * rad, pt.y + Math.sin(ang) * rad * 0.65, pt.z + 0.12 + random() * 0.24)
      q.identity()
      s.set(sz, sz * 0.88, sz)
      m.compose(p, q, s)
      bloomMesh.setMatrixAt(i, m)
      bloomMesh.setColorAt(i, c.set(bloomPalette[Math.floor(random() * bloomPalette.length)]))
    }

    leafMesh.instanceMatrix.needsUpdate = true
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true
    bloomMesh.instanceMatrix.needsUpdate = true
    if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true

    // White carved arch trim molding around the door opening
    const trimPts = []
    for (let i = 0; i <= 8; i++) trimPts.push(new THREE.Vector3(-(ARCH_R + 0.08), (i / 8) * DOOR_RECT_H, 0))
    for (let i = 1; i < 24; i++) {
      const a = Math.PI - (i / 24) * Math.PI
      trimPts.push(new THREE.Vector3(Math.cos(a) * (ARCH_R + 0.08), DOOR_RECT_H + Math.sin(a) * (ARCH_R + 0.08), 0))
    }
    for (let i = 0; i <= 8; i++) trimPts.push(new THREE.Vector3(ARCH_R + 0.08, DOOR_RECT_H - (i / 8) * DOOR_RECT_H, 0))
    const trimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts), 36, 0.075, 8, false)

    return { portalTex, doorGeo, backdropGeo, trimGeo, leafMesh, bloomMesh, leafGeo, leafMat, bloomGeo, bloomMat }
  }, [mobile])

  useEffect(() => () => {
    assets.portalTex.dispose()
    assets.doorGeo.dispose()
    assets.backdropGeo.dispose()
    assets.trimGeo.dispose()
    assets.leafMesh.dispose()
    assets.bloomMesh.dispose()
    assets.leafGeo.dispose()
    assets.leafMat.dispose()
    assets.bloomGeo.dispose()
    assets.bloomMat.dispose()
  }, [assets])

  useFrame((_, delta) => {
    let targetAngle = 0
    let lightIntensity = 7
    if (openProgressRef?.current) {
      // Smooth GSAP-driven eased swing so the door never pops open abruptly
      const p = THREE.MathUtils.clamp(openProgressRef.current.value, 0, 1)
      targetAngle = p * 1.56
      openAngleRef.current = THREE.MathUtils.damp(openAngleRef.current, targetAngle, 5.5, Math.min(delta, 0.05))
      lightIntensity = 7 + p * 11
    } else {
      targetAngle = transitioning ? 1.52 : 0
      openAngleRef.current = THREE.MathUtils.damp(openAngleRef.current, targetAngle, 1.35, Math.min(delta, 0.05))
      lightIntensity = 7 + (openAngleRef.current / 1.52) * 11
    }
    if (doorPivotRef.current) doorPivotRef.current.rotation.y = openAngleRef.current
    if (portalLightRef.current) portalLightRef.current.intensity = lightIntensity
  })

  return (
    <group position={[0, 0, PORTAL_Z]} name="corridor-portal-door">
      {/* Radiant sky-cloud heaven glowing behind the open door */}
      <mesh position={[0, 0.16, -0.05]} geometry={assets.backdropGeo}>
        <meshBasicMaterial map={assets.portalTex} toneMapped={false} />
      </mesh>

      {/* Pearl-white molded stone threshold steps */}
      <mesh position={[0, 0.08, 0.25]} receiveShadow>
        <boxGeometry args={[2.35, 0.16, 0.62]} />
        <meshStandardMaterial color="#f4ece0" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.03, 0.58]} receiveShadow>
        <boxGeometry args={[2.7, 0.08, 0.42]} />
        <meshStandardMaterial color="#efe5d6" roughness={0.6} />
      </mesh>

      {/* Classical ivory arched door surround */}
      <mesh position={[0, 0.16, 0.03]} geometry={assets.trimGeo}>
        <meshStandardMaterial color="#f6efe3" roughness={0.52} />
      </mesh>

      {/* Hinged ajar vintage ivory door (swings gracefully open when button is clicked!) */}
      <group ref={doorPivotRef} position={[-ARCH_R, 0.16, 0.01]}>
        <mesh geometry={assets.doorGeo} castShadow>
          <meshStandardMaterial color="#f4ead8" roughness={0.58} />
        </mesh>

        {/* Soft sky-glow window pane set inside upper door */}
        <mesh position={[DOOR_W / 2, 1.72, 0.098]}>
          <planeGeometry args={[1.02, 0.94]} />
          <meshBasicMaterial map={assets.portalTex} toneMapped={false} />
        </mesh>
        {/* Window muntin lattice bars */}
        {[-0.22, 0.22].map((ox, i) => (
          <mesh key={`v-${i}`} position={[DOOR_W / 2 + ox, 1.72, 0.105]}>
            <boxGeometry args={[0.032, 0.96, 0.02]} />
            <meshStandardMaterial color="#efe3cf" roughness={0.55} />
          </mesh>
        ))}
        {[1.48, 1.82].map((oy, i) => (
          <mesh key={`h-${i}`} position={[DOOR_W / 2, oy, 0.105]}>
            <boxGeometry args={[1.04, 0.032, 0.02]} />
            <meshStandardMaterial color="#efe3cf" roughness={0.55} />
          </mesh>
        ))}

        {/* Recessed classic lower panel border */}
        <mesh position={[DOOR_W / 2, 0.62, 0.098]}>
          <boxGeometry args={[1.08, 0.78, 0.022]} />
          <meshStandardMaterial color="#e9dcc7" roughness={0.6} />
        </mesh>
        <mesh position={[DOOR_W / 2, 0.62, 0.112]}>
          <boxGeometry args={[0.88, 0.58, 0.016]} />
          <meshStandardMaterial color="#f5ecdd" roughness={0.56} />
        </mesh>

        {/* Ornate brushed-gold handle & lock plate */}
        <mesh position={[DOOR_W - 0.19, 1.05, 0.102]}>
          <boxGeometry args={[0.075, 0.28, 0.018]} />
          <meshStandardMaterial color="#d8ae52" metalness={0.85} roughness={0.24} />
        </mesh>
        <mesh position={[DOOR_W - 0.22, 1.07, 0.145]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.14, 10]} />
          <meshStandardMaterial color="#e5c16a" metalness={0.88} roughness={0.22} />
        </mesh>
      </group>

      {/* Lush pastel floral archway + cascading lavender wisteria */}
      <group position={[0, 0, 0.12]}>
        <primitive object={assets.leafMesh} />
        <primitive object={assets.bloomMesh} />
      </group>

      {/* Soft heavenly warm light spilling smoothly as the doorway swings open */}
      <pointLight ref={portalLightRef} position={[0.2, 2.0, 1.1]} color="#ffe9d6" intensity={7} distance={16} decay={1.55} />
    </group>
  )
}
