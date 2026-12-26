import { useEffect, useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import CorridorPortalDoor from './CorridorPortalDoor'
import Scatter from './Scatter'
import { DIM } from '../lib/utils'
import { getGraphicsProfile } from '../lib/graphicsProfile'

const { W, H, L } = DIM

function paintTimelineWallText(canvas) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const fontStack = '"Quiska", "Emilys Candy", Georgia, serif'
  const line1 = 'The Timeline will not have an End,'
  const line2 = 'It Continues Forever....!'

  // Auto-fit lines cleanly inside the wall panel width
  let fontSize = Math.round(h * 0.215)
  ctx.font = `600 ${fontSize}px ${fontStack}`
  const maxW = w * 0.9
  const longest = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width)
  if (longest > maxW) {
    fontSize = Math.max(40, Math.floor(fontSize * (maxW / longest)))
    ctx.font = `600 ${fontSize}px ${fontStack}`
  }

  // Subtle champagne-gold halo so it blends like refined gallery wall lettering
  ctx.shadowColor = 'rgba(218, 160, 72, 0.55)'
  ctx.shadowBlur = 18
  ctx.fillStyle = '#4a1c20'
  ctx.fillText(line1, w / 2, h * 0.37)
  ctx.fillText(line2, w / 2, h * 0.65)

  // Crisp gold highlight pass right on top
  ctx.shadowColor = 'rgba(255, 224, 158, 0.35)'
  ctx.shadowBlur = 4
  ctx.fillStyle = '#381317'
  ctx.fillText(line1, w / 2, h * 0.37)
  ctx.fillText(line2, w / 2, h * 0.65)

  // Delicate minimal gold flourish line underneath
  const lineY = h * 0.82
  const grad = ctx.createLinearGradient(w * 0.28, lineY, w * 0.72, lineY)
  grad.addColorStop(0, 'rgba(182, 128, 56, 0)')
  grad.addColorStop(0.5, 'rgba(182, 128, 56, 0.85)')
  grad.addColorStop(1, 'rgba(182, 128, 56, 0)')
  ctx.shadowBlur = 0
  ctx.strokeStyle = grad
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(w * 0.28, lineY)
  ctx.lineTo(w * 0.72, lineY)
  ctx.stroke()

  ctx.restore()
}

function TimelineEndWallText() {
  const asset = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 400
    paintTimelineWallText(canvas)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    texture.needsUpdate = true
    return { canvas, texture }
  }, [])

  useEffect(() => {
    let alive = true
    document.fonts?.ready?.then(() => {
      if (!alive) return
      paintTimelineWallText(asset.canvas)
      asset.texture.needsUpdate = true
    })
    return () => {
      alive = false
      asset.texture.dispose()
    }
  }, [asset])

  return (
    <mesh
      position={[W / 2 - 0.02, 2.42, -53.2]}
      rotation={[0, -Math.PI / 2, 0]}
      name="timeline-continues-wall-text"
    >
      <planeGeometry args={[8.4, 2.4]} />
      <meshBasicMaterial
        map={asset.texture}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  )
}

export default function Corridor({ mobile, transitioning, portalOpenProgressRef }) {
  const gfx = getGraphicsProfile(mobile)
  const lightZ = gfx.corridorLights
  const downlights = Array.from({ length: 10 }, (_, i) => ({ p: [0, H - 0.01, -3 - i * 5.6], s: [1, 1, 1], r: [Math.PI / 2, 0, 0], c: '#ffe2b0' }))
  return (
    <group>
      {/* Polished floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -L / 2]} receiveShadow>
        <planeGeometry args={[W, L]} />
        {mobile ? (
          <meshStandardMaterial color="#2b1d15" roughness={0.25} metalness={0.4} />
        ) : (
          <MeshReflectorMaterial
            resolution={512}
            blur={[300, 100]}
            mixBlur={1}
            mixStrength={1.4}
            roughness={0.85}
            depthScale={0.8}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#2a1b13"
            metalness={0.5}
            mirror={0}
          />
        )}
      </mesh>
      {/* Walls, ceiling, end wall */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.15), H / 2, -L / 2]} receiveShadow>
          <boxGeometry args={[0.3, H, L]} />
          <meshStandardMaterial color="#e8dcc6" roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, H + 0.15, -L / 2]}>
        <boxGeometry args={[W + 0.6, 0.3, L]} />
        <meshStandardMaterial color="#d8c9b0" roughness={0.9} />
      </mesh>
      <mesh position={[0, H / 2, -L - 0.15]} receiveShadow>
        <boxGeometry args={[W + 0.6, H, 0.3]} />
        <meshStandardMaterial color="#e8dcc6" roughness={0.9} />
      </mesh>
      <CorridorPortalDoor
        mobile={mobile}
        transitioning={transitioning}
        openProgressRef={portalOpenProgressRef}
      />
      <TimelineEndWallText />
      {/* Skirting + warm LED strips along both bottom edges */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (W / 2 - 0.025), 0.06, -L / 2]}>
            <boxGeometry args={[0.05, 0.12, L]} />
            <meshStandardMaterial color="#2a1a12" roughness={0.5} />
          </mesh>
          <mesh position={[s * (W / 2 - 0.06), 0.13, -L / 2]}>
            <boxGeometry args={[0.03, 0.025, L]} />
            <meshBasicMaterial color="#ffb45a" toneMapped={false} />
          </mesh>
          <mesh position={[s * (W / 2 - 0.05), H - 0.04, -L / 2]}>
            <boxGeometry args={[0.04, 0.02, L]} />
            <meshBasicMaterial color="#c98a45" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <Scatter items={downlights} basic><circleGeometry args={[0.12, 16]} /></Scatter>
      {lightZ.map((z) => (
        <pointLight key={z} position={[0, 3.6, z]} color="#ffc785" intensity={gfx.corridorLightIntensity} distance={mobile ? 22 : 16} decay={2} />
      ))}
    </group>
  )
}
