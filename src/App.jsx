import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import CountdownOverlay, { BIRTHDAY_TARGET_MS } from './components/CountdownOverlay'
import Overlay from './components/Overlay'
import MusicToggle from './components/MusicToggle'
import Fallback from './components/Fallback'
import ErrorBoundary from './components/ErrorBoundary'
import CameraControls from './components/CameraControls'
import MemoryCard from './components/memory-gallery/MemoryCard'
import GiftScrollModal from './components/birthday-world/GiftScrollModal'
import LoveLetterModal from './components/birthday-world/LoveLetterModal'
import BalloonKissOverlay from './components/birthday-world/BalloonKissOverlay'
import FlowMoveButton from './components/FlowMoveButton'

const Scene = lazy(() => import('./components/Scene'))
const IntroScratchOverlay = lazy(() => import('./components/IntroScratchOverlay'))
const PasswordLockOverlay = lazy(() => import('./components/PasswordLockOverlay'))
const VerificationOverlay = lazy(() => import('./components/VerificationOverlay'))
const PuzzleStageOverlay = lazy(() => import('./components/PuzzleStageOverlay'))
const MysteryGameOverlay = lazy(() => import('./components/mystery-game/MysteryGameOverlay'))
const SpinWheelOverlay = lazy(() => import('./components/spin-wheel/SpinWheelOverlay'))
const CakeCuttingOverlay = lazy(() => import('./components/cake-cutting/CakeCuttingOverlay'))

function SceneLoadingFallback() {
  return (
    <div
      className="fixed inset-0 z-10 flex flex-col items-center justify-center gap-4 text-center"
      style={{
        background: 'radial-gradient(ellipse at 50% 42%, #2c101f 0%, #14070e 65%, #0d0806 100%)',
      }}
    >
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f2c87a]/25 border-t-[#ffd88a]" />
      <p
        className="text-xs tracking-[0.26em] text-[#f5cad8]/85 uppercase"
        style={{ fontFamily: '"Courier Prime", monospace' }}
      >
        Preparing your surprise...
      </p>
    </div>
  )
}
import {
  buildDynamicReward,
  pickNextRewardIndex,
  ROMANTIC_DARES,
  SPIN_WHEEL_REWARDS,
} from './components/spin-wheel/spinWheelData'
import { MEMORY_GALLERY } from './components/memory-gallery/memoryGalleryData'
import { scrollState } from './lib/scrollState'
import { hasWebGL, isMobile } from './lib/utils'
import {
  setMusic,
  chime,
  playPartyHorn,
  unlockAudio,
  playGameIntro,
  playButtonSoft,
  playBoxOpen,
  playKeyReveal,
  playDoorUnlock,
  playWheelWin,
  playWheelCelebration,
  playCandleBlow,
  playCakeFinale,
} from './lib/audio'

const DOOR_SESSION_KEY = 'birthday20_door_unlocked_v2'
const FLOW_MODE_KEY = 'birthday20_flow_mode_v1'

const isLipLockDare = (msg) => /lip lock/i.test(msg)

function buildFiveBoxesRound(allowSpecial) {
  // Separate the 2 Lip Lock dares so they follow the exact same unlock & probability rule as the Door Key
  const regularPool = ROMANTIC_DARES.filter((d) => !isLipLockDare(d))
  const lipLockPool = ROMANTIC_DARES.filter(isLipLockDare)
  for (let i = regularPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = regularPool[i]
    regularPool[i] = regularPool[j]
    regularPool[j] = tmp
  }

  if (!allowSpecial) {
    // Before unlock threshold (rounds 1..10-15): NO Door Key and NO Lip Locks
    return Array.from({ length: 5 }, (_, i) => ({ isKey: false, message: regularPool[i] }))
  }

  // After unlock threshold: 1 box = Door Key (1/5), 1 box = Lip Lock (1/5), 3 boxes = regular dares
  const keyIndex = Math.floor(Math.random() * 5)
  let lipLockIndex = Math.floor(Math.random() * 4)
  if (lipLockIndex >= keyIndex) lipLockIndex += 1
  const chosenLipLock = lipLockPool[Math.floor(Math.random() * lipLockPool.length)]

  let darePtr = 0
  return Array.from({ length: 5 }, (_, i) => {
    if (i === keyIndex) return { isKey: true, message: 'Key to the Door' }
    if (i === lipLockIndex) return { isKey: false, message: chosenLipLock }
    return { isKey: false, message: regularPool[darePtr++] }
  })
}

function randomKeyUnlockRound() {
  return 10 + Math.floor(Math.random() * 6) // 10..15 inclusive
}
import { CELEBRATION_TRIGGER } from './components/birthday-world/worldConfig'

export default function App() {
  const [webgl] = useState(hasWebGL)
  const [mobile, setMobile] = useState(isMobile())
  // 'intro-scratch' (3-2-1 + scratch + zoom) -> 'countdown' -> 'lock' -> 'verify' -> 'puzzle' -> 'entered'
  const [gateStage, setGateStage] = useState(() => (Date.now() >= BIRTHDAY_TARGET_MS ? 'lock' : 'intro-scratch'))
  // Global Move Mode toggle (controlled from the 8-digit lock screen; off by default)
  const [flowMode, setFlowMode] = useState(() => {
    try {
      return sessionStorage.getItem(FLOW_MODE_KEY) === 'true'
    } catch { return false }
  })
  const [phase, setPhase] = useState('intro')
  const [music, setMusicOn] = useState(false)
  const [selectedFrameId, setSelectedFrameId] = useState(null)
  const [selectedGift, setSelectedGift] = useState(null)
  const [letterOpen, setLetterOpen] = useState(false)
  const [kissEvent, setKissEvent] = useState(null)
  const [isEnding, setIsEnding] = useState(false)
  const [worldActive, setWorldActive] = useState(false)
  const [welcomeStarted, setWelcomeStarted] = useState(false)

  // 5 Gift Boxes (1 Chance per round) entrance game state
  const [gamePhase, setGamePhase] = useState('idle') // 'idle'|'intro'|'pick'|'result'|'door-unlock'|'unlocked'
  const [roundNumber, setRoundNumber] = useState(1)
  const [keyUnlockRound, setKeyUnlockRound] = useState(randomKeyUnlockRound)
  const [gameBoxes, setGameBoxes] = useState(() => buildFiveBoxesRound(false))
  const [pickedBoxIndex, setPickedBoxIndex] = useState(null)
  const [doorUnlocked, setDoorUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(DOOR_SESSION_KEY) === 'true'
    } catch { return false }
  })
  const lastPhase = useRef('intro')
  const selectedFrame = MEMORY_GALLERY.find((frame) => frame.id === selectedFrameId) ?? null

  useEffect(() => {
    try {
      sessionStorage.setItem(DOOR_SESSION_KEY, doorUnlocked ? 'true' : 'false')
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }, [doorUnlocked])

  useEffect(() => {
    try {
      sessionStorage.setItem(FLOW_MODE_KEY, flowMode ? 'true' : 'false')
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }, [flowMode])

  const toggleFlowMode = useCallback(() => {
    setFlowMode((prev) => !prev)
  }, [])

  const gameSceneActive = gamePhase === 'intro' || gamePhase === 'pick' || gamePhase === 'result'
  const isGameModalOpen = gamePhase !== 'idle'
  const pickedResult = pickedBoxIndex !== null ? gameBoxes[pickedBoxIndex] ?? null : null

  // 3D Magical Birthday Spin Wheel state (runs at the Floral Portal Door before BirthdayWorld!)
  const [wheelPhase, setWheelPhase] = useState('idle') // 'idle'|'intro'|'ready'|'spinning'|'popup'|'celebration'
  const [spinsUsed, setSpinsUsed] = useState(0)
  const [collectedCount, setCollectedCount] = useState(0)
  const [recentRewards, setRecentRewards] = useState([])
  const [wheelHasKey, setWheelHasKey] = useState(false)
  const [spinRequest, setSpinRequest] = useState(null)
  const [currentWin, setCurrentWin] = useState(null)
  const spinIdRef = useRef(0)
  const wheelSceneActive = wheelPhase !== 'idle'

  // Cake Cutting Scene state (starts when clicking the cake in Celebration Area)
  const [cakeStage, setCakeStage] = useState('idle') // 'idle'|'entering'|'off'|'lighting'|'lit'|'listening'|'blown'|'ready-cut'|'cutting'|'slice-showcase'|'message'
  const [matchLit, setMatchLit] = useState(false)
  const [showCorridorButton, setShowCorridorButton] = useState(false)
  const [corridorReturnNonce, setCorridorReturnNonce] = useState(0)
  const blowLevelRef = useRef(0)
  const matchProgressRef = useRef(0)
  const cutDragProgressRef = useRef(0)
  const pointerRef = useRef({ x: 0, y: 0, down: false, hasMoved: false })

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px), (pointer: coarse)')
    const update = () => setMobile(media.matches)
    media.addEventListener?.('change', update)
    window.addEventListener('orientationchange', update)
    return () => {
      media.removeEventListener?.('change', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  useEffect(() => () => {
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = false
    scrollState.isGameActive = false
    scrollState.isEnding = false
    scrollState.worldMode = false
    scrollState.welcomeTriggered = false
  }, [])

  useEffect(() => () => setMusic(false), [])

  useEffect(() => {
    let unlocked = false
    const unlock = () => {
      if (unlocked) return
      unlocked = true
      unlockAudio().catch((error) => console.error('Unable to unlock birthday audio:', error))
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const handleProgress = useCallback((progress, nextPhase) => {
    if (scrollState.worldMode) {
      if (progress >= CELEBRATION_TRIGGER && !scrollState.welcomeTriggered) {
        scrollState.welcomeTriggered = true
        setWelcomeStarted(true)
        playPartyHorn()
      }
      return
    }
    if (nextPhase === lastPhase.current) return
    lastPhase.current = nextPhase
    setPhase(nextPhase)
    if (nextPhase === 'reveal') chime()
  }, [])

  const openMemory = useCallback((frame) => {
    if (scrollState.isEnding) return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = true
    setSelectedFrameId(frame.id)
  }, [])

  const startWorldOfYou = useCallback(() => {
    if (isEnding || scrollState.isEnding || phase !== 'reveal' || selectedFrameId || !doorUnlocked) return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isGameActive = true
    scrollState.isMemoryOpen = true
    unlockAudio().catch(() => {})
    playButtonSoft()
    playGameIntro()
    setWheelPhase('intro')
  }, [doorUnlocked, isEnding, phase, selectedFrameId])

  const startSpinGame = useCallback(() => {
    setWheelPhase('ready')
  }, [])

  const triggerWheelSpin = useCallback(() => {
    if (wheelPhase !== 'ready') return
    const nextSpinNumber = spinsUsed + 1
    const targetIndex = pickNextRewardIndex(nextSpinNumber)
    spinIdRef.current += 1
    setWheelPhase('spinning')
    setSpinsUsed(nextSpinNumber)
    setSpinRequest({ id: spinIdRef.current, targetIndex })
  }, [spinsUsed, wheelPhase])

  const handleWheelSpinComplete = useCallback((landedIndex) => {
    const baseReward = SPIN_WHEEL_REWARDS[landedIndex]
    const dynamicWin = buildDynamicReward(baseReward)
    setCurrentWin(dynamicWin)
    if (baseReward?.isKey) {
      setWheelHasKey(true)
      playWheelCelebration()
    } else {
      playWheelWin()
    }
    setWheelPhase('popup')
  }, [])

  const handleCollectWheelReward = useCallback(() => {
    if (!currentWin) return
    if (currentWin.isKey) {
      setCurrentWin(null)
      setWheelPhase('celebration')
      return
    }
    if (!currentWin.isExtraSpin) {
      setCollectedCount((n) => n + 1)
      // Cap stored history to the 3 most recent slots so memory stays flat over high spins
      setRecentRewards((prev) => [
        ...prev.slice(-2),
        { id: currentWin.id, icon: currentWin.icon, shortLabel: currentWin.shortLabel },
      ])
    }
    setCurrentWin(null)
    setWheelPhase('ready')
  }, [currentWin])

  const handleContinueFromWheel = useCallback(() => {
    setWheelPhase('idle')
    scrollState.isGameActive = false
    scrollState.isMemoryOpen = false
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.lookYaw = 0
    scrollState.lookPitch = 0
    scrollState.isEnding = true
    setIsEnding(true)
  }, [])

  const openMysteryGame = useCallback(() => {
    if (isEnding || selectedFrameId) return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isGameActive = true
    scrollState.isMemoryOpen = true
    unlockAudio().catch(() => {})
    playButtonSoft()
    playGameIntro()
    setGamePhase('intro')
  }, [isEnding, selectedFrameId])

  const startPlayGame = useCallback(() => {
    const threshold = randomKeyUnlockRound()
    setKeyUnlockRound(threshold)
    setGameBoxes(buildFiveBoxesRound(false))
    setPickedBoxIndex(null)
    setRoundNumber(1)
    setGamePhase('pick')
  }, [])

  const handlePickGameBox = useCallback((boxIndex) => {
    if (gamePhase !== 'pick' || pickedBoxIndex !== null) return
    const chosen = gameBoxes[boxIndex]
    if (!chosen) return
    setPickedBoxIndex(boxIndex)
    if (chosen.isKey) {
      playKeyReveal()
    } else {
      playBoxOpen()
    }
    setGamePhase('result')
  }, [gameBoxes, gamePhase, pickedBoxIndex])

  const handleRetryRound = useCallback(() => {
    const nextRound = roundNumber + 1
    // Require at least `keyUnlockRound` (10-15) full rounds with NO key before placing the key
    setGameBoxes(buildFiveBoxesRound(nextRound > keyUnlockRound))
    setPickedBoxIndex(null)
    setRoundNumber(nextRound)
    setGamePhase('pick')
  }, [keyUnlockRound, roundNumber])

  const handleStartDoorUnlock = useCallback(() => {
    scrollState.isGameActive = false
    scrollState.isMemoryOpen = true
    scrollState.lookYaw = 0
    scrollState.lookPitch = 0
    playDoorUnlock()
    setGamePhase('door-unlock')
  }, [])

  const handleDoorUnlockComplete = useCallback(() => {
    setDoorUnlocked(true)
    setGamePhase('unlocked')
  }, [])

  const handleIntroScratchComplete = useCallback(() => {
    unlockAudio().catch(() => {})
    setGateStage('countdown')
  }, [])

  const handleCountdownComplete = useCallback(() => {
    unlockAudio().catch(() => {})
    playButtonSoft()
    setGateStage('lock')
  }, [])

  const handlePasswordUnlock = useCallback(() => {
    unlockAudio().catch(() => {})
    setGateStage('verify')
  }, [])

  const handleVerifiedEnter = useCallback(() => {
    unlockAudio().catch(() => {})
    setGateStage('puzzle')
  }, [])

  const handlePuzzleComplete = useCallback(() => {
    unlockAudio().catch(() => {})
    setGateStage('entered')
  }, [])

  const handleEnterMemoriesFromGame = useCallback(() => {
    scrollState.isGameActive = false
    scrollState.isMemoryOpen = false
    setGamePhase('idle')
  }, [])

  const handleReplayGame = useCallback(() => {
    setKeyUnlockRound(randomKeyUnlockRound())
    setGameBoxes(buildFiveBoxesRound(false))
    setPickedBoxIndex(null)
    setRoundNumber(1)
    scrollState.isGameActive = true
    scrollState.isMemoryOpen = true
    playGameIntro()
    setGamePhase('intro')
  }, [])

  const closeMemory = useCallback(() => {
    scrollState.isMemoryOpen = false
    setSelectedFrameId(null)
  }, [])

  const openGift = useCallback((gift) => {
    if (scrollState.isEnding) return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = true
    setSelectedGift(gift)
  }, [])

  const closeGift = useCallback(() => {
    scrollState.isMemoryOpen = false
    setSelectedGift(null)
  }, [])

  const openLoveLetter = useCallback(() => {
    if (scrollState.isEnding || cakeStage !== 'idle') return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = true
    unlockAudio().catch(() => {})
    playButtonSoft()
    setLetterOpen(true)
  }, [cakeStage])

  const closeLoveLetter = useCallback(() => {
    scrollState.isMemoryOpen = false
    setLetterOpen(false)
  }, [])

  const triggerBalloonKiss = useCallback((event) => {
    setKissEvent(event)
  }, [])

  const clearBalloonKiss = useCallback((id) => {
    setKissEvent((current) => (current?.id === id ? null : current))
  }, [])

  const finishWorldReveal = useCallback(() => {
    setWorldActive(true)
    setIsEnding(false)
  }, [])

  // Cake Cutting flow handlers
  const handleCakeClick = useCallback(() => {
    if (cakeStage !== 'idle' || !worldActive || selectedGift) return
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isGameActive = true
    scrollState.isMemoryOpen = true
    unlockAudio().catch(() => {})
    playButtonSoft()
    setCakeStage('entering')
  }, [cakeStage, selectedGift, worldActive])

  const handleCakeEnterComplete = useCallback(() => {
    setCakeStage('off')
  }, [])

  const handleLightCandle = useCallback(() => {
    unlockAudio().catch(() => {})
    setMatchLit(false)
    matchProgressRef.current = 0
    pointerRef.current.hasMoved = false
    pointerRef.current.down = false
    setCakeStage('lighting')
  }, [])

  const handleMatchLit = useCallback(() => {
    setMatchLit(true)
  }, [])

  const handleLightingComplete = useCallback(() => {
    setMatchLit(false)
    setCakeStage('lit')
  }, [])

  const handleStartBlowing = useCallback(() => {
    unlockAudio().catch(() => {})
    setCakeStage('listening')
  }, [])

  const handleCandleBlown = useCallback(() => {
    playCandleBlow()
    blowLevelRef.current = 0
    setCakeStage('blown')
  }, [])

  const handleGiveKnife = useCallback(() => {
    cutDragProgressRef.current = 0
    pointerRef.current.hasMoved = false
    pointerRef.current.down = false
    setCakeStage('ready-cut')
  }, [])

  const handlePerformCut = useCallback(() => {
    cutDragProgressRef.current = 0
    setCakeStage('cutting')
  }, [])

  const handleSliceShowcaseStart = useCallback(() => {
    setCakeStage('slice-showcase')
  }, [])

  const handleCakeCutComplete = useCallback(() => {
    playCakeFinale()
    setCakeStage('message')
  }, [])

  const handleBackToCelebration = useCallback(() => {
    blowLevelRef.current = 0
    matchProgressRef.current = 0
    cutDragProgressRef.current = 0
    pointerRef.current.hasMoved = false
    pointerRef.current.down = false
    setMatchLit(false)
    setCakeStage('idle')
    setShowCorridorButton(true)
    scrollState.isGameActive = false
    scrollState.isMemoryOpen = false
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.lookYaw = 0
    scrollState.lookPitch = 0
  }, [])

  const handleBackToCorridor = useCallback(() => {
    playButtonSoft()
    setCakeStage('idle')
    setShowCorridorButton(false)
    setWorldActive(false)
    setWelcomeStarted(false)
    setIsEnding(false)
    setSelectedGift(null)
    setLetterOpen(false)
    setKissEvent(null)
    setPhase('travel')
    lastPhase.current = 'travel'
    setCorridorReturnNonce((n) => n + 1)
  }, [])

  const toggleMusic = async () => {
    const next = !music
    setMusicOn(next)
    await setMusic(next)
  }

  // Ordered step-by-step Flow Move action (visible ONLY when Move Mode is enabled on the 8-digit lock)
  let flowAction = null
  if (flowMode) {
    if (gateStage === 'lock') {
      flowAction = { label: 'Move Next → Verification', onClick: handlePasswordUnlock }
    } else if (gateStage === 'puzzle') {
      flowAction = { label: 'Move Next → Entrance', onClick: handlePuzzleComplete }
    } else if (gateStage === 'entered' && !isEnding) {
      if (isGameModalOpen) {
        flowAction = {
          label: 'Move Next → Unlock Door',
          onClick: () => {
            scrollState.isGameActive = false
            scrollState.isMemoryOpen = false
            scrollState.movementDirection = 0
            scrollState.movementVelocity = 0
            scrollState.lookYaw = 0
            scrollState.lookPitch = 0
            setDoorUnlocked(true)
            setGamePhase('idle')
          },
        }
      } else if (wheelSceneActive) {
        flowAction = { label: 'Move Next → Celebration Area', onClick: handleContinueFromWheel }
      } else if (cakeStage !== 'idle') {
        const cakeNextMap = {
          off: { label: 'Move Next → Matchstick', action: handleLightCandle },
          lighting: { label: 'Move Next → Lit Candle', action: handleLightingComplete },
          lit: { label: 'Move Next → Blow Candle', action: handleStartBlowing },
          listening: { label: 'Move Next → Blown Out', action: handleCandleBlown },
          blown: { label: 'Move Next → Take Knife', action: handleGiveKnife },
          'ready-cut': { label: 'Move Next → Cut Cake', action: handlePerformCut },
          cutting: { label: 'Move Next → Cake Slice', action: handleSliceShowcaseStart },
          'slice-showcase': { label: 'Move Next → Wishes', action: handleCakeCutComplete },
          message: { label: 'Move Next → Celebration', action: handleBackToCelebration },
        }
        const step = cakeNextMap[cakeStage]
        if (step) flowAction = { label: step.label, onClick: step.action }
      } else if (!worldActive) {
        if (!doorUnlocked) {
          flowAction = {
            label: 'Move Next → Unlock Door',
            onClick: () => {
              scrollState.isGameActive = false
              scrollState.isMemoryOpen = false
              setDoorUnlocked(true)
              setGamePhase('idle')
            },
          }
        } else if (phase !== 'reveal') {
          flowAction = {
            label: 'Move Next → Celebration Door',
            onClick: () => {
              scrollState.movementDirection = 0
              scrollState.movementVelocity = 0
              scrollState.progress = 1
              scrollState.cameraPathProgress = 1
              lastPhase.current = 'reveal'
              setPhase('reveal')
            },
          }
        } else {
          flowAction = { label: 'Move Next → Spin Wheel', onClick: startWorldOfYou }
        }
      } else if (!selectedGift && !letterOpen) {
        flowAction = { label: 'Move Next → Cake Cutting', onClick: handleCakeClick }
      }
    }
  }

  if (!webgl) return <Fallback />

  return (
    <main>
      <section className="relative h-[100svh] min-h-[320px] w-full overflow-hidden bg-cocoa">
        <AnimatePresence mode="wait">
          {gateStage === 'intro-scratch' && (
            <Suspense key="gate-intro-scratch" fallback={<div className="fixed inset-0 z-50 bg-black" />}>
              <IntroScratchOverlay onComplete={handleIntroScratchComplete} />
            </Suspense>
          )}
          {gateStage === 'countdown' && (
            <CountdownOverlay
              key="gate-countdown"
              targetMs={BIRTHDAY_TARGET_MS}
              onComplete={handleCountdownComplete}
            />
          )}
          {gateStage === 'lock' && (
            <Suspense key="gate-lock" fallback={<div className="fixed inset-0 z-50 bg-black" />}>
              <PasswordLockOverlay
                onUnlock={handlePasswordUnlock}
                flowMode={flowMode}
                onToggleFlowMode={toggleFlowMode}
              />
            </Suspense>
          )}
          {gateStage === 'verify' && (
            <Suspense key="gate-verify" fallback={<div className="fixed inset-0 z-50 bg-black" />}>
              <VerificationOverlay onVerified={handleVerifiedEnter} />
            </Suspense>
          )}
          {gateStage === 'puzzle' && (
            <Suspense key="gate-puzzle" fallback={<div className="fixed inset-0 z-50 bg-black" />}>
              <PuzzleStageOverlay onComplete={handlePuzzleComplete} />
            </Suspense>
          )}
        </AnimatePresence>
        {gateStage === 'entered' && (
        <>
        <ErrorBoundary>
          <Suspense fallback={<SceneLoadingFallback />}>
            <Scene
              mobile={mobile}
              transitioning={isEnding}
              selectedFrameId={selectedFrameId}
              onFrameSelect={openMemory}
              onProgress={handleProgress}
              welcomeStarted={welcomeStarted}
              onWorldRevealComplete={finishWorldReveal}
              onGiftSelect={openGift}
              onBalloonKiss={triggerBalloonKiss}
              onLetterClick={openLoveLetter}
              gameSceneActive={gameSceneActive}
              gameBoxes={gameBoxes}
              pickedBoxIndex={pickedBoxIndex}
              canPickBox={gamePhase === 'pick'}
              onPickGameBox={handlePickGameBox}
              doorUnlocking={gamePhase === 'door-unlock'}
              doorUnlocked={doorUnlocked}
              onDoorUnlockComplete={handleDoorUnlockComplete}
              wheelSceneActive={wheelSceneActive}
              spinRequest={spinRequest}
              onSpinComplete={handleWheelSpinComplete}
              cakeStage={cakeStage}
              blowLevelRef={blowLevelRef}
              pointerRef={pointerRef}
              matchProgressRef={matchProgressRef}
              cutDragProgressRef={cutDragProgressRef}
              onCakeClick={handleCakeClick}
              onCakeEnterComplete={handleCakeEnterComplete}
              onMatchLit={handleMatchLit}
              onLightingComplete={handleLightingComplete}
              onPerformCut={handlePerformCut}
              onSliceShowcaseStart={handleSliceShowcaseStart}
              onCakeCutComplete={handleCakeCutComplete}
              corridorReturnNonce={corridorReturnNonce}
            />
          </Suspense>
        </ErrorBoundary>
        {!isEnding && !worldActive && !isGameModalOpen && !wheelSceneActive && (
          <>
            <Overlay
              phase={phase}
              showWorldButton={phase === 'reveal' && !selectedFrame}
              doorUnlocked={doorUnlocked}
              flowMode={flowMode}
              onUnlockDoor={openMysteryGame}
              onWorldOfYou={startWorldOfYou}
            />
            <MemoryCard frame={selectedFrame} onClose={closeMemory} />
          </>
        )}
        {!isEnding && !worldActive && isGameModalOpen && (
          <Suspense fallback={null}>
            <MysteryGameOverlay
              gamePhase={gamePhase}
              roundNumber={roundNumber}
              pickedResult={pickedResult}
              onStartPlay={startPlayGame}
              onPickBox={handlePickGameBox}
              onRetryRound={handleRetryRound}
              onStartDoorUnlock={handleStartDoorUnlock}
              onEnterMemories={handleEnterMemoriesFromGame}
              onReplay={handleReplayGame}
              flowMode={flowMode}
            />
          </Suspense>
        )}
        {!isEnding && !worldActive && wheelSceneActive && (
          <Suspense fallback={null}>
            <SpinWheelOverlay
              wheelPhase={wheelPhase}
              spinsUsed={spinsUsed}
              collectedCount={collectedCount}
              currentWin={currentWin}
              onStartSpinGame={startSpinGame}
              onSpin={triggerWheelSpin}
              onCollectReward={handleCollectWheelReward}
              onContinueJourney={handleContinueFromWheel}
              flowMode={flowMode}
            />
          </Suspense>
        )}
        {!isEnding && (
          <>
            {cakeStage !== 'idle' && (
              <Suspense fallback={null}>
                <CakeCuttingOverlay
                  cakeStage={cakeStage}
                  matchLit={matchLit}
                  blowLevelRef={blowLevelRef}
                  pointerRef={pointerRef}
                  matchProgressRef={matchProgressRef}
                  cutDragProgressRef={cutDragProgressRef}
                  onLightCandle={handleLightCandle}
                  onStartBlowing={handleStartBlowing}
                  onCandleBlown={handleCandleBlown}
                  onGiveKnife={handleGiveKnife}
                  onBackToCelebration={handleBackToCelebration}
                  flowMode={flowMode}
                />
              </Suspense>
            )}
            <GiftScrollModal gift={selectedGift} onClose={closeGift} />
            <LoveLetterModal open={letterOpen} onClose={closeLoveLetter} />
            <BalloonKissOverlay kissEvent={kissEvent} onDone={clearBalloonKiss} />
            {cakeStage !== 'message' && <MusicToggle on={music} onToggle={toggleMusic} />}
            {worldActive && showCorridorButton && cakeStage === 'idle' && !selectedGift && (
              <button
                type="button"
                onClick={handleBackToCorridor}
                className="pink-gloss-btn fixed left-4 top-4 z-30 px-5 py-2 text-xs sm:left-6 sm:top-6 sm:px-6 sm:py-2.5 sm:text-sm"
              >
                <span className="relative z-10">← Back to Corridor</span>
              </button>
            )}
            {!isGameModalOpen && !wheelSceneActive && cakeStage === 'idle' && (doorUnlocked || worldActive) && (
              <CameraControls disabled={Boolean(selectedFrame || selectedGift || letterOpen)} flowMode={flowMode} />
            )}
          </>
        )}
        </>
        )}
        <AnimatePresence>
          {flowAction && (
            <FlowMoveButton
              key={flowAction.label}
              label={flowAction.label}
              onClick={flowAction.onClick}
            />
          )}
        </AnimatePresence>
      </section>
    </main>
  )
}
