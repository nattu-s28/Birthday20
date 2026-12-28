import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

// 28/12/2026 12:00 AM (local time)
export const BIRTHDAY_TARGET_MS = new Date(2026, 11, 28, 0, 0, 0, 0).getTime()
// Odometer roll window: 19 rolls steadily upward into 20 over the final 48 hours in real time
const ODOMETER_WINDOW_MS = 48 * 3600 * 1000
const FINALE_HOLD_MS = 6800
const NUMERAL_FONT = '"Bodoni Moda", "Playfair Display", Georgia, serif'
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'
const ROMANTIC_FONT = '"Quiska", "Emilys Candy", Georgia, serif'
const HERO_PORTRAIT_URL = '/images/countdown-hero-girl.webp'

const Countdown3DScene = lazy(() => import('./Countdown3DScene'))

function getTimeLeft(targetMs) {
  const diff = Math.max(0, targetMs - Date.now())
  const totalSec = Math.floor(diff / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  // Real-time odometer progress: 0 at 48h out -> 1.0 exactly at 00:00:00:00
  const rollProgress = Math.max(0, Math.min(1, 1 - diff / ODOMETER_WINDOW_MS))
  return { remaining: diff, days, hours, minutes, seconds, rollProgress }
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

// Crisp luminous purple neon without a rectangular drop-shadow clip box
const NEON_DIGIT_STYLE = {
  color: '#f9e3ff',
  textShadow: '0 0 12px rgba(235, 130, 255, 0.95), 0 0 28px rgba(190, 56, 255, 0.85), 0 0 54px rgba(128, 18, 255, 0.55)',
}

/**
 * Single vertical odometer column rolling smoothly upward:
 *  - topChar (1 or 9) glides steadily UP out of view
 *  - bottomChar (2 or 0) rises smoothly UP from below into center
 */
function OdometerColumn({ topChar, bottomChar, progress, sizeClass }) {
  const p = Math.max(0, Math.min(1, progress))
  return (
    <span className={`relative inline-flex ${sizeClass} items-center justify-center overflow-hidden`}>
      <span
        className="flex flex-col items-center leading-none will-change-transform"
        style={{
          transform: `translate3d(0, ${-p * 50 + 25}%, 0)`,
          transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <span
          className="flex h-[1.18em] items-center justify-center font-semibold select-none"
          style={NEON_DIGIT_STYLE}
        >
          {topChar}
        </span>
        <span
          className="flex h-[1.18em] items-center justify-center font-semibold select-none"
          style={NEON_DIGIT_STYLE}
        >
          {bottomChar}
        </span>
      </span>
    </span>
  )
}

export default function CountdownOverlay({ targetMs = BIRTHDAY_TARGET_MS, onComplete }) {
  const [time, setTime] = useState(() => getTimeLeft(targetMs))
  // 'counting' | 'finale' (full-screen 20 + text when countdown reaches 00:00:00:00)
  const [stage, setStage] = useState('counting')
  const completedRef = useRef(false)
  const finaleTimerRef = useRef(0)
  const zeroHoldTimerRef = useRef(0)
  const startedAtZeroRef = useRef(time.remaining <= 0)

  const finishToWebsite = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    window.clearTimeout(finaleTimerRef.current)
    window.clearTimeout(zeroHoldTimerRef.current)
    onComplete?.()
  }, [onComplete])

  const startFinaleReveal = useCallback(() => {
    setStage((prev) => {
      if (prev === 'finale') return prev
      window.clearTimeout(finaleTimerRef.current)
      window.clearTimeout(zeroHoldTimerRef.current)
      finaleTimerRef.current = window.setTimeout(finishToWebsite, FINALE_HOLD_MS)
      return 'finale'
    })
  }, [finishToWebsite])

  useEffect(() => {
    if (stage !== 'counting') return undefined
    // If real time has already passed 28/12/2026 12:00 AM, show the 00:00:00:00 timer cleanly before the 20 finale
    if (startedAtZeroRef.current) {
      zeroHoldTimerRef.current = window.setTimeout(startFinaleReveal, 1800)
      return () => window.clearTimeout(zeroHoldTimerRef.current)
    }

    const tick = () => {
      const next = getTimeLeft(targetMs)
      setTime((prev) => (
        prev.seconds === next.seconds &&
        prev.minutes === next.minutes &&
        prev.hours === next.hours &&
        prev.days === next.days &&
        prev.remaining === next.remaining
          ? prev
          : next
      ))
      if (next.remaining <= 0) {
        startFinaleReveal()
      }
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [stage, startFinaleReveal, targetMs])

  useEffect(() => () => {
    window.clearTimeout(finaleTimerRef.current)
    window.clearTimeout(zeroHoldTimerRef.current)
  }, [])

  const isFinale = stage === 'finale'
  const timerText = isFinale
    ? '00:00:00:00'
    : `${pad2(time.days)}:${pad2(time.hours)}:${pad2(time.minutes)}:${pad2(time.seconds)}`

  // Real-time odometer progress (0 at 48h out -> 1.0 at 00:00:00:00)
  const rawProgress = time.rollProgress
  // Subtle natural odometer offset so "9 -> 0" rolls slightly ahead of "1 -> 2" like the reference!
  const onesProgress = Math.max(0, Math.min(1, rawProgress * 1.18))
  const tensProgress = Math.max(0, Math.min(1, Math.max(0, rawProgress - 0.14) / 0.86))

  return (
    <motion.div
      key="birthday-countdown"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ x: '-100%', opacity: 0 }}
      transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 overflow-hidden bg-black"
    >
      {/* Pure black 3D deep space background + purple neon 3D Orbitron timer */}
      <div className="absolute inset-0" role="timer" aria-label={timerText}>
        <Suspense fallback={<div className="h-full w-full bg-black" />}>
          <Countdown3DScene
            timerText={timerText}
            timerVisible={stage === 'counting'}
            warp={isFinale}
          />
        </Suspense>
      </div>

      {/* Tightly stacked & vertically centered: 19->20 odometer -> portrait -> wish text -> 3D timer (zero gap!) */}
      <AnimatePresence>
        {!isFinale && (
          <motion.div
            key="top-hero-stack"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.08 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-0 top-0 bottom-[calc(50svh+1.5svh)] z-10 flex flex-col items-center justify-end gap-0 px-4 text-center sm:bottom-[53svh]"
          >
            {/* Masked real-time vertical odometer (19 rolling UP -> 20 rising IN) */}
            <div
              className="relative -mb-1 flex h-[clamp(3.2rem,10svh,5.8rem)] items-center justify-center gap-[0.06em] overflow-hidden px-6 text-[clamp(2.6rem,6.8vw,4.8rem)] leading-none tracking-[0.04em]"
              style={{
                fontFamily: NUMERAL_FONT,
                fontVariantNumeric: 'lining-nums tabular-nums',
                maskImage: 'linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)',
              }}
              aria-hidden="true"
            >
              <OdometerColumn
                topChar="1"
                bottomChar="2"
                progress={tensProgress}
                sizeClass="h-[1.55em] w-[0.95em]"
              />
              <OdometerColumn
                topChar="9"
                bottomChar="0"
                progress={onesProgress}
                sizeClass="h-[1.55em] w-[0.95em]"
              />
            </div>

            {/* Uploaded glowing purple-tulip portrait tucked right above the wish text */}
            <div className="relative flex items-center justify-center">
              <div
                className="pointer-events-none absolute h-[92%] w-[92%] rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(210,77,255,0.42) 0%, rgba(122,18,255,0.16) 52%, rgba(0,0,0,0) 76%)',
                }}
                aria-hidden="true"
              />
              <motion.img
                src={HERO_PORTRAIT_URL}
                alt="Birthday Girl"
                decoding="async"
                className="relative h-[clamp(155px,28svh,240px)] w-auto object-contain select-none will-change-transform"
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>

            {/* Larger wish heading spanning boldly right above the slightly smaller 3D timer */}
            <p
              className="m-0 max-w-[96vw] pb-1 text-[clamp(1.7rem,4.6vw,3.45rem)] leading-[1.08] tracking-wide"
              style={{
                fontFamily: ROMANTIC_FONT,
                color: '#fae6ff',
                textShadow: '0 0 14px rgba(226,112,255,0.95), 0 0 32px rgba(145,32,255,0.75)',
              }}
            >
              Advance Happiee Birthday Dii Ammuuuuuuu
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-screen grand finale when timer reaches 00:00:00:00 */}
      <AnimatePresence>
        {isFinale && (
          <motion.div
            key="twenty-finale"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65 }}
            className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center px-4 text-center"
            style={{ fontFamily: SPACE_FONT }}
          >
            {/* Smoky electric purple neon aura pulsing behind the giant 20 */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.95, 0.65], scale: [0.4, 1.45, 1.2] }}
              transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
              className="absolute h-[76vmin] w-[76vmin] rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(212,77,255,0.42) 0%, rgba(122,18,255,0.28) 40%, rgba(0,0,0,0) 74%)',
              }}
            />

            {/* Giant full-screen purple neon 20 (pure textShadow avoids mobile drop-shadow lag) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.3, y: 28 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 select-none text-[clamp(8.5rem,42vw,24rem)] leading-none font-semibold tracking-[0.02em] will-change-transform"
              style={{
                fontFamily: NUMERAL_FONT,
                fontVariantNumeric: 'lining-nums tabular-nums',
                color: '#f8dcff',
                textShadow: '0 0 22px rgba(235,130,255,0.95), 0 0 54px rgba(190,56,255,0.85), 0 0 96px rgba(132,18,255,0.68)',
              }}
            >
              20
            </motion.div>

            {/* Exact requested finale message in glowing purple neon */}
            <motion.p
              initial={{ opacity: 0, y: 24, letterSpacing: '0.28em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '0.1em' }}
              transition={{ duration: 1.1, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 mt-3 max-w-[92vw] text-[clamp(1.1rem,3.6vw,2.6rem)] font-bold uppercase"
              style={{
                color: '#fae8ff',
                textShadow: '0 0 18px rgba(212,77,255,0.95), 0 0 44px rgba(136,20,255,0.8)',
              }}
            >
              You&apos;re in 20 Thangameeee
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
