import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../lib/scrollState'
import { TABLE_Z } from '../lib/utils'
import {
  CAMERA_CONTROL,
  CAMERA_START_Z,
  getResponsiveCameraProfile,
} from './memory-gallery/MemoryGalleryConfig'

const forward = new THREE.Vector3(0, 0, -1)
const position = new THREE.Vector3()
const forwardTarget = new THREE.Vector3()
const cakeTarget = new THREE.Vector3(0, 1.05, TABLE_Z)
const target = new THREE.Vector3()
const baseDirection = new THREE.Vector3()
const baseRotation = new THREE.Quaternion()
const lookOffset = new THREE.Quaternion()
const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ')

function smooth(value) {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

function moveTowards(value, destination, amount) {
  return value < destination
    ? Math.min(value + amount, destination)
    : Math.max(value - amount, destination)
}

export default function CameraRig({ onProgress }) {
  const gl = useThree((state) => state.gl)
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const profile = useMemo(() => getResponsiveCameraProfile(width, height), [width, height])
  const lastPhase = useRef(null)

  useEffect(() => {
    const canvas = gl.domElement
    const previousTouchAction = canvas.style.touchAction
    const pointer = {
      id: null,
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      dragging: false,
    }

    canvas.style.touchAction = 'none'

    const stopDrag = () => {
      if (pointer.dragging) scrollState.suppressFrameClickUntil = performance.now() + 350
      pointer.id = null
      pointer.dragging = false
    }

    const onPointerDown = (event) => {
      if (
        scrollState.isMemoryOpen
        || pointer.id !== null
        || !event.isPrimary
        || event.button !== 0
      ) return

      pointer.id = event.pointerId
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.startX = event.clientX
      pointer.startY = event.clientY
      pointer.dragging = false
      canvas.setPointerCapture?.(event.pointerId)
    }

    const onPointerMove = (event) => {
      if (event.pointerId !== pointer.id || scrollState.isMemoryOpen) return

      const dx = event.clientX - pointer.x
      const dy = event.clientY - pointer.y
      pointer.x = event.clientX
      pointer.y = event.clientY

      if (
        !pointer.dragging
        && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 5
      ) return

      pointer.dragging = true
      scrollState.suppressFrameClickUntil = performance.now() + 350
      event.preventDefault()
      scrollState.lookYaw -= dx * CAMERA_CONTROL.lookSensitivity
      scrollState.lookPitch = THREE.MathUtils.clamp(
        scrollState.lookPitch - dy * CAMERA_CONTROL.lookSensitivity,
        CAMERA_CONTROL.minPitch,
        CAMERA_CONTROL.maxPitch,
      )
    }

    const onPointerUp = (event) => {
      if (event.pointerId !== pointer.id) return
      stopDrag()
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stopDrag()
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove, { passive: false })
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('lostpointercapture', onPointerUp)
    window.addEventListener('blur', stopDrag)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      canvas.style.touchAction = previousTouchAction
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('lostpointercapture', onPointerUp)
      window.removeEventListener('blur', stopDrag)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [gl])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const aspect = state.size.width / state.size.height
    const narrowPortrait = aspect < 1 && state.size.width <= 430
    const portrait = aspect < 1
    if (scrollState.isMemoryOpen) {
      scrollState.movementDirection = 0
      scrollState.movementVelocity = 0
    } else {
      const direction = scrollState.movementDirection
      const desiredVelocity = direction * CAMERA_CONTROL.maxProgressSpeed
      scrollState.movementVelocity = moveTowards(
        scrollState.movementVelocity,
        desiredVelocity,
        CAMERA_CONTROL.acceleration * dt,
      )
      scrollState.progress = THREE.MathUtils.clamp(
        scrollState.progress + scrollState.movementVelocity * dt,
        0,
        1,
      )
      if (scrollState.progress === 0 || scrollState.progress === 1) {
        scrollState.movementVelocity = 0
        scrollState.movementDirection = 0
      }
    }

    const progress = scrollState.progress
    const easedProgress = smooth(progress)
    const z = THREE.MathUtils.lerp(CAMERA_START_Z, profile.endZ, easedProgress)
    const y = THREE.MathUtils.lerp(profile.initialCameraY, 1.55, easedProgress)
    position.set(0, y, z)

    forwardTarget.set(
      0,
      THREE.MathUtils.lerp(profile.initialLookY, 1.5, easedProgress),
      z - 20,
    )
    target.lerpVectors(forwardTarget, cakeTarget, smooth((progress - 0.7) / 0.3))
    baseDirection.subVectors(target, position).normalize()
    baseRotation.setFromUnitVectors(forward, baseDirection)
    lookEuler.set(scrollState.lookPitch, scrollState.lookYaw, 0, 'YXZ')
    lookOffset.setFromEuler(lookEuler)

    const camera = state.camera
    camera.position.copy(position)
    camera.up.set(0, 1, 0)
    camera.quaternion.copy(baseRotation).multiply(lookOffset)
    const fovStart = narrowPortrait ? 76 : portrait ? 70 : aspect < 1.35 ? 62 : 55
    camera.fov = THREE.MathUtils.lerp(fovStart, profile.fovEnd, easedProgress)
    camera.updateProjectionMatrix()

    scrollState.cameraPathProgress = progress
    const phase = progress >= 0.999 ? 'reveal' : progress <= 0.001 ? 'intro' : 'travel'
    if (phase !== lastPhase.current) {
      lastPhase.current = phase
      onProgress?.(progress, phase)
    }
  })

  return null
}
