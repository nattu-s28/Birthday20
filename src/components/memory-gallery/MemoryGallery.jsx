import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import MemoryFrame3D from './MemoryFrame3D'
import { MEMORY_GALLERY } from './memoryGalleryData'
import {
  CAMERA_START_Z,
  FRAME_ART_URL,
  FRAME_SIZE,
  getResponsiveCameraProfile,
  PHOTO_SIZE,
} from './MemoryGalleryConfig'

function createFrameRingGeometry() {
  const outer = new THREE.Shape()
  outer.moveTo(-FRAME_SIZE / 2, -FRAME_SIZE / 2)
  outer.lineTo(FRAME_SIZE / 2, -FRAME_SIZE / 2)
  outer.lineTo(FRAME_SIZE / 2, FRAME_SIZE / 2)
  outer.lineTo(-FRAME_SIZE / 2, FRAME_SIZE / 2)
  outer.closePath()

  const aperture = new THREE.Path()
  aperture.moveTo(-PHOTO_SIZE / 2, -PHOTO_SIZE / 2)
  aperture.lineTo(-PHOTO_SIZE / 2, PHOTO_SIZE / 2)
  aperture.lineTo(PHOTO_SIZE / 2, PHOTO_SIZE / 2)
  aperture.lineTo(PHOTO_SIZE / 2, -PHOTO_SIZE / 2)
  aperture.closePath()
  outer.holes.push(aperture)

  return new THREE.ExtrudeGeometry(outer, {
    depth: 0.055,
    bevelEnabled: false,
    curveSegments: 2,
  })
}

function ease(value) {
  const t = THREE.MathUtils.clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

export default function MemoryGallery({ mobile, selectedFrameId, onFrameSelect }) {
  const decorationTexture = useLoader(THREE.TextureLoader, FRAME_ART_URL)
  const gl = useThree((state) => state.gl)
  const width = useThree((state) => state.size.width)
  const height = useThree((state) => state.size.height)
  const profile = getResponsiveCameraProfile(width, height)
  const ringRef = useRef()
  const loadedRangeSignature = useRef('')
  const [photoVisibleIds, setPhotoVisibleIds] = useState([])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const baseGold = useMemo(() => new THREE.Color('#a88a53'), [])
  const highlightGold = useMemo(() => new THREE.Color('#f0d184'), [])

  const frameGeometry = useMemo(
    () => new THREE.PlaneGeometry(FRAME_SIZE, FRAME_SIZE),
    [],
  )
  const photoGeometry = useMemo(
    () => new THREE.PlaneGeometry(PHOTO_SIZE, PHOTO_SIZE),
    [],
  )
  const ringGeometry = useMemo(createFrameRingGeometry, [])
  const ringMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#d6b66f',
    metalness: 0.78,
    roughness: 0.28,
    emissive: '#3a250a',
    emissiveIntensity: 0.22,
  }), [])
  const decorationMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    map: decorationTexture,
    color: '#ffffff',
    transparent: true,
    opacity: 1,
    alphaTest: 0.015,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  }), [decorationTexture])

  useLayoutEffect(() => {
    decorationTexture.colorSpace = THREE.SRGBColorSpace
    decorationTexture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    decorationTexture.needsUpdate = true
  }, [decorationTexture, gl])

  useEffect(() => () => {
    frameGeometry.dispose()
    photoGeometry.dispose()
    ringGeometry.dispose()
    ringMaterial.dispose()
    decorationMaterial.dispose()
  }, [decorationMaterial, frameGeometry, photoGeometry, ringGeometry, ringMaterial])

  useLayoutEffect(() => {
    const rings = ringRef.current
    if (!rings) return

    MEMORY_GALLERY.forEach((frame, index) => {
      dummy.position.set(frame.x, frame.y, frame.z)
      dummy.rotation.set(0, frame.rotationY, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      rings.setMatrixAt(index, dummy.matrix)
      rings.setColorAt(index, baseGold)
    })
    rings.instanceMatrix.needsUpdate = true
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true
  }, [baseGold, dummy])

  useLayoutEffect(() => {
    const rings = ringRef.current
    if (!rings) return
    MEMORY_GALLERY.forEach((frame, index) => {
      rings.setColorAt(index, frame.id === selectedFrameId ? highlightGold : baseGold)
    })
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true
  }, [baseGold, highlightGold, selectedFrameId])

  useFrame(() => {
    const progress = scrollState.cameraPathProgress
    const easedProgress = ease(progress)
    const cameraZ = THREE.MathUtils.lerp(CAMERA_START_Z, profile.endZ, easedProgress)
    const visibleIds = MEMORY_GALLERY
      .filter((frame) => frame.image && Math.abs(frame.z - cameraZ) < 14)
      .map((frame) => frame.id)
    const signature = visibleIds.join(',')
    if (signature !== loadedRangeSignature.current) {
      loadedRangeSignature.current = signature
      setPhotoVisibleIds(visibleIds)
    }
  })

  return (
    <group>
      <instancedMesh
        ref={ringRef}
        args={[ringGeometry, ringMaterial, MEMORY_GALLERY.length]}
        castShadow={!mobile}
        receiveShadow={!mobile}
        frustumCulled={false}
      />
      {MEMORY_GALLERY.map((frame) => (
        <MemoryFrame3D
          key={frame.id}
          frame={frame}
          photoVisible={photoVisibleIds.includes(frame.id)}
          frameGeometry={frameGeometry}
          photoGeometry={photoGeometry}
          decorationMaterial={decorationMaterial}
          mobile={mobile}
          onSelect={onFrameSelect}
        />
      ))}
    </group>
  )
}
