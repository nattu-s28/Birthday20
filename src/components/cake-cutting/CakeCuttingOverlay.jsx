import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft } from '../../lib/audio'
import { MINI_CARD_URLS } from '../../lib/miniCardImages'

const MESSAGE_LINES = [
  'Happy 20th Birthday Dii, En Thangameeee❤️🥹',
  'You are not just a part of my life; you are a part of every dream, every prayer, and every heartbeat I carry within me🫂',
  'If I could live a thousand lifetimes, I would still wish to find you in every one of them🌍❤️',
  'No matter what tomorrow holds, a piece of my heart will always wish for your happiness, your smile, and your beautiful life🥺💕',
  'Once Again Wish you Many More Happiest Birthday Diii En Alagiiiii🌍',
  'Will you live with me for another 1000 years, my love🥹',
]

/**
 * Ultra-lightweight continuous full-screen looping slideshow of mini-card photos at 40% opacity:
 * - Only 2 <img> layers mounted at a time (flat memory over infinite looping!)
 * - Smooth GPU-composited opacity crossfade + gentle slow Ken Burns drift
 */
function MiniCardsLoopBackground() {
  const [slot, setSlot] = useState(0) // 0 or 1 active visible layer
  const [urls, setUrls] = useState(() => [
    MINI_CARD_URLS[0] || '',
    MINI_CARD_URLS[1 % MINI_CARD_URLS.length] || '',
  ])
  const idxRef = useRef(0)

  useEffect(() => {
    if (MINI_CARD_URLS.length < 2) return undefined
    let swapTimer = 0
    const interval = setInterval(() => {
      const nextIdx = (idxRef.current + 1) % MINI_CARD_URLS.length
      idxRef.current = nextIdx
      const afterIdx = (nextIdx + 1) % MINI_CARD_URLS.length

      // Crossfade to the already-preloaded layer, then silently preload the upcoming photo in the hidden layer
      setSlot((prev) => {
        const nextSlot = prev === 0 ? 1 : 0
        clearTimeout(swapTimer)
        swapTimer = setTimeout(() => {
          setUrls((cur) => {
            const copy = [...cur]
            copy[prev] = MINI_CARD_URLS[afterIdx]
            return copy
          })
        }, 1250)
        return nextSlot
      })
    }, 4200)

    return () => {
      clearInterval(interval)
      clearTimeout(swapTimer)
    }
  }, [])

  if (!MINI_CARD_URLS.length) return null

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {[0, 1].map((layer) => {
        const active = slot === layer
        return (
          <img
            key={layer}
            src={urls[layer]}
            alt=""
            decoding="async"
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1200ms] ease-in-out"
            style={{
              opacity: active ? 0.4 : 0,
              transform: active ? 'scale(1.06)' : 'scale(1.0)',
              willChange: 'opacity, transform',
            }}
          />
        )
      })}
      {/* Soft edge vignette keeps typewriter text crisp & effortless to read over the 40% photos */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, rgba(16,6,18,0.28) 0%, rgba(7,3,9,0.72) 100%)',
        }}
      />
    </div>
  )
}

function WishParticles() {
  const dots = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 3.6) % 100}%`,
    top: `${(i * 19.3) % 100}%`,
    size: `${4 + (i % 4) * 3}px`,
    delay: `${((i % 8) * 0.65).toFixed(2)}s`,
    duration: `${(4.8 + (i % 5) * 1.1).toFixed(2)}s`,
    color: ['#ffd98c', '#ff9ec2', '#fff4f7', '#f0c25c'][i % 4],
  })), [])

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {dots.map((d, i) => (
        <span
          key={i}
          className="wish-particle absolute rounded-full"
          style={{
            left: d.left,
            top: d.top,
            width: d.size,
            height: d.size,
            backgroundColor: d.color,
            boxShadow: `0 0 12px ${d.color}`,
            animationDelay: d.delay,
            animationDuration: d.duration,
          }}
        />
      ))}
    </div>
  )
}

export default function CakeCuttingOverlay({
  cakeStage, // 'idle'|'entering'|'off'|'lighting'|'lit'|'listening'|'blown'|'ready-cut'|'cutting'|'slice-showcase'|'message'
  matchLit,
  blowLevelRef,
  pointerRef,
  matchProgressRef,
  cutDragProgressRef,
  onLightCandle,
  onStartBlowing,
  onCandleBlown,
  onGiveKnife,
  onBackToCelebration,
}) {
  const [micStatus, setMicStatus] = useState('idle') // 'idle'|'calibrating'|'active'|'denied'
  const [micRetryKey, setMicRetryKey] = useState(0)
  const meterBarRef = useRef(null)
  const blowProgressBarRef = useRef(null)
  const scratchBarRef = useRef(null)
  const cutBarRef = useRef(null)
  const doneRef = useRef(false)

  // Real-time progress bar sync for manual scratch/cut without triggering React re-renders
  useEffect(() => {
    if (cakeStage !== 'lighting' && cakeStage !== 'ready-cut') return undefined
    let raf = 0
    const loop = () => {
      if (cakeStage === 'lighting' && scratchBarRef.current) {
        scratchBarRef.current.style.width = `${Math.round((matchProgressRef?.current ?? 0) * 100)}%`
      }
      if (cakeStage === 'ready-cut' && cutBarRef.current) {
        cutBarRef.current.style.width = `${Math.round((cutDragProgressRef?.current ?? 0) * 100)}%`
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cakeStage, cutDragProgressRef, matchProgressRef])

  // Real microphone blow-detection ONLY (no fake tap-to-blow bypass!)
  useEffect(() => {
    if (cakeStage !== 'listening') {
      setMicStatus('idle')
      if (blowLevelRef) blowLevelRef.current = 0
      return undefined
    }

    let cancelled = false
    let stream = null
    let audioCtx = null
    let source = null
    let analyser = null
    let rafId = 0
    let sustainedMs = 0
    let lastTs = performance.now()
    doneRef.current = false

    const stopAll = () => {
      cancelAnimationFrame(rafId)
      if (source) try { source.disconnect() } catch { /* ignore */ }
      if (analyser) try { analyser.disconnect() } catch { /* ignore */ }
      if (stream) stream.getTracks().forEach((tr) => tr.stop())
      if (audioCtx) audioCtx.close().catch(() => {})
      if (blowLevelRef) blowLevelRef.current = 0
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('denied')
      return stopAll
    }

    navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    }).then((mediaStream) => {
      if (cancelled) {
        mediaStream.getTracks().forEach((tr) => tr.stop())
        return
      }
      stream = mediaStream
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext
      audioCtx = new AudioContextCtor()
      source = audioCtx.createMediaStreamSource(stream)
      analyser = audioCtx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.28
      source.connect(analyser)
      setMicStatus('calibrating')

      const freqData = new Uint8Array(analyser.frequencyBinCount)
      const timeData = new Uint8Array(analyser.fftSize)
      let calibMs = 0
      let calibSamples = 0
      let calibRmsSum = 0
      let baselineRms = 0.025
      let calibrated = false
      const REQUIRED_BLOW_MS = 350

      const tick = (now) => {
        if (cancelled || doneRef.current) return
        const dtMs = Math.min(80, now - lastTs)
        lastTs = now

        analyser.getByteFrequencyData(freqData)
        analyser.getByteTimeDomainData(timeData)

        let sumSq = 0
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128
          sumSq += v * v
        }
        const rms = Math.sqrt(sumSq / timeData.length)

        // Calibrate normal ambient noise floor during first ~450ms so only EXCESS air triggers blow
        if (!calibrated) {
          calibMs += dtMs
          calibSamples += 1
          calibRmsSum += rms
          if (calibMs >= 450) {
            calibrated = true
            baselineRms = Math.min(0.12, Math.max(0.015, calibRmsSum / Math.max(1, calibSamples)))
            setMicStatus('active')
          }
          rafId = requestAnimationFrame(tick)
          return
        }

        // True wind/breath blow signature:
        // Heavy low-frequency pressure rumble (bins 1..8) + broadband rushing air (bins 9..34)
        let lowSum = 0
        const lowEnd = Math.min(9, freqData.length)
        for (let i = 1; i < lowEnd; i++) lowSum += freqData[i]
        const lowAir = lowSum / ((lowEnd - 1) * 255)

        let highSum = 0
        const highEnd = Math.min(35, freqData.length)
        for (let i = lowEnd; i < highEnd; i++) highSum += freqData[i]
        const highAir = highSum / ((highEnd - lowEnd) * 255)

        // Normal human candle-blow limit: adapts to room noise while feeling natural on laptop/mobile mics
        const blowRmsThreshold = Math.max(0.11, baselineRms * 2.4 + 0.06)
        const rmsRatio = (rms - baselineRms) / Math.max(0.05, blowRmsThreshold - baselineRms)
        const airScore = Math.min(lowAir / 0.18, highAir / 0.08)
        const isBlowing = rms > blowRmsThreshold && lowAir > 0.18 && highAir > 0.08

        // Smooth flame reaction proportional to breath strength
        const liveStrength = Math.min(1, Math.max(0, Math.min(rmsRatio, airScore) * 0.9))
        if (blowLevelRef) blowLevelRef.current = liveStrength
        if (meterBarRef.current) meterBarRef.current.style.width = `${Math.round(liveStrength * 100)}%`

        if (isBlowing) {
          sustainedMs = Math.min(REQUIRED_BLOW_MS + 80, sustainedMs + dtMs)
        } else {
          sustainedMs = Math.max(0, sustainedMs - dtMs * 0.65)
        }
        if (blowProgressBarRef.current) {
          blowProgressBarRef.current.style.width = `${Math.min(100, Math.round((sustainedMs / REQUIRED_BLOW_MS) * 100))}%`
        }

        if (sustainedMs >= REQUIRED_BLOW_MS && !doneRef.current) {
          doneRef.current = true
          stopAll()
          onCandleBlown?.()
          return
        }
        rafId = requestAnimationFrame(tick)
      }
      rafId = requestAnimationFrame(tick)
    }).catch(() => {
      if (!cancelled) setMicStatus('denied')
    })

    return () => {
      cancelled = true
      stopAll()
    }
  }, [blowLevelRef, cakeStage, micRetryKey, onCandleBlown])

  // Continuous normalized pointer tracking for manual matchstick & knife control
  const updatePointer = useCallback((e, isDown) => {
    if (!pointerRef) return
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    pointerRef.current.x = (e.clientX / w) * 2 - 1
    pointerRef.current.y = -((e.clientY / h) * 2 - 1)
    pointerRef.current.hasMoved = true
    if (typeof isDown === 'boolean') pointerRef.current.down = isDown
  }, [pointerRef])

  if (cakeStage === 'idle' || cakeStage === 'entering') return null

  const canExit = ['off', 'lighting', 'lit', 'listening', 'blown', 'ready-cut'].includes(cakeStage)
  const pointerInteractive = cakeStage === 'lighting' || cakeStage === 'ready-cut'

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-between p-4 sm:p-6">
      {pointerInteractive && (
        <div
          className={`pointer-events-auto fixed inset-0 z-30 touch-none ${cakeStage === 'ready-cut' ? 'cursor-ns-resize' : 'cursor-none'}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId)
            updatePointer(e, true)
          }}
          onPointerMove={(e) => updatePointer(e)}
          onPointerUp={(e) => updatePointer(e, false)}
          onPointerCancel={(e) => updatePointer(e, false)}
          onPointerLeave={(e) => updatePointer(e, false)}
        />
      )}

      {canExit && (
        <button
          type="button"
          onClick={() => {
            playButtonSoft()
            onBackToCelebration?.()
          }}
          className="pointer-events-auto relative z-40 self-start rounded-full border border-white/25 bg-[#1f0d1b]/82 px-4 py-1.5 text-xs text-[#ffe7ef] shadow-md transition hover:bg-[#35172e]"
          style={{ fontFamily: '"Courier Prime", monospace' }}
        >
          ← Back
        </button>
      )}

      <AnimatePresence mode="wait">
        {/* Stage 1: Candles OFF -> Open Matchbox & Matchstick */}
        {cakeStage === 'off' && (
          <motion.div
            key="cake-off"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto mt-auto flex flex-col items-center gap-3 text-center"
          >
            <p
              className="rounded-full border border-[#f2c87a]/55 bg-[#1b0b18]/88 px-5 py-1.5 text-xs text-[#ffe9b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              Make a wish, Thangameee... light your birthday candle!
            </p>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                onLightCandle?.()
              }}
              className="pink-gloss-btn px-10 py-3.5 text-base sm:px-12 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">Light the Candle 🔥</span>
            </motion.button>
          </motion.div>
        )}

        {/* Stage 1b: Manual Cursor/Touch Matchbox Scratch -> Wick Lighting */}
        {cakeStage === 'lighting' && (
          <motion.div
            key="cake-lighting"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative z-40 mt-auto flex w-[min(92vw,420px)] flex-col items-center gap-2 rounded-3xl border border-[#f2c87a]/70 bg-[#1b0b18]/90 px-5 py-3.5 text-center shadow-2xl"
          >
            <p
              className="text-xs font-bold tracking-wide text-[#ffe9b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              {matchLit
                ? 'Now move the flaming matchstick to the candle wick! 🔥'
                : 'Scratch the matchstick across the matchbox strip! →'}
            </p>
            {!matchLit && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  ref={scratchBarRef}
                  className="h-full rounded-full bg-gradient-to-r from-[#ff96bc] via-[#ffbe52] to-[#fff4c2] transition-[width] duration-75"
                  style={{ width: '0%' }}
                />
              </div>
            )}
          </motion.div>
        )}

        {/* Stage 2: Candle LIT -> Enable Real Microphone Blow */}
        {cakeStage === 'lit' && (
          <motion.div
            key="cake-lit"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto mt-auto flex flex-col items-center gap-3 text-center"
          >
            <p
              className="rounded-full border border-[#f2c87a]/55 bg-[#1b0b18]/88 px-5 py-1.5 text-xs text-[#ffe9b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              Close your eyes &amp; make a sweet wish!
            </p>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                onStartBlowing?.()
              }}
              className="pink-gloss-btn px-10 py-3.5 text-base sm:px-12 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">Blow the Candle 💨</span>
            </motion.button>
          </motion.div>
        )}

        {/* Stage 3: Real Microphone Blow Listener ONLY */}
        {cakeStage === 'listening' && (
          <motion.div
            key="cake-listening"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto mt-auto flex w-[min(92vw,420px)] flex-col items-center gap-3 rounded-3xl border border-[#f2c87a]/75 bg-[#1e0c1b]/92 px-5 py-4 text-center shadow-2xl"
          >
            <p
              className="text-xs font-bold tracking-wide text-[#ffe8b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              {micStatus === 'active'
                ? 'Blow steadily into your microphone! 💨'
                : micStatus === 'calibrating'
                  ? 'Listening to room air... hold on!'
                  : micStatus === 'denied'
                    ? 'Please allow microphone access to blow out the candle! 🎤'
                    : 'Enabling microphone...'}
            </p>

            {micStatus === 'active' && (
              <div className="w-full space-y-2">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    ref={meterBarRef}
                    className="h-full rounded-full bg-gradient-to-r from-[#ff96bc] via-[#ffd875] to-[#fff4c2] transition-[width] duration-75"
                    style={{ width: '0%' }}
                  />
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    ref={blowProgressBarRef}
                    className="h-full rounded-full bg-gradient-to-r from-[#7ef7d4] to-[#ffd875] transition-[width] duration-75"
                    style={{ width: '0%' }}
                  />
                </div>
              </div>
            )}

            {micStatus === 'denied' && (
              <button
                type="button"
                onClick={() => {
                  playButtonSoft()
                  setMicStatus('idle')
                  setMicRetryKey((k) => k + 1)
                }}
                className="rounded-full border border-[#f5c7d7]/70 bg-white/10 px-5 py-1.5 text-xs text-[#ffe7ef] transition hover:bg-white/20"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                Retry Microphone 🎤
              </button>
            )}
          </motion.div>
        )}

        {/* Stage 4: Candle Blown -> Give Knife to Cut Manually */}
        {cakeStage === 'blown' && (
          <motion.div
            key="cake-blown"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto mt-auto flex flex-col items-center gap-3 text-center"
          >
            <p
              className="rounded-full border border-[#f2c87a]/55 bg-[#1b0b18]/88 px-5 py-1.5 text-xs text-[#ffe9b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              Yayyyyy! May all your wishes come true! ✨
            </p>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                onGiveKnife?.()
              }}
              className="pink-gloss-btn px-10 py-3.5 text-base sm:px-12 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">Take the Knife &amp; Cut 🔪</span>
            </motion.button>
          </motion.div>
        )}

        {/* Stage 4b: Manual Cursor/Touch Knife Cut ONLY */}
        {cakeStage === 'ready-cut' && (
          <motion.div
            key="cake-ready-cut"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="relative z-40 mt-auto flex w-[min(92vw,420px)] flex-col items-center gap-2 rounded-3xl border border-[#f2c87a]/70 bg-[#1b0b18]/90 px-5 py-3.5 text-center shadow-2xl"
          >
            <p
              className="text-xs font-bold tracking-wide text-[#ffe9b5] sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              Hold &amp; drag the knife straight down through the cake! ↓
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                ref={cutBarRef}
                className="h-full rounded-full bg-gradient-to-r from-[#ff96bc] via-[#ffd875] to-[#fff4c2] transition-[width] duration-75"
                style={{ width: '0%' }}
              />
            </div>
          </motion.div>
        )}

        {/* Stage 5: 10-second Slow Spinning Plain Cake Piece Showcase */}
        {cakeStage === 'slice-showcase' && (
          <motion.div
            key="cake-showcase"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className="mb-8 mt-auto flex flex-col items-center gap-2 text-center sm:mb-10"
          >
            <p
              className="text-3xl text-[#ffe8b5] sm:text-5xl"
              style={{
                fontFamily: '"Great Vibes", "Segoe Script", cursive',
                textShadow: '0 0 26px rgba(255, 198, 108, 0.85), 0 0 52px rgba(255, 118, 174, 0.55)',
              }}
            >
              Wish you Happiest Birthday Ammmuuuu
            </p>
          </motion.div>
        )}

        {/* Stage 6: Final Blank Screen — Typewriter Font with Smooth Fade-In Effect */}
        {cakeStage === 'message' && (
          <motion.div
            key="cake-message"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.0 }}
            className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_center,#1b0a1c_0%,#09040b_70%,#040206_100%)] px-6 py-10 text-center"
          >
            <MiniCardsLoopBackground />
            <WishParticles />
            <div className="wish-3d-wrap relative z-10 flex w-full max-w-[min(96vw,1380px)] flex-col items-center gap-4 sm:gap-5">
              {MESSAGE_LINES.map((line, i) => {
                const isFirst = i === 0
                const isLast = i === MESSAGE_LINES.length - 1
                return (
                  <motion.p
                    key={i}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 + i * 0.9, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                    className={`leading-tight tracking-wide ${
                      isFirst
                        ? 'wish-text-3d wish-text-3d-title'
                        : isLast
                          ? 'wish-text-3d wish-text-3d-gold mt-1'
                          : 'wish-text-3d text-[#fff7fb]'
                    }`}
                    style={{
                      fontSize: isFirst
                        ? 'clamp(1.7rem, 4.3vw, 3.55rem)'
                        : isLast
                          ? 'clamp(1.45rem, 3.4vw, 2.85rem)'
                          : 'clamp(1.08rem, 2.4vw, 2.1rem)',
                    }}
                  >
                    {line}
                  </motion.p>
                )
              })}

              <motion.button
                type="button"
                initial={{ opacity: 0, y: 10, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 5.4, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  playButtonSoft()
                  onBackToCelebration?.()
                }}
                className="pink-gloss-btn mt-4 px-9 py-3.5 text-sm sm:px-11 sm:py-4 sm:text-base"
              >
                <span className="relative z-10">Back to Celebration Area</span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
