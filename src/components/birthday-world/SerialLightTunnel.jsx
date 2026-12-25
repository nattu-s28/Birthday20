import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { BRIDGE_LENGTH, BRIDGE_START_DISTANCE } from './worldConfig'

export function tunnelPathBaseY(distance) {
  if (distance >= BRIDGE_START_DISTANCE && distance <= BRIDGE_START_DISTANCE + BRIDGE_LENGTH) {
    const progress = (distance - BRIDGE_START_DISTANCE) / BRIDGE_LENGTH
    return 0.24 + Math.sin(progress * Math.PI) * 0.58
  }
  return -0.14
}

export const TUNNEL_CONFIG = {
  startD: 3,
  endD: 65.5,
  archRadius: 2.48,
  straightSideH: 1.68,
}

export function sampleTunnelArch(u) {
  const angle = Math.PI - u * Math.PI
  const x = Math.cos(angle) * TUNNEL_CONFIG.archRadius
  const y = TUNNEL_CONFIG.straightSideH + Math.sin(angle) * (TUNNEL_CONFIG.archRadius * 1.1)
  return [x, y]
}

export default function SerialLightTunnel({ mobile }) {
  const tunnel = useMemo(() => {
    const { startD, endD, archRadius, straightSideH } = TUNNEL_CONFIG
    const ribCount = mobile ? 16 : 24
    // Tightly packed bulbs along every bar with zero visible dark gap!
    const bulbsPerArch = mobile ? 46 : 74
    const curtainRows = mobile ? 12 : 20

    const bulbPositions = []
    const bulbColors = []
    const ribMatrices = []
    const warmPalette = ['#ffd98c', '#ffe6b0', '#ffca6b', '#fff1cf']

    // Dark steel structural rib + continuous inner glowing LED strip so bars have zero gaps
    const archPoints = []
    const samples = mobile ? 20 : 28
    archPoints.push(new THREE.Vector3(-archRadius, 0, 0))
    for (let s = 0; s <= samples; s++) {
      const [x, y] = sampleTunnelArch(s / samples)
      archPoints.push(new THREE.Vector3(x, y, 0))
    }
    archPoints.push(new THREE.Vector3(archRadius, 0, 0))
    const ribCurve = new THREE.CatmullRomCurve3(archPoints)
    const ribGeometry = new THREE.TubeGeometry(ribCurve, mobile ? 24 : 34, 0.036, 6, false)
    const ribMaterial = new THREE.MeshStandardMaterial({
      color: '#1b1d24',
      metalness: 0.72,
      roughness: 0.44,
    })
    // Glowing continuous serial light strip nestled right along every arched bar (zero dark gaps!)
    const stripGeometry = new THREE.TubeGeometry(ribCurve, mobile ? 24 : 34, 0.028, 6, false)
    const stripMaterial = new THREE.MeshBasicMaterial({
      color: '#ffd985',
      toneMapped: false,
    })

    const matrix = new THREE.Matrix4()
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const scl = new THREE.Vector3()

    const distances = []
    for (let i = 0; i < ribCount; i++) {
      const d = startD + (i / (ribCount - 1)) * (endD - startD)
      distances.push(d)
      const baseY = tunnelPathBaseY(d)
      const onBridge = d >= BRIDGE_START_DISTANCE && d <= BRIDGE_START_DISTANCE + BRIDGE_LENGTH
      const scaleX = onBridge ? 1.56 : 1.0
      const scaleY = onBridge ? 1.1 : 1.0

      pos.set(0, baseY, -d)
      scl.set(scaleX, scaleY, 1)
      matrix.compose(pos, quat, scl)
      ribMatrices.push(matrix.clone())

      // Gap-free arch overhead serial bulbs right on the bar
      for (let b = 0; b <= bulbsPerArch; b++) {
        const u = b / bulbsPerArch
        const [ax, ay] = sampleTunnelArch(u)
        bulbPositions.push([ax * scaleX, baseY + ay * scaleY, -d])
        bulbColors.push(warmPalette[(i + b) % warmPalette.length])
      }

      // Gap-free vertical side bars lined edge-to-edge with warm LED bulbs
      for (const side of [-1, 1]) {
        for (let r = 0; r < curtainRows; r++) {
          const y = baseY + (0.14 + (r / Math.max(1, curtainRows - 1)) * (straightSideH * scaleY - 0.14))
          bulbPositions.push([side * archRadius * scaleX, y, -d])
          bulbColors.push(warmPalette[(i + r) % warmPalette.length])
        }
      }
    }

    // Denser longitudinal fairy-light canopy strands connecting every arch rib
    const strandAngles = mobile
      ? [0.1, 0.23, 0.36, 0.5, 0.64, 0.77, 0.9]
      : [0.06, 0.15, 0.24, 0.33, 0.42, 0.5, 0.58, 0.67, 0.76, 0.85, 0.94]

    for (let i = 0; i < distances.length - 1; i++) {
      const d0 = distances[i]
      const d1 = distances[i + 1]
      const b0 = tunnelPathBaseY(d0)
      const b1 = tunnelPathBaseY(d1)
      const on0 = d0 >= BRIDGE_START_DISTANCE && d0 <= BRIDGE_START_DISTANCE + BRIDGE_LENGTH
      const on1 = d1 >= BRIDGE_START_DISTANCE && d1 <= BRIDGE_START_DISTANCE + BRIDGE_LENGTH
      const sx0 = on0 ? 1.56 : 1.0
      const sx1 = on1 ? 1.56 : 1.0
      const sy0 = on0 ? 1.1 : 1.0
      const sy1 = on1 ? 1.1 : 1.0

      for (const u of strandAngles) {
        const [ax, ay] = sampleTunnelArch(u)
        const steps = mobile ? 4 : 7
        for (let s = 1; s < steps; s++) {
          const t = s / steps
          const d = THREE.MathUtils.lerp(d0, d1, t)
          const sx = THREE.MathUtils.lerp(sx0, sx1, t)
          const sy = THREE.MathUtils.lerp(sy0, sy1, t)
          const sag = Math.sin(t * Math.PI) * 0.055
          bulbPositions.push([ax * sx, THREE.MathUtils.lerp(b0, b1, t) + ay * sy - sag, -d])
          bulbColors.push(warmPalette[(i + s) % warmPalette.length])
        }
      }

      // Rich glowing vertical side curtains between ribs
      const sideSteps = mobile ? 4 : 6
      const sideYRows = mobile ? [0.32, 0.68, 1.04, 1.4] : [0.24, 0.52, 0.8, 1.08, 1.36, 1.62]
      for (const side of [-1, 1]) {
        for (const ly of sideYRows) {
          for (let s = 1; s < sideSteps; s++) {
            const t = s / sideSteps
            const d = THREE.MathUtils.lerp(d0, d1, t)
            const sx = THREE.MathUtils.lerp(sx0, sx1, t)
            const sy = THREE.MathUtils.lerp(sy0, sy1, t)
            bulbPositions.push([side * archRadius * sx, THREE.MathUtils.lerp(b0, b1, t) + ly * sy, -d])
            bulbColors.push(warmPalette[(i + s + (side > 0 ? 1 : 0)) % warmPalette.length])
          }
        }
      }
    }

    const ribMesh = new THREE.InstancedMesh(ribGeometry, ribMaterial, ribMatrices.length)
    ribMesh.name = 'serial-tunnel-ribs'
    const stripMesh = new THREE.InstancedMesh(stripGeometry, stripMaterial, ribMatrices.length)
    stripMesh.name = 'serial-tunnel-glow-strips'
    ribMatrices.forEach((m, i) => {
      ribMesh.setMatrixAt(i, m)
      stripMesh.setMatrixAt(i, m)
    })
    ribMesh.instanceMatrix.needsUpdate = true
    stripMesh.instanceMatrix.needsUpdate = true

    const bulbGeo = new THREE.SphereGeometry(mobile ? 0.05 : 0.048, 6, 5)
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPositions.length)
    bulbMesh.name = 'serial-tunnel-bulbs'
    const c = new THREE.Color()
    scl.setScalar(1)
    bulbPositions.forEach((p, i) => {
      pos.set(p[0], p[1], p[2])
      matrix.compose(pos, quat, scl)
      bulbMesh.setMatrixAt(i, matrix)
      bulbMesh.setColorAt(i, c.set(bulbColors[i]))
    })
    bulbMesh.instanceMatrix.needsUpdate = true
    if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true
    bulbMesh.frustumCulled = false
    ribMesh.frustumCulled = false
    stripMesh.frustumCulled = false

    return { ribMesh, stripMesh, bulbMesh, ribGeometry, ribMaterial, stripGeometry, stripMaterial, bulbGeo, bulbMat }
  }, [mobile])

  useEffect(() => () => {
    tunnel.ribMesh.dispose()
    tunnel.stripMesh.dispose()
    tunnel.bulbMesh.dispose()
    tunnel.ribGeometry.dispose()
    tunnel.ribMaterial.dispose()
    tunnel.stripGeometry.dispose()
    tunnel.stripMaterial.dispose()
    tunnel.bulbGeo.dispose()
    tunnel.bulbMat.dispose()
  }, [tunnel])

  return (
    <group name="serial-light-tunnel">
      <primitive object={tunnel.ribMesh} />
      <primitive object={tunnel.stripMesh} />
      <primitive object={tunnel.bulbMesh} />
      {/* Balanced warm pools washing the path, bridge, hanging photo cards, and inner tulip borders */}
      {(mobile ? [-14, -38, -58] : [-8, -22, -37, -51, -62]).map((z) => (
        <pointLight
          key={z}
          position={[0, 3.6, z]}
          color="#ffd18a"
          intensity={mobile ? 11 : 12}
          distance={20}
          decay={1.6}
        />
      ))}
    </group>
  )
}
