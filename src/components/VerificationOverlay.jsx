import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft, playDoorUnlock, playKeyReveal } from '../lib/audio'
import { verifySecretCode } from '../lib/secrets'

const BOY_IMG = '/images/verify-boy.webp'
const GIRL_IMG = '/images/verify-girl.webp'
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'
const ROMANTIC_FONT = '"Quiska", "Emilys Candy", Georgia, serif'

export default function VerificationOverlay({ onVerified }) {
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'error' | 'joining' | 'zoom'
  const timersRef = useRef([])
  const finishedRef = useRef(false)

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const finishEnter = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true
    clearTimers()
    onVerified?.()
  }, [clearTimers, onVerified])

  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 11.3 + 4) % 96}%`,
    top: `${(i * 17.7 + 3) % 94}%`,
    size: 1.5 + (i % 3) * 1.1,
    delay: (i * 0.27) % 3,
    dur: 3 + (i % 4) * 0.9,
  })), [])

  const isReunited = status === 'joining' || status === 'zoom'
  const isZoom = status === 'zoom'

  const handleSubmit = (e) => {
    e?.preventDefault?.()
    if (isReunited) return
    playButtonSoft()
    if (verifySecretCode(code.trim())) {
      setStatus('joining')
      playKeyReveal()
      // 1. Fuse pathways & walk both characters together (0..1.45s)
      // 2. Smooth romantic zoom on the reunited couple holding lock & key (1.45..3.5s)
      // 3. Advance seamlessly into the 3D Entrance scene
      timersRef.current.push(
        window.setTimeout(() => {
          playDoorUnlock()
          setStatus('zoom')
        }, 1450),
        window.setTimeout(finishEnter, 3650),
      )
    } else {
      setStatus('error')
      timersRef.current.push(
        window.setTimeout(() => setStatus('idle'), 900),
      )
    }
  }

  return (
    <motion.div
      key="verification-page"
      initial={{ x: '100%', opacity: 0.5 }}
      animate={{ x: '0%', opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-4 py-6"
      style={{
        background: 'radial-gradient(ellipse at 50% 42%, #29073f 0%, #0e0219 56%, #000000 100%)',
      }}
    >
      {/* Subtle twinkling starfield */}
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
            animate={{ opacity: [0.2, 0.9, 0.2] }}
            transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      </div>

      {/* Header */}
      <motion.div
        animate={{ opacity: isZoom ? 0 : 1, y: isZoom ? -24 : 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 mb-3 flex flex-col items-center gap-1 text-center sm:mb-4"
      >
        <h2
          className="max-w-[92vw] text-center text-base font-bold leading-snug tracking-[0.06em] text-[#fae8ff] sm:text-xl"
          style={{
            fontFamily: ROMANTIC_FONT,
            textShadow: '0 0 18px rgba(210,77,255,0.9), 0 0 38px rgba(132,18,255,0.6)',
          }}
        >
          When We Both Together Then Only the Move to the Next Stage
        </h2>
        <p
          className="text-lg text-[#f7c8e0] sm:text-2xl"
          style={{
            fontFamily: ROMANTIC_FONT,
            textShadow: '0 0 14px rgba(255,108,172,0.65)',
          }}
        >
          &ldquo;Ask Him He Only Knows that&rdquo;
        </p>
      </motion.div>

      {/* Separated Pathway Reunion Stage (zooms smoothly once NorthSouth fuses the bridge!) */}
      <motion.div
        animate={{
          scale: isZoom ? 1.48 : 1,
          y: isZoom ? 28 : 0,
        }}
        transition={{ duration: 1.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex h-[clamp(220px,42svh,340px)] w-[min(96vw,680px)] items-end justify-center overflow-visible"
      >
        {/* Soft seamless starburst glow behind reunited couple (zero hard circular edge!) */}
        <motion.div
          animate={{
            opacity: isZoom ? 0.95 : isReunited ? 0.55 : 0,
            scale: isZoom ? 1.25 : isReunited ? 0.95 : 0.4,
          }}
          transition={{ duration: 1.2 }}
          className="pointer-events-none absolute bottom-6 h-80 w-80 rounded-full sm:h-[420px] sm:w-[420px]"
          style={{
            background: 'radial-gradient(circle, rgba(255,120,185,0.44) 0%, rgba(210,77,255,0.26) 36%, rgba(122,18,255,0) 68%)',
          }}
          aria-hidden="true"
        />

        {/* Split Center Barrier (dissolves smoothly when the code joins their paths!) */}
        <motion.div
          animate={{
            opacity: isReunited ? 0 : [0.55, 0.95, 0.55],
            scaleY: isReunited ? 0 : 1,
          }}
          transition={isReunited ? { duration: 0.55 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute bottom-2 left-1/2 z-20 h-[78%] w-[3px] -translate-x-1/2 rounded-full"
          style={{
            background: 'linear-gradient(to bottom, transparent, #ff5ea8 35%, #d675ff 68%, transparent)',
            boxShadow: '0 0 16px rgba(255, 94, 168, 0.75)',
          }}
          aria-hidden="true"
        />

        {/* Left Glowing Pathway */}
        <motion.div
          animate={{
            width: isReunited ? '50%' : '39%',
            backgroundColor: isReunited ? '#ff7ab8' : '#9c40ff',
          }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
          className="absolute bottom-2 left-0 h-3.5 rounded-l-full"
          style={{
            background: isReunited
              ? 'linear-gradient(90deg, rgba(168,62,255,0.65) 0%, #ff7ab8 100%)'
              : 'linear-gradient(90deg, rgba(155,58,255,0.45) 0%, rgba(212,77,255,0.95) 100%)',
            boxShadow: isReunited
              ? '0 0 24px rgba(255,112,184,0.85)'
              : '0 0 16px rgba(196,61,255,0.65)',
          }}
        />

        {/* Right Glowing Pathway */}
        <motion.div
          animate={{
            width: isReunited ? '50%' : '39%',
          }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
          className="absolute bottom-2 right-0 h-3.5 rounded-r-full"
          style={{
            background: isReunited
              ? 'linear-gradient(270deg, rgba(168,62,255,0.65) 0%, #ff7ab8 100%)'
              : 'linear-gradient(270deg, rgba(155,58,255,0.45) 0%, rgba(212,77,255,0.95) 100%)',
            boxShadow: isReunited
              ? '0 0 24px rgba(255,112,184,0.85)'
              : '0 0 16px rgba(196,61,255,0.65)',
          }}
        />

        {/* Cute Boy (left side, holding the Heart Padlock) */}
        <motion.img
          src={BOY_IMG}
          alt="Boy holding heart lock"
          decoding="async"
          animate={{
            x: isReunited ? '-72%' : '-165%',
            y: isReunited ? [0, -6, 0] : 0,
          }}
          transition={{
            x: { duration: 1.25, ease: [0.22, 1, 0.36, 1] },
            y: { duration: 0.7, ease: 'easeInOut' },
          }}
          className="absolute bottom-5 left-1/2 z-10 h-[clamp(165px,31svh,265px)] w-auto object-contain select-none will-change-transform"
        />

        {/* Cute Girl (right side, holding the Heart Key) */}
        <motion.img
          src={GIRL_IMG}
          alt="Girl holding heart key"
          decoding="async"
          animate={{
            x: isReunited ? '-28%' : '65%',
            y: isReunited ? [0, -6, 0] : 0,
          }}
          transition={{
            x: { duration: 1.25, ease: [0.22, 1, 0.36, 1] },
            y: { duration: 0.7, ease: 'easeInOut' },
          }}
          className="absolute bottom-5 left-1/2 z-10 h-[clamp(165px,31svh,265px)] w-auto object-contain select-none will-change-transform"
        />
      </motion.div>

      {/* Code Input Form (hides cleanly during reunion zoom) */}
      <AnimatePresence>
        {!isReunited && (
          <motion.form
            key="verify-form"
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 14 }}
            animate={{
              opacity: 1,
              y: 0,
              x: status === 'error' ? [0, -9, 9, -6, 6, 0] : 0,
            }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: status === 'error' ? 0.38 : 0.45 }}
            className="relative z-10 mt-6 flex w-[min(92vw,390px)] flex-col items-center gap-3 sm:mt-7"
          >
            <input
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value)
                if (status === 'error') setStatus('idle')
              }}
              placeholder="Enter Secret Code"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              enterKeyHint="go"
              className={`w-full rounded-full border bg-[#160426]/90 px-5 py-3 text-center text-base font-bold tracking-[0.14em] text-[#fff4ff] placeholder-[#b982d9]/65 outline-none transition sm:text-lg ${
                status === 'error'
                  ? 'border-[#ff5c8a] shadow-[0_0_22px_rgba(255,77,125,0.55)]'
                  : 'border-[#c866ff]/65 shadow-[0_0_24px_rgba(196,61,255,0.28)] focus:border-[#eb9eff] focus:shadow-[0_0_28px_rgba(210,77,255,0.5)]'
              }`}
              style={{ fontFamily: SPACE_FONT }}
            />

            <div className="h-5 text-center text-xs font-bold tracking-wider text-[#ff85a8]" style={{ fontFamily: '"Courier Prime", monospace' }}>
              {status === 'error' ? 'Wrong code! Ask Him — only He knows it.' : ''}
            </div>

            <motion.button
              type="submit"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="pink-gloss-btn px-10 py-3 text-sm sm:px-12 sm:py-3.5 sm:text-base"
            >
              <span className="relative z-10">Verify &amp; Join</span>
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Romantic caption during zoom reunion */}
      <AnimatePresence>
        {isZoom && (
          <motion.p
            key="reunited-caption"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2 }}
            className="relative z-20 mt-20 text-center text-2xl text-[#fff0fa] sm:mt-28 sm:text-4xl"
            style={{
              fontFamily: ROMANTIC_FONT,
              textShadow: '0 0 18px rgba(255,108,180,0.9), 0 0 38px rgba(176,58,255,0.75)',
            }}
          >
            Together Forever...
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
