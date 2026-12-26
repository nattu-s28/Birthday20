import { Text } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { FRAME_ART_OFFSET, FRAME_SIZE } from './MemoryGalleryConfig'
import MemoryPhotoSurface from './MemoryPhotoSurface'

export default function MemoryFrame3D({
  frame,
  photoVisible,
  frameGeometry,
  photoGeometry,
  decorationMaterial,
  mobile = false,
  onSelect,
}) {
  const captionMaterial = useMemo(() => frame.caption
    ? new THREE.MeshBasicMaterial({
      color: '#f4dfb8',
      transparent: true,
      opacity: 1,
      toneMapped: false,
    })
    : null, [frame.caption])

  useEffect(() => {
    if (!captionMaterial) return undefined
    return () => captionMaterial.dispose()
  }, [captionMaterial])

  const handleSelect = (event) => {
    event.stopPropagation()
    if (
      !scrollState.isMemoryOpen
      && !scrollState.isEnding
      && performance.now() >= scrollState.suppressFrameClickUntil
    ) onSelect(frame)
  }
  const handlePointerOver = (event) => {
    if (scrollState.isEnding) return
    event.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  const handlePointerOut = () => {
    document.body.style.cursor = ''
  }

  return (
    <group
      position={[frame.x, frame.y, frame.z]}
      rotation={[0, frame.rotationY, 0]}
    >
      {frame.image && photoVisible && (
        <MemoryPhotoSurface
          image={frame.image}
          fit={frame.fit}
          geometry={photoGeometry}
          mobile={mobile}
          onClick={handleSelect}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        />
      )}
      <mesh
        position={[0, 0, FRAME_ART_OFFSET]}
        geometry={frameGeometry}
        material={decorationMaterial}
        onClick={handleSelect}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      />
      {frame.caption && (
        <Text
          position={[0, -FRAME_SIZE / 2 - 0.12, FRAME_ART_OFFSET + 0.005]}
          fontSize={0.11}
          maxWidth={FRAME_SIZE}
          anchorX="center"
          anchorY="top"
          textAlign="center"
          material={captionMaterial}
        >
          {frame.caption}
        </Text>
      )}
    </group>
  )
}
