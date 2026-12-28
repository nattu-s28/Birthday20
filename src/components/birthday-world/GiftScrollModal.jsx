import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

function ScrollRoller({ side }) {
  const isLeft = side === 'left'
  return (
    <div
      aria-hidden="true"
      className="relative z-10 flex h-[min(46svh,300px)] w-11 shrink-0 flex-col items-center justify-between sm:w-14"
    >
      {/* Top wooden/rolled cap */}
      <div className="h-4 w-7 rounded-t-full border border-[#5a3b1b] bg-gradient-to-r from-[#5a3b1b] via-[#c79958] to-[#4e3317] shadow-md sm:h-5 sm:w-9" />
      {/* Rolled parchment cylinder */}
      <div
        className="relative flex-1 w-full rounded-[6px] border-y border-[#6e4b23]"
        style={{
          background: isLeft
            ? 'linear-gradient(90deg, #5e3d1a 0%, #c89f5c 24%, #f4dfa8 48%, #d4ab68 74%, #6a461f 100%)'
            : 'linear-gradient(90deg, #6a461f 0%, #d4ab68 26%, #f4dfa8 52%, #c89f5c 76%, #5e3d1a 100%)',
          boxShadow: isLeft
            ? '6px 0 18px rgba(48, 28, 10, 0.45), inset -3px 0 6px rgba(90, 56, 20, 0.35)'
            : '-6px 0 18px rgba(48, 28, 10, 0.45), inset 3px 0 6px rgba(90, 56, 20, 0.35)',
        }}
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background: 'repeating-linear-gradient(180deg, transparent 0 14px, rgba(94, 60, 24, 0.45) 14px 15px)',
          }}
        />
      </div>
      {/* Bottom cap */}
      <div className="h-4 w-7 rounded-b-full border border-[#5a3b1b] bg-gradient-to-r from-[#4e3317] via-[#c79958] to-[#5a3b1b] shadow-md sm:h-5 sm:w-9" />
    </div>
  )
}

export default function GiftScrollModal({ gift, onClose }) {
  useEffect(() => {
    if (!gift) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [gift, onClose])

  return (
    <AnimatePresence>
      {gift && (
        <motion.div
          key={gift.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center px-3 py-6"
          role="presentation"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-[#0b0706]/[0.86] sm:bg-[#0b0706]/[0.78] sm:backdrop-blur-[3px]" />

          <motion.div
            initial={{ scaleX: 0.14, opacity: 0.2 }}
            animate={{ scaleX: 1, opacity: 1 }}
            exit={{ scaleX: 0.14, opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex w-[min(94vw,680px)] items-center justify-center origin-center"
            role="dialog"
            aria-modal="true"
            aria-label={`${gift.label} gift message`}
            onClick={(e) => e.stopPropagation()}
          >
            <ScrollRoller side="left" />

            {/* Aged parchment scroll center */}
            <div
              className="relative flex min-h-[min(36svh,240px)] flex-1 flex-col items-center justify-center px-6 py-8 text-center sm:px-10 sm:py-10"
              style={{
                background: `
                  radial-gradient(ellipse at 50% 48%, #fbf0c8 0%, #f1d99d 52%, #cda25f 86%, #8e612b 100%)
                `,
                borderTop: '3px solid #754e22',
                borderBottom: '3px solid #754e22',
                boxShadow:
                  'inset 0 18px 26px rgba(92, 56, 20, 0.36), inset 0 -18px 26px rgba(92, 56, 20, 0.36), inset 16px 0 24px rgba(84, 52, 18, 0.32), inset -16px 0 24px rgba(84, 52, 18, 0.32), 0 22px 58px rgba(0, 0, 0, 0.65)',
              }}
            >
              {/* Subtle parchment fiber texture */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(4deg, rgba(96, 62, 24, 0.14) 0 1px, transparent 1px 6px), repeating-linear-gradient(-3deg, rgba(120, 82, 34, 0.09) 0 1px, transparent 1px 8px)',
                }}
              />

              <button
                type="button"
                onClick={onClose}
                aria-label="Close gift message"
                className="absolute right-2.5 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#7c5527]/70 bg-[#f6e2ae]/85 text-lg leading-none text-[#3d2511] shadow transition hover:scale-105 hover:bg-[#fff0c9]"
              >
                ×
              </button>

              <p
                className="relative z-10 mb-3 text-[11px] tracking-[0.22em] text-[#6d4822] uppercase sm:text-xs"
                style={{ fontFamily: '"Special Elite", "Courier New", monospace' }}
              >
                {gift.label}
              </p>

              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.24, duration: 0.45 }}
                className="relative z-10 max-w-[30ch] text-lg leading-relaxed text-[#2b190b] sm:text-2xl"
                style={{
                  fontFamily: '"Special Elite", "Courier New", monospace',
                  textShadow: '0 1px 0 rgba(255, 245, 215, 0.5)',
                }}
              >
                “{gift.message}”
              </motion.p>
              <p
                className="relative z-10 mt-4 text-[10px] tracking-widest text-[#6d4822]/80 uppercase"
                style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
              >
                Modified
              </p>
            </div>

            <ScrollRoller side="right" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
