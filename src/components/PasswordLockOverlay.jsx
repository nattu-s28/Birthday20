import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft, playDoorUnlock } from '../lib/audio'
import { verifyLockPassword } from '../lib/secrets'
import GetMyHeartGame from './GetMyHeartGame'

const NUMERAL_FONT = '"Bodoni Moda", "Playfair Display", Georgia, serif'
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'
const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫']

export default function PasswordLockOverlay({ onUnlock, flowMode = false, onToggleFlowMode }) {
  const [digits, setDigits] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'error' | 'success'
  const [view, setView] = useState('lock') // 'lock' | 'rules' | 'game'

  const handleInput = useCallback((key) => {
    if (status === 'success' || view !== 'lock') return
    playButtonSoft()
    if (key === 'C') {
      setDigits('')
      setStatus('idle')
      return
    }
    if (key === '⌫') {
      setDigits((prev) => prev.slice(0, -1))
      setStatus('idle')
      return
    }
    if (!/^[0-9]$/.test(key)) return

    setDigits((prev) => {
      if (prev.length >= 8) return prev
      const next = prev + key
      if (next.length === 8) {
        if (verifyLockPassword(next)) {
          setStatus('success')
          playDoorUnlock()
          window.setTimeout(() => onUnlock?.(), 780)
        } else {
          setStatus('error')
          window.setTimeout(() => {
            setDigits('')
            setStatus('idle')
          }, 720)
        }
      } else {
        setStatus('idle')
      }
      return next
    })
  }, [onUnlock, status, view])

  // Physical keyboard support (desktop convenience)
  useEffect(() => {
    if (view !== 'lock') return undefined
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') handleInput(e.key)
      else if (e.key === 'Backspace') handleInput('⌫')
      else if (e.key === 'Escape') handleInput('C')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleInput, view])

  return (
    <motion.div
      key="password-lock-screen"
      initial={{ x: '100%', opacity: 0.6 }}
      animate={{ x: '0%', opacity: 1 }}
      exit={{ x: '-100%', opacity: 0 }}
      transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-black px-4 py-6"
      style={{
        background: 'radial-gradient(ellipse at 50% 35%, #260742 0%, #0d0217 55%, #000000 100%)',
      }}
    >
      {/* Enable / Disable Step-by-Step Move Buttons across the entire website */}
      {onToggleFlowMode && view !== 'game' && (
        <button
          type="button"
          onClick={() => {
            playButtonSoft()
            onToggleFlowMode()
          }}
          aria-pressed={flowMode}
          className={`fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-bold tracking-[0.12em] uppercase shadow-lg transition sm:top-5 sm:px-5 sm:py-2 sm:text-xs ${
            flowMode
              ? 'border-[#ff9ec4] bg-[#4a1038]/90 text-[#ffe8f2] shadow-[0_0_20px_rgba(255,120,180,0.45)]'
              : 'border-[#c46eff]/50 bg-[#180529]/85 text-[#e4beff]/85 hover:bg-[#2a0a45]'
          }`}
          style={{ fontFamily: SPACE_FONT }}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full transition ${
              flowMode ? 'bg-[#7ef7c4] shadow-[0_0_8px_#7ef7c4]' : 'bg-white/35'
            }`}
            aria-hidden="true"
          />
          Move Mode: {flowMode ? 'ON' : 'OFF'}
        </button>
      )}

      <AnimatePresence mode="wait">
        {view === 'lock' && (
          <motion.div
            key="lock-panel"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{
              opacity: 1,
              scale: 1,
              x: status === 'error' ? [0, -10, 10, -8, 8, 0] : 0,
            }}
            exit={{ x: '-100%', opacity: 0 }}
            transition={{ duration: status === 'error' ? 0.42 : 0.45 }}
            className="flex w-[min(94vw,420px)] flex-col items-center gap-5 sm:gap-6"
          >
            <h2
              className="text-center text-xl font-bold tracking-[0.18em] text-[#fae8ff] uppercase sm:text-2xl"
              style={{
                fontFamily: SPACE_FONT,
                textShadow: '0 0 20px rgba(210,77,255,0.85), 0 0 42px rgba(132,18,255,0.6)',
              }}
            >
              {status === 'success' ? 'Unlocked!' : 'Enter Passcode'}
            </h2>

            {/* 8-Number Lock Display */}
            <div className="grid w-full grid-cols-8 gap-1.5 sm:gap-2">
              {Array.from({ length: 8 }, (_, idx) => {
                const ch = digits[idx]
                const filled = ch !== undefined
                return (
                  <div
                    key={idx}
                    className={`flex h-12 items-center justify-center rounded-xl border text-2xl font-semibold transition-all sm:h-14 sm:text-3xl ${
                      status === 'success'
                        ? 'border-[#8affbe] bg-[#0f3822]/90 text-[#e8fff1] shadow-[0_0_20px_rgba(92,255,168,0.65)]'
                        : status === 'error'
                          ? 'border-[#ff5c8a] bg-[#3b0c1c]/90 text-[#ffd6e2] shadow-[0_0_16px_rgba(255,77,125,0.55)]'
                          : filled
                            ? 'border-[#e08aff] bg-[#2a0747]/90 text-[#fff6ff] shadow-[0_0_18px_rgba(210,77,255,0.65)]'
                            : 'border-[#8f3dbf]/45 bg-[#12031f]/80 text-white/30'
                    }`}
                    style={{ fontFamily: NUMERAL_FONT, fontVariantNumeric: 'lining-nums tabular-nums' }}
                  >
                    {filled ? ch : '•'}
                  </div>
                )
              })}
            </div>

            {/* Feedback line */}
            <div className="h-5 text-center text-xs font-bold tracking-wider sm:text-sm" style={{ fontFamily: '"Courier Prime", monospace' }}>
              {status === 'error' && <span className="text-[#ff85a8]">Wrong password! Try again, Thangameeee.</span>}
              {status === 'success' && <span className="text-[#8affc1]">Welcome inside, Thangameeee!</span>}
            </div>

            {/* 0 - 9 Number Keyboard */}
            <div className="grid w-full max-w-[330px] grid-cols-3 gap-2.5 sm:gap-3">
              {KEYPAD_KEYS.map((key) => {
                const isAction = key === 'C' || key === '⌫'
                return (
                  <motion.button
                    key={key}
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => handleInput(key)}
                    className={`flex h-14 touch-manipulation items-center justify-center rounded-2xl border font-semibold transition sm:h-16 ${
                      isAction
                        ? 'border-[#9e4bc9]/50 bg-[#190529]/85 text-lg text-[#e3a8ff] hover:bg-[#2b0947]'
                        : 'border-[#c866ff]/55 bg-[#200636]/90 text-3xl text-[#fff5ff] shadow-[0_0_18px_rgba(182,45,255,0.25),inset_0_1px_0_rgba(255,214,255,0.22)] hover:border-[#eb9eff] hover:bg-[#320a54]'
                    }`}
                    style={{ fontFamily: isAction ? SPACE_FONT : NUMERAL_FONT }}
                    aria-label={key === '⌫' ? 'Backspace' : key === 'C' ? 'Clear' : `Digit ${key}`}
                  >
                    {key}
                  </motion.button>
                )
              })}
            </div>

            {/* Button to launch the Get my Heart game */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                setView('rules')
              }}
              className="mt-1 rounded-full border border-[#d675ff]/75 bg-[#1b052d]/90 px-6 py-2.5 text-[11px] font-bold tracking-[0.12em] text-[#f5d6ff] uppercase shadow-[0_0_24px_rgba(196,61,255,0.35)] transition hover:bg-[#300a52] sm:px-8 sm:py-3 sm:text-xs"
              style={{ fontFamily: SPACE_FONT }}
            >
              Do you Want The Password?
            </motion.button>
          </motion.div>
        )}

        {view === 'rules' && (
          <motion.div
            key="game-rules"
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -40, scale: 0.96 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-[min(92vw,420px)] flex-col items-center gap-5 rounded-3xl border-2 border-[#d97bff]/75 bg-gradient-to-b from-[#200636]/[0.96] to-[#0c0214]/[0.98] p-6 text-center text-[#fbeeff] shadow-[0_0_55px_rgba(196,61,255,0.38)] sm:p-8"
          >
            <h3
              className="text-xl font-bold tracking-[0.16em] text-[#fff0ff] uppercase sm:text-2xl"
              style={{
                fontFamily: SPACE_FONT,
                textShadow: '0 0 18px rgba(210,77,255,0.85)',
              }}
            >
              Get my Heart
            </h3>

            <ul
              className="w-full space-y-3 rounded-2xl border border-[#c866ff]/35 bg-[#140424]/80 px-5 py-4 text-left text-sm leading-relaxed text-[#f3d9ff] sm:text-base"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              <li>🎯 You have <strong>13 arrows</strong> to hit <strong>9 hearts</strong>.</li>
              <li>🏹 <strong>Drag &amp; release</strong> to aim and shoot.</li>
              <li>🔢 First <strong>8 hits</strong> each show <strong>one secret digit</strong>.</li>
              <li>💡 The <strong>9th hit</strong> unlocks the <strong>final hint</strong>!</li>
            </ul>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playButtonSoft()
                  setView('lock')
                }}
                className="rounded-full border border-[#b458e6]/60 bg-[#1a052b]/85 px-6 py-2.5 text-xs font-bold tracking-[0.12em] text-[#e8bfff] uppercase transition hover:bg-[#2d0947] sm:text-sm"
                style={{ fontFamily: SPACE_FONT }}
              >
                ← Back
              </button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  playButtonSoft()
                  setView('game')
                }}
                className="pink-gloss-btn px-8 py-2.5 text-xs sm:px-9 sm:py-3 sm:text-sm"
              >
                <span className="relative z-10">Start Game</span>
              </motion.button>
            </div>
          </motion.div>
        )}

        {view === 'game' && (
          <GetMyHeartGame
            key="heart-game"
            onBackToLock={() => setView('lock')}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
