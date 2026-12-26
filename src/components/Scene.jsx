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
import Fallback from './Fallback'
import { scrollState } from '../lib/scrollState'
import { clampInitialDpr, getGraphicsProfile } from '../lib/graphicsProfile'
import { bindWebGLContextHandlers, usePageVisible } from '../lib/usePageVisible'

const BirthdayWorld = lazy(() => import('./birthday-world/BirthdayWorld'))
const MysteryGameScene = lazy(() => import('./mystery-game/MysteryGameScene'))
const DoorKeyUnlockSequence = lazy(() =>
  import('./mystery-game/MysteryGameScene').then((m) => ({ default: m.DoorKeyUnlockSequence })),
)
const SpinWheelScene = lazy(() => import('./spin-wheel/SpinWheelScene'))
const CakeCuttingScene = lazy(() => import('./cake-cutting/CakeCuttingScene'))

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
  onLetterClick,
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
  const profile = getGraphicsProfile(mobile)
  const pageVisible = usePageVisible()
  const [contextLost, setContextLost] = useState(false)
  const contextCleanupRef = useRef(null)
  const [dpr, setDpr] = useState(() => clampInitialDpr(profile))
  const [perfTier, setPerfTier] = useState('high') // 'high' | 'balanced' | 'low'
  const lastPerfChangeRef = useRef(0)
  const [environmentHidden, setEnvironmentHidden] = useState(false)
  const [worldVisible, setWorldVisible] = useState(false)
  const [worldReady, setWorldReady] = useState(false)
  const [cakeSceneVisible, setCakeSceneVisible] = useState(false)
  const environmentRef = useRef()
  const cloudProgress = useRef({ value: 0 })
  const cloudFade = useRef({ value: 0 })
  const portalOpenProgress = useRef({ value: 0 })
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

    // Reset transition state cleanly so the portal door begins closed every time
    portalOpenProgress.current.value = 0
    cloudProgress.current.value = 0
    cloudFade.current.value = 0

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

    // 1. Brief calm beat so the closed Celebration Door settles cleanly after the Spin Wheel closes
    // 2. Gracefully swing the Celebration Door open with a slow, natural ease (no sudden pop!)
    timeline.to(portalOpenProgress.current, {
      value: 1,
      duration: 2.35,
      ease: 'power2.inOut',
    }, 0.45)

    // 3. Roll dreamy clouds in through the open doorway once it has swung open wide
    timeline.to(cloudProgress.current, {
      value: 1,
      duration: 2.2,
      ease: 'power2.inOut',
    }, 1.95)

    // 4. Switch corridor materials transparent only right before fading out to avoid depth-sorting snap
    if (materialStates.length) {
      timeline.call(() => {
        materialStates.forEach(({ material }) => {
          material.transparent = true
          material.depthWrite = false
          material.needsUpdate = true
        })
      }, null, 2.2)
      timeline.to([...materials], {
        opacity: 0,
        duration: 1.9,
        ease: 'sine.inOut',
        stagger: 0.002,
      }, 2.25)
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
    portalOpenProgress.current.value = 0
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

  // Sync DPR when switching viewport class (e.g. desktop resize / orientation)
  useEffect(() => {
    setDpr(clampInitialDpr(getGraphicsProfile(mobile)))
    setPerfTier('high')
  }, [mobile])

  // Hysteresis-guarded adaptive performance scaling (never drops below crisp profile.minDpr!)
  const handlePerfDecline = useCallback(() => {
    const now = performance.now()
    if (now - lastPerfChangeRef.current < 3500) return
    lastPerfChangeRef.current = now
    setDpr((cur) => {
      const next = Math.max(profile.minDpr, +(cur - profile.dprStep).toFixed(2))
      if (next === cur) setPerfTier('low')
      else setPerfTier('balanced')
      return next
    })
  }, [profile.dprStep, profile.minDpr])

  const handlePerfIncline = useCallback(() => {
    const now = performance.now()
    if (now - lastPerfChangeRef.current < 4000) return
    lastPerfChangeRef.current = now
    const ceiling = Math.min(profile.maxDpr, typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : profile.maxDpr)
    setDpr((cur) => {
      const next = Math.min(ceiling, +(cur + profile.dprStep).toFixed(2))
      if (next >= ceiling) setPerfTier('high')
      return next
    })
  }, [profile.dprStep, profile.maxDpr])

  const handleCanvasCreated = useCallback(({ gl }) => {
    contextCleanupRef.current?.()
    contextCleanupRef.current = bindWebGLContextHandlers(
      gl.domElement,
      () => setContextLost(true),
      () => setContextLost(false),
    )
  }, [])

  useEffect(() => () => {
    contextCleanupRef.current?.()
    contextCleanupRef.current = null
  }, [])

  // Keep Bloom/Vignette stable on Desktop Ultra so color & brightness never jump suddenly
  const hideBloom = !profile.bloom || gameSceneActive || wheelSceneActive || cakeSceneVisible

  return (
    <>
    <Canvas
      fallback={<Fallback />}
      frameloop={pageVisible ? 'always' : 'never'}
      shadows={profile.shadows}
      dpr={dpr}
      camera={{ position: [0, 1.75, 14], fov: 55, near: 0.15, far: 360 }}
      gl={{ powerPreference: profile.powerPreference, antialias: profile.antialias }}
      onCreated={handleCanvasCreated}
      style={{ position: 'absolute', inset: 0 }}
    >
      <PerformanceMonitor
        flipflops={5}
        bounds={() => (mobile ? [22, 42] : [40, 58])}
        onDecline={handlePerfDecline}
        onIncline={handlePerfIncline}
        onFallback={() => {
          setDpr(profile.minDpr)
          setPerfTier('low')
        }}
      />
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
        castShadow={profile.shadows}
        shadow-mapSize={[profile.shadowMapSize, profile.shadowMapSize]}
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
          <Corridor
            mobile={mobile}
            transitioning={transitioning}
            portalOpenProgressRef={portalOpenProgress}
          />
          <Suspense fallback={null}>
            <MemoryGallery
              mobile={mobile}
              selectedFrameId={selectedFrameId}
              onFrameSelect={onFrameSelect}
            />
          </Suspense>
          <Petals mobile={mobile} />
          <Sparkles count={profile.corridorSparkles} scale={[4.5, 3.6, 62]} position={[0, 2, -30]} size={mobile ? 2.5 : 3} speed={0.25} opacity={0.7} color="#ffd9a0" />
          <Sparkles count={profile.entranceSparkles} scale={[9, 5, 12]} position={[0, 2.5, 8]} size={3} speed={0.2} opacity={0.6} color="#ffd9a0" />
          {doorUnlocking && (
            <Suspense fallback={null}>
              <DoorKeyUnlockSequence active={doorUnlocking} onComplete={onDoorUnlockComplete} />
            </Suspense>
          )}
        </group>
      )}
      {gameSceneActive && (
        <Suspense fallback={null}>
          <MysteryGameScene
            mobile={mobile}
            boxes={gameBoxes}
            pickedIndex={pickedBoxIndex}
            canPick={canPickBox}
            onPickBox={onPickGameBox}
          />
        </Suspense>
      )}
      {wheelSceneActive && (
        <Suspense fallback={null}>
          <SpinWheelScene
            mobile={mobile}
            spinRequest={spinRequest}
            onSpinComplete={onSpinComplete}
          />
        </Suspense>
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
              onLetterClick={onLetterClick}
            />
          </Suspense>
        </group>
      )}
      {cakeSceneVisible && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
      <CloudTransition active={transitioning || cakeStage === 'entering'} progressRef={cloudProgress} fadeRef={cloudFade} mobile={mobile} />
      {!hideBloom && (
        <EffectComposer multisampling={2}>
          <Bloom intensity={0.55} luminanceThreshold={0.9} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette offset={0.3} darkness={0.72} />
        </EffectComposer>
      )}
    </Canvas>
    {contextLost && (
      <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-4 bg-[#0d0806]/95 px-6 text-center text-[#ffeef5]">
        <p className="text-xl font-semibold">Restoring 3D View...</p>
        <p className="max-w-xs text-sm text-[#f5cad8]/80">
          Your device paused graphics memory briefly. Tap below if it does not resume automatically.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="pink-gloss-btn px-6 py-2.5 text-sm"
        >
          <span className="relative z-10">Reload Scene</span>
        </button>
      </div>
    )}
    </>
  )
}
