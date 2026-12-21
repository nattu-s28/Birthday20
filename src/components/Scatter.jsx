import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

// One draw call for many repeated objects (petals, leaves, blossoms, bulbs, pearls...).
// items: [{ p:[x,y,z], s:[x,y,z], r:[x,y,z], c:'#hex' }]
export default function Scatter({ items, children, roughness = 0.7, basic = false, shadow = false }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.scale.set(...it.s)
      o.rotation.set(...(it.r || [0, 0, 0]))
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.set(it.c))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [items])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={shadow} frustumCulled={false}>
      {children}
      {basic ? <meshBasicMaterial toneMapped={false} /> : <meshStandardMaterial roughness={roughness} />}
    </instancedMesh>
  )
}
