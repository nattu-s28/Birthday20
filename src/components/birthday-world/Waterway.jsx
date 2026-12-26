import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const waterVertexShader = `
  varying vec2 vUv;
  varying float vWave;
  uniform float uTime;

  void main() {
    vUv = uv;
    vec3 displaced = position;
    float wave = sin(position.x * 0.48 - uTime * 1.7 + position.y * 0.7) * 0.035
      + sin(position.x * 0.93 - uTime * 2.3 - position.y * 1.4) * 0.018
      + sin(position.x * 0.21 - uTime * 0.9 + position.y * 2.2) * 0.012;
    displaced.z += wave;
    vWave = wave;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

const waterFragmentShader = `
  varying vec2 vUv;
  varying float vWave;
  uniform float uTime;

  void main() {
    float flow = vUv.x * 38.0 - uTime * 2.4;
    float current = 0.5 + 0.5 * sin(flow + sin(vUv.y * 19.0 + flow * 0.12) * 0.7);
    float fineCurrent = pow(max(0.0, sin(flow * 2.4 + vUv.y * 47.0)), 12.0);
    float glint = pow(max(0.0, sin(flow * 0.75 + vUv.y * 31.0)), 20.0);
    vec3 deep = vec3(0.035, 0.22, 0.27);
    vec3 light = vec3(0.18, 0.49, 0.52);
    vec3 color = mix(deep, light, 0.2 + current * 0.28 + vWave * 2.5);
    color += vec3(0.24, 0.34, 0.32) * fineCurrent * 0.24;
    color += vec3(0.44, 0.52, 0.45) * glint * 0.22;
    gl_FragColor = vec4(color, 1.0);
  }
`

function LotusGarden({ mobile }) {
  const random = useMemo(() => {
    let value = 7293
    return () => {
      value = (value * 1664525 + 1013904223) % 4294967296
      return value / 4294967296
    }
  }, [])
  const leaves = useMemo(() => Array.from({ length: 22 }, () => ({
    x: -55 + random() * 110,
    z: -25.5 + (random() - 0.5) * 8.6,
    scale: 0.36 + random() * 0.48,
    rotation: random() * Math.PI * 2,
  })), [random])
  const flowers = useMemo(() => Array.from({ length: 8 }, () => ({
    x: -50 + random() * 100,
    z: -25.5 + (random() - 0.5) * 7.4,
    color: random() > 0.5 ? '#f5eadd' : '#f0a8c0',
    rotation: random() * Math.PI * 2,
  })), [random])
  const leavesRef = useRef(null)
  const petalsRef = useRef(null)
  const centersRef = useRef(null)
  const leafGeometry = useMemo(() => new THREE.CircleGeometry(1, 20), [])
  const petalGeometry = useMemo(() => new THREE.SphereGeometry(1, 8, 6), [])
  const centerGeometry = useMemo(() => new THREE.SphereGeometry(1, 8, 6), [])
  const leafMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#4f8064',
    roughness: 0.84,
    side: THREE.DoubleSide,
  }), [])
  const petalMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.5 }), [])
  const centerMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e5c27b', roughness: 0.55 }), [])

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const rotation = new THREE.Quaternion()
    const euler = new THREE.Euler()
    leaves.forEach((leaf, index) => {
      position.set(leaf.x, 0.035, leaf.z)
      scale.set(leaf.scale * 1.5, leaf.scale, 1)
      rotation.setFromEuler(euler.set(-Math.PI / 2, 0, leaf.rotation))
      matrix.compose(position, rotation, scale)
      leavesRef.current?.setMatrixAt(index, matrix)
    })
    if (leavesRef.current) leavesRef.current.instanceMatrix.needsUpdate = true

    const colorObj = new THREE.Color()
    let petalIndex = 0
    flowers.forEach((flower) => {
      colorObj.set(flower.color)
      const flowerCos = Math.cos(flower.rotation)
      const flowerSin = Math.sin(flower.rotation)
      for (let petal = 0; petal < 7; petal++) {
        const angle = petal * Math.PI * 2 / 7
        const localX = Math.cos(angle) * 0.12
        const localZ = Math.sin(angle) * 0.12
        position.set(
          flower.x + localX * flowerCos + localZ * flowerSin,
          0.12 + 0.06,
          flower.z - localX * flowerSin + localZ * flowerCos,
        )
        scale.set(0.1, 0.045, 0.22)
        rotation.setFromEuler(euler.set(0, flower.rotation - angle, -0.18))
        matrix.compose(position, rotation, scale)
        petalsRef.current?.setMatrixAt(petalIndex, matrix)
        petalsRef.current?.setColorAt(petalIndex, colorObj)
        petalIndex++
      }
    })
    if (petalsRef.current) {
      petalsRef.current.instanceMatrix.needsUpdate = true
      if (petalsRef.current.instanceColor) petalsRef.current.instanceColor.needsUpdate = true
    }

    flowers.forEach((flower, index) => {
      position.set(flower.x, 0.22, flower.z)
      scale.set(0.08, 0.055, 0.08)
      rotation.setFromEuler(euler.set(0, flower.rotation, 0))
      matrix.compose(position, rotation, scale)
      centersRef.current?.setMatrixAt(index, matrix)
    })
    if (centersRef.current) centersRef.current.instanceMatrix.needsUpdate = true
  }, [flowers, leaves])

  useEffect(() => () => {
    leafGeometry.dispose()
    petalGeometry.dispose()
    centerGeometry.dispose()
    leafMaterial.dispose()
    petalMaterial.dispose()
    centerMaterial.dispose()
  }, [centerGeometry, centerMaterial, leafGeometry, leafMaterial, petalGeometry, petalMaterial])

  return (
    <group position={[0, -0.105, 0]}>
      <instancedMesh ref={leavesRef} args={[leafGeometry, leafMaterial, leaves.length]} receiveShadow={!mobile} />
      <instancedMesh ref={petalsRef} args={[petalGeometry, petalMaterial, flowers.length * 7]} castShadow={!mobile} />
      <instancedMesh ref={centersRef} args={[centerGeometry, centerMaterial, flowers.length]} castShadow={!mobile} />
    </group>
  )
}

function Swan({ color = '#f8f6f0', neckRef }) {
  const bodyMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.72 }), [color])
  const neckCurve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0, 0),
    new THREE.Vector3(0.14, 0.36, 0),
    new THREE.Vector3(0.08, 0.78, 0),
    new THREE.Vector3(-0.08, 1.08, 0),
  ]), [])
  return (
    <group>
      <mesh position={[0, 0.23, 0]} scale={[0.82, 0.36, 1.18]} material={bodyMaterial} castShadow>
        <sphereGeometry args={[1, 20, 14]} />
      </mesh>
      <mesh position={[-0.22, 0.45, -0.32]} rotation={[0.2, 0, 0.18]} scale={[0.62, 0.2, 0.82]} material={bodyMaterial} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      <group ref={neckRef} position={[0.4, 0.3, 0.15]}>
        <mesh position={[0.03, 0.53, 0]} rotation={[0, 0, -0.28]} castShadow>
          <tubeGeometry args={[neckCurve, 14, 0.12, 8, false]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
        <mesh position={[-0.09, 1.07, 0]} scale={[0.2, 0.16, 0.15]} castShadow>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
        <mesh position={[-0.24, 1.04, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.12, 0.055, 0.07]}>
          <coneGeometry args={[1, 1, 8]} />
          <meshStandardMaterial color="#d98143" roughness={0.58} />
        </mesh>
        <mesh position={[-0.17, 1.13, 0.125]} scale={[0.025, 0.025, 0.018]}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color="#1e1a18" />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={side} position={[-0.06, 0.3, side * 0.35]} rotation={[side * 0.12, 0, -0.08]}>
          <mesh position={[-0.18, 0.1, side * 0.06]} scale={[0.56, 0.16, 0.33]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color="#e9e7e1" roughness={0.8} />
          </mesh>
          {Array.from({ length: 5 }, (_, feather) => (
            <mesh
              key={feather}
              position={[-0.38 + feather * 0.12, 0.15, side * (0.25 + feather * 0.025)]}
              rotation={[side * 0.12, 0, -0.24]}
              scale={[0.2, 0.07, 0.12]}
            >
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={feather % 2 ? '#f4f1eb' : '#fffdfa'} roughness={0.76} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Swans() {
  const birds = useRef([])
  const swanData = useMemo(() => [
    { x: -22, z: -25.5, phase: 0.2 },
    { x: 0, z: -25.5, phase: 2.4 },
    { x: 22, z: -25.5, phase: 4.1 },
  ], [])
  const necks = useRef([])
  useFrame(({ clock }) => {
    const time = clock.elapsedTime
    swanData.forEach((swan, index) => {
      const bird = birds.current[index]
      if (!bird) return
      bird.position.x = swan.x + Math.sin(time * 0.12 + swan.phase) * 4.2
      bird.position.y = -0.06 + Math.sin(time * 1.25 + swan.phase) * 0.035
      bird.position.z = swan.z + Math.sin(time * 0.08 + swan.phase) * 2
      bird.rotation.y = Math.sin(time * 0.14 + swan.phase) * 0.22
      const neck = necks.current[index]
      if (neck) neck.rotation.z = Math.sin(time * 0.62 + swan.phase) * 0.055
    })
  })

  return swanData.map((swan, index) => (
    <group key={index} ref={(node) => { birds.current[index] = node }} position={[swan.x, -0.06, swan.z]}>
      <group scale={0.48}>
        <Swan neckRef={(node) => { necks.current[index] = node }} />
      </group>
    </group>
  ))
}

export default function Waterway({ mobile = false }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: waterVertexShader,
    fragmentShader: waterFragmentShader,
    side: THREE.DoubleSide,
  }), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <group>
      <mesh position={[0, -0.49, -25.5]} receiveShadow={!mobile}>
        <boxGeometry args={[130, 0.45, 10.7]} />
        <meshStandardMaterial color="#435b48" roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, -0.19, -25.5 + side * 5.38]} receiveShadow={!mobile}>
          <boxGeometry args={[130, 0.28, 0.42]} />
          <meshStandardMaterial color={side < 0 ? '#637b59' : '#71835d'} roughness={0.94} />
        </mesh>
      ))}
      <mesh position={[0, -0.12, -25.5]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
        <planeGeometry args={[130, 10.7, mobile ? 72 : 180, mobile ? 10 : 20]} />
      </mesh>
      <LotusGarden mobile={mobile} />
      <Swans />
    </group>
  )
}
