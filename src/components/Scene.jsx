import { lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { PerformanceMonitor, Sparkles } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import gsap from 'gsap'
import CameraRig from './CameraRig'
import Entrance from './Entrance'
import Corridor from './Corridor'
import Petals from './Petals'
import CloudTransition from './CloudTransition'
import MemoryGallery from './memory-gallery/MemoryGallery'
import MysteryGameScene, { DoorKeyUnlockSequence } from './mystery-game/MysteryGameScene'
import SpinWheelScene from './spin-wheel/SpinWheelScene'
import CakeCuttingScene from './cake-cutting/CakeCuttingScene'
import Fallback from './Fallback'
import { scrollState } from '../lib/scrollState'

const BirthdayWorld = lazy(() => import('./birthday-world/BirthdayWorld'))

export default function Scene({
  mobile,
  transitioning,
  selectedFrameId,
  onFrameSelect,
  onProgress,
  welcomeStarted,
  onWorldRevealComplete,
  onGiftSelect,
  onBalloonKiss,
  gameSceneActive,
  gameBoxes,
  pickedBoxIndex,
  canPickBox,
  onPickGameBox,
  doorUnlocking,
  doorUnlocked,
  onDoorUnlockComplete,
  wheelSceneActive,
  spinRequest,
  onSpinComplete,
  cakeStage,
  blowLevelRef,
  pointerRef,
  matchProgressRef,
  cutDragProgressRef,
  onCakeClick,
  onCakeEnterComplete,
  onMatchLit,
  onLightingComplete,
  onPerformCut,
  onSliceShowcaseStart,
  onCakeCutComplete,
  corridorReturnNonce,
}) {
  const [dpr, setDpr] = useState(mobile ? [1, 1.15] : [1, 1.5])
  const [environmentHidden, setEnvironmentHidden] = useState(false)
  const [worldVisible, setWorldVisible] = useState(false)
  const [worldReady, setWorldReady] = useState(false)
  const [cakeSceneVisible, setCakeSceneVisible] = useState(false)
  const environmentRef = useRef()
  const cloudProgress = useRef({ value: 0 })
  const cloudFade = useRef({ value: 0 })
  const transitionComplete = useRef(false)
  const origEnvMaterialsRef = useRef([])
  const handleWorldReady = useCallback(() => setWorldReady(true), [])

  useEffect(() => {
    if (!transitioning || !environmentRef.current) return undefined

    const environment = environmentRef.current
    const materials = new Set()
    environment.traverse((object) => {
      if (!object.material) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material) materials.add(material)
      }
    })

    const materialStates = [...materials].map((material) => ({
      material,
      opacity: material.opacity,
      transparent: material.transparent,
      depthWrite: material.depthWrite,
    }))
    origEnvMaterialsRef.current = materialStates
    materialStates.forEach(({ material }) => {
      material.transparent = true
      material.depthWrite = false
      material.needsUpdate = true
    })

    const timeline = gsap.timeline({
      onComplete: () => {
        environment.visible = false
        setEnvironmentHidden(true)
        scrollState.worldMode = true
        scrollState.progress = 0
        scrollState.cameraPathProgress = 0
        scrollState.lookYaw = 0
        scrollState.lookPitch = 0
        scrollState.movementDirection = 0
        scrollState.movementVelocity = 0
        setWorldVisible(true)
      },
    })
    timeline.to(cloudProgress.current, {
      value: 1,
      duration: 2,
      ease: 'power2.inOut',
    }, 0.55)
    if (materialStates.length) {
      timeline.to([...materials], {
        opacity: 0,
        duration: 1.8,
        ease: 'sine.inOut',
        stagger: 0.002,
      }, 0.65)
    }

    return () => {
      timeline.kill()
      if (transitionComplete.current) return
      materialStates.forEach(({ material, opacity, transparent, depthWrite }) => {
        material.opacity = opacity
        material.transparent = transparent
        material.depthWrite = depthWrite
        material.needsUpdate = true
      })
    }
  }, [transitioning])

  useEffect(() => {
    if (!transitioning || !worldVisible || !worldReady) return undefined

    const reveal = gsap.to(cloudFade.current, {
      value: 1,
      duration: 2,
      ease: 'sine.inOut',
      onComplete: () => {
        transitionComplete.current = true
        scrollState.isEnding = false
        onWorldRevealComplete?.()
      },
    })
    return () => reveal.kill()
  }, [transitioning, worldVisible, worldReady, onWorldRevealComplete])

  // Cloud vanish animation into the close-up Cake Cutting Scene
  useEffect(() => {
    if (cakeStage === 'idle') {
      setCakeSceneVisible(false)
      if (!transitioning) {
        cloudProgress.current.value = 0
        cloudFade.current.value = 0
      }
      return undefined
    }
    if (cakeStage !== 'entering') return undefined

    cloudProgress.current.value = 0
    cloudFade.current.value = 0
    const tl = gsap.timeline()
    tl.to(cloudProgress.current, {
      value: 1,
      duration: 0.85,
      ease: 'power2.inOut',
      onComplete: () => setCakeSceneVisible(true),
    })
    tl.to(cloudFade.current, {
      value: 1,
      duration: 1.05,
      ease: 'sine.inOut',
      onComplete: () => onCakeEnterComplete?.(),
    })
    return () => tl.kill()
  }, [cakeStage, onCakeEnterComplete, transitioning])

  // Restore Memory Corridor cleanly when returning from Celebration Area
  useEffect(() => {
    if (!corridorReturnNonce) return
    origEnvMaterialsRef.current.forEach(({ material, opacity, transparent, depthWrite }) => {
      material.opacity = opacity
      material.transparent = transparent
      material.depthWrite = depthWrite
      material.needsUpdate = true
    })
    if (environmentRef.current) environmentRef.current.visible = true
    cloudProgress.current.value = 0
    cloudFade.current.value = 0
    transitionComplete.current = false
    setCakeSceneVisible(false)
    setWorldVisible(false)
    setEnvironmentHidden(false)
    scrollState.worldMode = false
    scrollState.welcomeTriggered = false
    scrollState.isGameActive = false
    scrollState.isMemoryOpen = false
    scrollState.isEnding = false
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.lookYaw = 0
    scrollState.lookPitch = 0
    scrollState.progress = 0.92
    scrollState.cameraPathProgress = 0.92
  }, [corridorReturnNonce])

  const hideBloom = mobile || gameSceneActive || wheelSceneActive || cakeSceneVisible

  return (
    <Canvas
      fallback={<Fallback />}
      shadows={!mobile}
      dpr={dpr}
      camera={{ position: [0, 1.75, 14], fov: 55, near: 0.1, far: 1000 }}
      gl={{ powerPreference: 'high-performance', antialias: !mobile }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <color attach="background" args={[worldVisible ? '#070b1c' : '#0d0806']} />
      {worldVisible
        ? <fog attach="fog" args={['#0d1630', 46, 165]} />
        : <fog attach="fog" args={['#0d0806', 14, 95]} />}
      <ambientLight intensity={worldVisible ? 0.72 : 0.28} color={worldVisible ? '#8ca6db' : '#ffd9b0'} />
      <hemisphereLight args={worldVisible ? ['#7fa5e8', '#2a4636', 1.18] : ['#ffdcb0', '#2a1810', 0.4]} />
      <directionalLight
        position={worldVisible ? [-20, 34, -18] : [4, 10, 8]}
        color={worldVisible ? '#c8dbff' : '#fff0c9'}
        intensity={worldVisible ? (mobile ? 1.35 : 1.65) : (mobile ? 1.2 : 1.8)}
        castShadow={!mobile}
        shadow-mapSize={[mobile ? 512 : 2048, mobile ? 512 : 2048]}
        shadow-bias={-0.00015}
        shadow-normalBias={0.018}
        shadow-radius={3}
        shadow-camera-far={worldVisible ? 130 : 50}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
      />
      <CameraRig onProgress={onProgress} />
      {!environmentHidden && (
        <group ref={environmentRef} visible={!gameSceneActive && !wheelSceneActive}>
          <Entrance
            mobile={mobile}
            doorUnlocked={doorUnlocked}
            doorUnlocking={doorUnlocking}
          />
          <Corridor mobile={mobile} transitioning={transitioning} />
          <Suspense fallback={null}>
            <MemoryGallery
              mobile={mobile}
              selectedFrameId={selectedFrameId}
              onFrameSelect={onFrameSelect}
            />
          </Suspense>
          <Petals mobile={mobile} />
          <Sparkles count={mobile ? 60 : 160} scale={[4.5, 3.6, 62]} position={[0, 2, -30]} size={mobile ? 2.5 : 3} speed={0.25} opacity={0.7} color="#ffd9a0" />
          <Sparkles count={mobile ? 25 : 60} scale={[9, 5, 12]} position={[0, 2.5, 8]} size={3} speed={0.2} opacity={0.6} color="#ffd9a0" />
          <DoorKeyUnlockSequence active={doorUnlocking} onComplete={onDoorUnlockComplete} />
        </group>
      )}
      {gameSceneActive && (
        <MysteryGameScene
          mobile={mobile}
          boxes={gameBoxes}
          pickedIndex={pickedBoxIndex}
          canPick={canPickBox}
          onPickBox={onPickGameBox}
        />
      )}
      {wheelSceneActive && (
        <SpinWheelScene
          mobile={mobile}
          spinRequest={spinRequest}
          onSpinComplete={onSpinComplete}
        />
      )}
      {worldVisible && (
        <group visible={!cakeSceneVisible}>
          <Suspense fallback={null}>
            <BirthdayWorld
              mobile={mobile}
              welcomeStarted={welcomeStarted}
              onReady={handleWorldReady}
              onGiftSelect={onGiftSelect}
              onBalloonKiss={onBalloonKiss}
              onCakeClick={onCakeClick}
            />
          </Suspense>
        </group>
      )}
      {cakeSceneVisible && (
        <CakeCuttingScene
          mobile={mobile}
          cakeStage={cakeStage}
          blowLevelRef={blowLevelRef}
          pointerRef={pointerRef}
          matchProgressRef={matchProgressRef}
          cutDragProgressRef={cutDragProgressRef}
          onMatchLit={onMatchLit}
          onLightingComplete={onLightingComplete}
          onPerformCut={onPerformCut}
          onSliceShowcaseStart={onSliceShowcaseStart}
          onCutComplete={onCakeCutComplete}
        />
      )}
      <CloudTransition active={transitioning || cakeStage === 'entering'} progressRef={cloudProgress} fadeRef={cloudFade} mobile={mobile} />
      {!hideBloom && (
        <EffectComposer multisampling={2}>
          <Bloom intensity={0.55} luminanceThreshold={0.9} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette offset={0.3} darkness={0.72} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
