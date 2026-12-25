import { MeshReflectorMaterial } from '@react-three/drei'
import CorridorPortalDoor from './CorridorPortalDoor'
import Scatter from './Scatter'
import { DIM } from '../lib/utils'

const { W, H, L } = DIM

export default function Corridor({ mobile, transitioning }) {
  const lightZ = mobile ? [-8, -20, -32, -44] : [-5, -13, -21, -29, -37, -45, -52]
  const downlights = Array.from({ length: 10 }, (_, i) => ({ p: [0, H - 0.01, -3 - i * 5.6], s: [1, 1, 1], r: [Math.PI / 2, 0, 0], c: '#ffe2b0' }))
  return (
    <group>
      {/* Polished floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -L / 2]} receiveShadow>
        <planeGeometry args={[W, L]} />
        {mobile ? (
          <meshStandardMaterial color="#2b1d15" roughness={0.25} metalness={0.4} />
        ) : (
          <MeshReflectorMaterial
            resolution={512}
            blur={[300, 100]}
            mixBlur={1}
            mixStrength={1.4}
            roughness={0.85}
            depthScale={0.8}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#2a1b13"
            metalness={0.5}
            mirror={0}
          />
        )}
      </mesh>
      {/* Walls, ceiling, end wall */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.15), H / 2, -L / 2]} receiveShadow>
          <boxGeometry args={[0.3, H, L]} />
          <meshStandardMaterial color="#e8dcc6" roughness={0.88} />
        </mesh>
      ))}
      <mesh position={[0, H + 0.15, -L / 2]}>
        <boxGeometry args={[W + 0.6, 0.3, L]} />
        <meshStandardMaterial color="#d8c9b0" roughness={0.9} />
      </mesh>
      <mesh position={[0, H / 2, -L - 0.15]} receiveShadow>
        <boxGeometry args={[W + 0.6, H, 0.3]} />
        <meshStandardMaterial color="#e8dcc6" roughness={0.9} />
      </mesh>
      <CorridorPortalDoor mobile={mobile} transitioning={transitioning} />
      {/* Skirting + warm LED strips along both bottom edges */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (W / 2 - 0.025), 0.06, -L / 2]}>
            <boxGeometry args={[0.05, 0.12, L]} />
            <meshStandardMaterial color="#2a1a12" roughness={0.5} />
          </mesh>
          <mesh position={[s * (W / 2 - 0.06), 0.13, -L / 2]}>
            <boxGeometry args={[0.03, 0.025, L]} />
            <meshBasicMaterial color="#ffb45a" toneMapped={false} />
          </mesh>
          <mesh position={[s * (W / 2 - 0.05), H - 0.04, -L / 2]}>
            <boxGeometry args={[0.04, 0.02, L]} />
            <meshBasicMaterial color="#c98a45" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <Scatter items={downlights} basic><circleGeometry args={[0.12, 16]} /></Scatter>
      {lightZ.map((z) => (
        <pointLight key={z} position={[0, 3.6, z]} color="#ffc785" intensity={mobile ? 40 : 28} distance={16} decay={2} />
      ))}
    </group>
  )
}
