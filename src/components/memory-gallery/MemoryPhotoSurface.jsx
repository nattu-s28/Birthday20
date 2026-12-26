import { useEffect, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { getGraphicsProfile, getSafeAnisotropy } from '../../lib/graphicsProfile'
import { PHOTO_SURFACE_OFFSET } from './MemoryGalleryConfig'

function fitTexture(texture, fit, width, height, anisotropy) {
  const fitted = texture.clone()
  fitted.colorSpace = THREE.SRGBColorSpace
  fitted.wrapS = THREE.ClampToEdgeWrapping
  fitted.wrapT = THREE.ClampToEdgeWrapping
  // Crisp mipmapped filtering so gallery photos stay razor-sharp even at oblique angles on mobile
  fitted.generateMipmaps = true
  fitted.minFilter = THREE.LinearMipmapLinearFilter
  fitted.magFilter = THREE.LinearFilter
  fitted.anisotropy = anisotropy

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
  mobile = false,
  onClick,
  onPointerOver,
  onPointerOut,
}) {
  const gl = useThree((state) => state.gl)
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

  const anisotropy = getSafeAnisotropy(gl, getGraphicsProfile(mobile).photoAnisotropy)
  const texture = useMemo(
    () => loadedTexture ? fitTexture(loadedTexture, fit, 1.24, 1.24, anisotropy) : null,
    [loadedTexture, fit, anisotropy],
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
