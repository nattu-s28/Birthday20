import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import FireworksBackdrop from './FireworksBackdrop'
import { playKeyReveal } from '../lib/audio'

const PHOTO_URL = '/images/scratch-advance.webp'
const NUMERAL_FONT = '"Bodoni Moda", "Playfair Display", Georgia, serif'
const ROMANTIC_FONT = '"Quiska", "Emilys Candy", Georgia, serif'
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'

export default function IntroScratchOverlay({ onComplete }) {
  // 'count3' | 'count2' | 'count1' | 'scratch' | 'zoom'
  const [step, setStep] = useState('count3')
  const [scratchPct, setScratchPct] = useState(0)
  const [foilCleared, setFoilCleared] = useState(false)

  const canvasRef = useRef(null)
  const scratchingRef = useRef(false)
  const lastPtRef = useRef(null)
  const checkAccumRef = useRef(0)
  const clearedRef = useRef(false)
  const finishedRef = useRef(false)
  const timersRef = useRef([])

  const finish = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true
    timersRef.current.forEach((id) => window.clearTimeout(id))
    onComplete?.()
  }, [onComplete])

  // Subtle background twinkling stars
  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 11.7 + 4) % 96}%`,
    top: `${(i * 17.3 + 5) % 94}%`,
    size: 1.5 + (i % 3) * 1.1,
    delay: (i * 0.25) % 3,
    dur: 3 + (i % 4) * 0.85,
  })), [])

  // Advance 3 -> 2 -> 1 -> Scratch Card timeline
  useEffect(() => {
    timersRef.current.push(
      window.setTimeout(() => setStep('count2'), 1050),
      window.setTimeout(() => setStep('count1'), 2100),
      window.setTimeout(() => setStep('scratch'), 3150),
    )
    return () => timersRef.current.forEach((id) => window.clearTimeout(id))
  }, [])

  // Paint shimmering metallic purple-rose scratch foil when the scratch card appears
  useEffect(() => {
    if (step !== 'scratch') return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(240, rect.width)
    const h = Math.max(320, rect.height)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#4b1670')
    grad.addColorStop(0.28, '#b669d9')
    grad.addColorStop(0.5, '#f2d1ff')
    grad.addColorStop(0.72, '#9a3cc2')
    grad.addColorStop(1, '#360c54')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Delicate diagonal shimmer lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = 1.5
    for (let x = -h; x < w + h; x += 22) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + h * 0.55, h)
      ctx.stroke()
    }

    // Center prompt printed directly on the scratch foil
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff5ff'
    ctx.shadowColor = 'rgba(72, 10, 110, 0.85)'
    ctx.shadowBlur = 12
    ctx.font = `700 ${Math.round(w * 0.082)}px ${ROMANTIC_FONT}`
    ctx.fillText('Scratch Here', w / 2, h * 0.46)
    ctx.font = `600 ${Math.round(w * 0.042)}px ${SPACE_FONT}`
    ctx.fillText('TO REVEAL ✨', w / 2, h * 0.55)
    ctx.restore()
  }, [step])

  const measureCleared = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || clearedRef.current) return
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const data = ctx.getImageData(0, 0, width, height).data
    // Sample every 16th pixel for instant zero-jank progress checks
    let total = 0
    let cleared = 0
    for (let i = 3; i < data.length; i += 64) {
      total++
      if (data[i] < 128) cleared++
    }
    const pct = total > 0 ? Math.round((cleared / total) * 100) : 0
    setScratchPct(pct)
    if (pct >= 52) {
      clearedRef.current = true
      setFoilCleared(true)
      playKeyReveal()
      // Blast background fireworks & let the revealed photo shine, then smoothly zoom into the real timer!
      timersRef.current.push(
        window.setTimeout(() => setStep('zoom'), 900),
        window.setTimeout(finish, 3750),
      )
    }
  }, [finish])

  const scratchAt = (clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas || clearedRef.current) return
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const ctx = canvas.getContext('2d')
    const radius = Math.max(26, rect.width * 0.095)

    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = radius * 2
    if (lastPtRef.current) {
      ctx.beginPath()
      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y)
      ctx.lineTo(x, y)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    lastPtRef.current = { x, y }

    const now = performance.now()
    if (now - checkAccumRef.current > 150) {
      checkAccumRef.current = now
      measureCleared()
    }
  }

  const handlePointerDown = (e) => {
    if (clearedRef.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    scratchingRef.current = true
    lastPtRef.current = null
    scratchAt(e.clientX, e.clientY)
  }

  const handlePointerMove = (e) => {
    if (!scratchingRef.current || clearedRef.current) return
    scratchAt(e.clientX, e.clientY)
  }

  const handlePointerUp = () => {
    if (!scratchingRef.current) return
    scratchingRef.current = false
    lastPtRef.current = null
    measureCleared()
  }

  const isCount = step === 'count3' || step === 'count2' || step === 'count1'
  const countDigit = step === 'count3' ? '3' : step === 'count2' ? '2' : '1'

  return (
    <motion.div
      key="intro-scratch-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-black px-4 select-none"
    >
      {/* Subtle twinkling deep-space stars */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {stars.map((s, idx) => (
          <motion.span
            key={idx}
            className="absolute rounded-full bg-[#f5dcff]"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              boxShadow: '0 0 8px rgba(226, 130, 255, 0.8)',
            }}
            animate={{ opacity: [0.18, 0.9, 0.18] }}
            transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      </div>

      {/* Background fireworks launched right after the scratch image is revealed */}
      <FireworksBackdrop active={foilCleared} />

      {/* 1. Clean 3 -> 2 -> 1 Countdown */}
      <AnimatePresence mode="wait">
        {isCount && (
          <motion.div
            key={step}
            initial={{ opacity: 0, scale: 0.45 }}
            animate={{ opacity: 1, scale: [0.45, 1.08, 1] }}
            exit={{ opacity: 0, scale: 1.55 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center justify-center text-center"
          >
            <span
              className="text-[clamp(7rem,32vw,16rem)] leading-none font-semibold text-[#fff5ff]"
              style={{
                fontFamily: NUMERAL_FONT,
                textShadow: '0 0 28px rgba(226,112,255,0.95), 0 0 72px rgba(132,18,255,0.85)',
              }}
            >
              {countDigit}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Interactive Scratch Card -> Photo Zoom -> Fade into Real Timer */}
      <AnimatePresence>
        {(step === 'scratch' || step === 'zoom') && (
          <motion.div
            key="scratch-card-stage"
            initial={{ opacity: 0, scale: 0.88, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center gap-4"
          >
            <motion.p
              animate={{ opacity: step === 'zoom' ? 0 : 1 }}
              className="text-center text-lg text-[#fae8ff] sm:text-2xl"
              style={{
                fontFamily: ROMANTIC_FONT,
                textShadow: '0 0 14px rgba(210,77,255,0.85)',
              }}
            >
              {foilCleared ? 'Surprise Revealed!' : 'Scratch the Card'}
            </motion.p>

            {/* Card wrapper that smoothly zooms the photo and fades out */}
            <motion.div
              animate={
                step === 'zoom'
                  ? { scale: 1.42, opacity: [1, 1, 0] }
                  : { scale: 1, opacity: 1 }
              }
              transition={
                step === 'zoom'
                  ? { duration: 2.8, ease: [0.22, 1, 0.36, 1], opacity: { duration: 2.8, times: [0, 0.65, 1] } }
                  : { duration: 0.5 }
              }
              className="relative aspect-square w-[min(86vw,400px)] overflow-hidden rounded-3xl border-2 border-[#e391ff]/80 bg-[#140421] shadow-[0_0_60px_rgba(196,61,255,0.5)] sm:w-[min(48vw,430px)]"
            >
              <img
                src={PHOTO_URL}
                alt="Birthday Surprise"
                draggable={false}
                className="h-full w-full object-cover select-none"
              />
              {!foilCleared && (
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="absolute inset-0 h-full w-full touch-none cursor-pointer"
                />
              )}
            </motion.div>

            {!foilCleared && (
              <p
                className="text-xs font-bold tracking-widest text-[#e5beff]/80 uppercase"
                style={{ fontFamily: SPACE_FONT }}
              >
                {scratchPct}% Scratched
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
