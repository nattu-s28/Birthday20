import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../lib/scrollState'
import { TABLE_Z } from '../lib/utils'

const START_Z = 14
const ahead = new THREE.Vector3()
const cake = new THREE.Vector3(0, 1.05, TABLE_Z)
const look = new THREE.Vector3()
const smooth = (x) => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t) }

// A single straight dolly along the corridor axis (x is always 0).
// The scroll value is damped each frame so the camera glides and never jitters.
export default function CameraRig({ mobile }) {
  const p = useRef(0)
  useFrame((state, dt) => {
    const cam = state.camera
    const width = state.size.width
    const height = state.size.height
    const aspect = width / height
    p.current = THREE.MathUtils.damp(p.current, scrollState.progress, 4.5, Math.min(dt, 0.05))
    const t = Math.min(p.current, 1)
    const e = smooth(t) // slow start, slow arrival
    const portrait = aspect < 1
    const narrowPortrait = portrait && width <= 430
    const endZ = portrait ? -48.5 : -50.5
    const z = THREE.MathUtils.lerp(START_Z, endZ, e)
    const y0 = narrowPortrait ? 1.95 : portrait ? 1.85 : 1.75
    const y = THREE.MathUtils.lerp(y0, 1.55, e)
    cam.position.set(0, y, z)
    ahead.set(0, THREE.MathUtils.lerp(narrowPortrait ? 3.0 : portrait ? 2.5 : 1.7, 1.5, e), z - 20)
    look.lerpVectors(ahead, cake, smooth((t - 0.7) / 0.3))
    cam.lookAt(look)
    const fov0 = narrowPortrait ? 76 : portrait ? 70 : aspect < 1.35 ? 62 : 55
    const fov1 = portrait ? 56 : 42
    cam.fov = THREE.MathUtils.lerp(fov0, fov1, e)
    cam.updateProjectionMatrix()
  })
  return null
}
