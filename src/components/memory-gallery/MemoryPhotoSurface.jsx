import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { PHOTO_SURFACE_OFFSET } from './MemoryGalleryConfig'

function fitTexture(texture, fit, width, height) {
  const fitted = texture.clone()
  fitted.colorSpace = THREE.SRGBColorSpace
  fitted.wrapS = THREE.ClampToEdgeWrapping
  fitted.wrapT = THREE.ClampToEdgeWrapping

  const imageAspect = fitted.image.width / fitted.image.height
  const surfaceAspect = width / height

  if (fit === 'cover') {
    if (imageAspect > surfaceAspect) {
      fitted.repeat.x = surfaceAspect / imageAspect
      fitted.offset.x = (1 - fitted.repeat.x) / 2
    } else {
      fitted.repeat.y = imageAspect / surfaceAspect
      fitted.offset.y = (1 - fitted.repeat.y) / 2
    }
  }

  fitted.needsUpdate = true
  return fitted
}

export default function MemoryPhotoSurface({
  image,
  fit = 'cover',
  geometry,
  onClick,
  onPointerOver,
  onPointerOut,
}) {
  const [loadedTexture, setLoadedTexture] = useState(null)

  useEffect(() => {
    let active = true
    const sourceTexture = new THREE.TextureLoader().load(
      image,
      (texture) => {
        if (!active) {
          texture.dispose()
          return
        }
        setLoadedTexture(texture)
      },
      undefined,
      (error) => {
        if (active) console.error(`Unable to load memory photo "${image}".`, error)
      },
    )

    return () => {
      active = false
      sourceTexture.dispose()
    }
  }, [image])

  const texture = useMemo(
    () => loadedTexture ? fitTexture(loadedTexture, fit, 1.24, 1.24) : null,
    [loadedTexture, fit],
  )
  const material = useMemo(
    () => texture
      ? new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        toneMapped: false,
        depthWrite: false,
      })
      : null,
    [texture],
  )
  const imageAspect = texture ? texture.image.width / texture.image.height : 1
  const scale = fit === 'contain'
    ? imageAspect > 1 ? [1, 1 / imageAspect, 1] : [imageAspect, 1, 1]
    : [1, 1, 1]

  useEffect(() => {
    if (!material || !texture) return undefined
    return () => {
      material.dispose()
      texture.dispose()
    }
  }, [material, texture])

  if (!material) return null

  return (
    <mesh
      position={[0, 0, PHOTO_SURFACE_OFFSET]}
      scale={scale}
      geometry={geometry}
      material={material}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    />
  )
}
