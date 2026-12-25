import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { PerformanceMonitor, Sparkles } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import CameraRig from './CameraRig'
import Entrance from './Entrance'
import Corridor from './Corridor'
import Petals from './Petals'
import CakeTable from './CakeTable'
import MemoryGallery from './memory-gallery/MemoryGallery'
import Fallback from './Fallback'

export default function Scene({
  wished,
  mobile,
  selectedFrameId,
  onFrameSelect,
  onProgress,
}) {
  const [dpr, setDpr] = useState(mobile ? [1, 1.15] : [1, 1.5])
  return (
    <Canvas
      fallback={<Fallback />}
      shadows={!mobile}
      dpr={dpr}
      camera={{ position: [0, 1.75, 14], fov: 55, near: 0.1, far: 140 }}
      gl={{ powerPreference: 'high-performance', antialias: !mobile }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <color attach="background" args={['#0d0806']} />
      <fog attach="fog" args={['#0d0806', 14, 95]} />
      <ambientLight intensity={0.28} color="#ffd9b0" />
      <hemisphereLight args={['#ffdcb0', '#2a1810', 0.4]} />
      <directionalLight position={[4, 10, 8]} color="#fff0c9" intensity={mobile ? 1.2 : 1.8} castShadow={!mobile} shadow-mapSize={[mobile ? 512 : 2048, mobile ? 512 : 2048]} shadow-bias={-0.00015} shadow-normalBias={0.018} shadow-radius={3} />
      <CameraRig onProgress={onProgress} />
      <Entrance mobile={mobile} />
      <Corridor mobile={mobile} />
      <Suspense fallback={null}>
        <MemoryGallery
          mobile={mobile}
          selectedFrameId={selectedFrameId}
          onFrameSelect={onFrameSelect}
        />
      </Suspense>
      <Petals mobile={mobile} />
      <CakeTable wished={wished} mobile={mobile} />
      <Sparkles count={mobile ? 60 : 160} scale={[4.5, 3.6, 62]} position={[0, 2, -30]} size={mobile ? 2.5 : 3} speed={0.25} opacity={0.7} color="#ffd9a0" />
      <Sparkles count={mobile ? 25 : 60} scale={[9, 5, 12]} position={[0, 2.5, 8]} size={3} speed={0.2} opacity={0.6} color="#ffd9a0" />
      {!mobile && (
        <EffectComposer multisampling={2}>
          <Bloom intensity={0.55} luminanceThreshold={0.9} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette offset={0.3} darkness={0.72} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
