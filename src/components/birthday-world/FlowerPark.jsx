import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { rng } from '../../lib/utils'
import GardenGrass from './GardenGrass'
import GardenTulips from './GardenTulips'
import { isExcludedFromMeadow } from './worldConfig'

function createGroundShape() {
  const shape = new THREE.Shape()
  shape.moveTo(-65, -6)
  shape.lineTo(65, -6)
  shape.lineTo(65, 96)
  shape.lineTo(-65, 96)
  shape.closePath()

  const river = new THREE.Path()
  river.moveTo(-66, 20.1)
  river.lineTo(-66, 30.9)
  river.lineTo(66, 30.9)
  river.lineTo(66, 20.1)
  river.closePath()
  shape.holes.push(river)
  return shape
}

const GROUND_SHAPE = createGroundShape()

function createTreeInstances(mobile) {
  const random = rng(198412)
  const trees = []
  const count = mobile ? 20 : 34
  for (let attempt = 0; trees.length < count && attempt < count * 30; attempt++) {
    const side = trees.length % 2 ? 1 : -1
    const distance = 10 + random() * 25
    const z = 3 - random() * 91
    if (isExcludedFromMeadow(side * distance, z, 2.2) || Math.abs(z + 25.5) < 8 || (z < -62 && z > -94 && distance < 20) || (side < 0 && z > -76 && z < -28 && distance < 22)) continue
    const height = 4.1 + random() * 2.4
    const size = 1.5 + random() * 1.25
    trees.push({
      position: new THREE.Vector3(side * distance, 0, z),
      height,
      size,
      color: new THREE.Color(['#547d48', '#658952', '#80945b'][Math.floor(random() * 3)]),
    })
  }
  return trees
}

function TreeLine({ mobile }) {
  const trees = useMemo(() => createTreeInstances(mobile), [mobile])
  const trunkGeometry = useMemo(() => new THREE.CylinderGeometry(0.18, 0.3, 1, 8), [])
  const crownGeometry = useMemo(() => new THREE.IcosahedronGeometry(1, 2), [])
  const trunkMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#76553a', roughness: 0.9 }), [])
  const crownMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#63834e', roughness: 0.88 }), [])
  const trunkRef = useRef(null)
  const crownRef = useRef(null)

  useLayoutEffect(() => {
    if (!trunkRef.current || !crownRef.current) return
    const matrix = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const identity = new THREE.Quaternion()
    trees.forEach((tree, index) => {
      position.set(tree.position.x, tree.height / 2, tree.position.z)
      scale.set(1, tree.height, 1)
      matrix.compose(position, identity, scale)
      trunkRef.current.setMatrixAt(index, matrix)
      position.y = tree.height + tree.size * 0.5
      scale.set(tree.size, tree.size * 1.05, tree.size)
      matrix.compose(position, identity, scale)
      crownRef.current.setMatrixAt(index, matrix)
      crownRef.current.setColorAt(index, tree.color)
    })
    trunkRef.current.instanceMatrix.needsUpdate = true
    crownRef.current.instanceMatrix.needsUpdate = true
    if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true
  }, [trees])

  return (
    <>
      <instancedMesh ref={trunkRef} args={[trunkGeometry, trunkMaterial, trees.length]} castShadow={!mobile} receiveShadow={!mobile} />
      <instancedMesh ref={crownRef} args={[crownGeometry, crownMaterial, trees.length]} castShadow={!mobile} />
    </>
  )
}

function GardenPath() {
  return (
    <group>
      <mesh position={[0, -0.145, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.6, 24]} />
        <meshStandardMaterial color="#c4a982" roughness={1} />
      </mesh>
      <mesh position={[0, -0.13, -63.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.1, 65]} />
        <meshStandardMaterial color="#d3bd9f" roughness={1} />
      </mesh>
    </group>
  )
}

export default function FlowerPark({ mobile, windUniforms }) {
  return (
    <group>
      <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <shapeGeometry args={[GROUND_SHAPE]} />
        <meshStandardMaterial color="#648c54" roughness={0.96} />
      </mesh>
      <GardenPath />
      <TreeLine mobile={mobile} />
      <GardenGrass mobile={mobile} windUniforms={windUniforms} />
      <GardenTulips mobile={mobile} windUniforms={windUniforms} />
      <mesh position={[-38, 3, -45]} scale={[28, 12, 14]} receiveShadow>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#9ab488" roughness={1} />
      </mesh>
      <mesh position={[39, 3.5, -57]} scale={[32, 13, 16]} receiveShadow>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#8da97c" roughness={1} />
      </mesh>
    </group>
  )
}
