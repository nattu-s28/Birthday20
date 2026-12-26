import { BRIDGE_LENGTH, BRIDGE_START_DISTANCE } from './worldConfig'

function bridgeHeight(distance) {
  const progress = (distance - BRIDGE_START_DISTANCE) / BRIDGE_LENGTH
  return 0.18 + Math.sin(progress * Math.PI) * 0.58
}

function RailPost({ x, distance, castShadow }) {
  return (
    <group position={[x, bridgeHeight(distance), -distance]}>
      <mesh position={[0, 0.62, 0]} castShadow={castShadow}>
        <cylinderGeometry args={[0.055, 0.075, 1.24, 8]} />
        <meshStandardMaterial color="#c6a363" metalness={0.62} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.26, 0]}>
        <sphereGeometry args={[0.11, 10, 8]} />
        <meshStandardMaterial color="#f0d7a4" metalness={0.5} roughness={0.28} />
      </mesh>
    </group>
  )
}

function BridgeRail({ x, mobile }) {
  const segments = mobile ? 10 : 14
  return (
    <group>
      {Array.from({ length: segments }, (_, index) => {
        const distance = BRIDGE_START_DISTANCE + (index + 0.5) * BRIDGE_LENGTH / segments
        const next = distance + BRIDGE_LENGTH / segments
        const y = bridgeHeight(distance)
        const rise = bridgeHeight(next) - y
        return (
          <group key={index}>
            {[0.48, 0.92, 1.25].map((height, rail) => (
              <mesh
                key={rail}
                position={[x, y + height, -distance - BRIDGE_LENGTH / segments / 2]}
                rotation={[Math.atan2(rise, BRIDGE_LENGTH / segments), 0, 0]}
                castShadow={!mobile}
              >
                <boxGeometry args={[0.095, 0.095, BRIDGE_LENGTH / segments + 0.08]} />
                <meshStandardMaterial
                  color={rail === 2 ? '#d9bc83' : '#9a794c'}
                  metalness={0.42}
                  roughness={0.42}
                />
              </mesh>
            ))}
          </group>
        )
      })}
      {Array.from({ length: 10 }, (_, index) => {
        const distance = BRIDGE_START_DISTANCE + index * BRIDGE_LENGTH / 9
        return <RailPost key={index} x={x} distance={distance} castShadow={!mobile} />
      })}
    </group>
  )
}

export default function DecoratedBridge({ mobile }) {
  const plankCount = mobile ? 18 : 28
  return (
    <group>
      {Array.from({ length: plankCount }, (_, index) => {
        const distance = BRIDGE_START_DISTANCE + index * BRIDGE_LENGTH / (plankCount - 1)
        const y = bridgeHeight(distance)
        return (
          <mesh key={index} position={[0, y, -distance]} receiveShadow={!mobile} castShadow={!mobile}>
            <boxGeometry args={[7.6, 0.22, BRIDGE_LENGTH / plankCount + 0.04]} />
            <meshStandardMaterial
              color={index % 2 ? '#b79065' : '#c5a176'}
              roughness={0.78}
            />
          </mesh>
        )
      })}
      <BridgeRail x={-3.85} mobile={mobile} />
      <BridgeRail x={3.85} mobile={mobile} />
      <pointLight position={[0, 2.25, -25.5]} color="#ffe6bf" intensity={1.2} distance={24} decay={2} />
    </group>
  )
}
