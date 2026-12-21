import { AnimatePresence, motion } from 'framer-motion'
import { CONFIG } from '../config'

const fade = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } }

export default function Overlay({ phase, wished, onWish, onReplay }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between px-6 text-center">
      <AnimatePresence mode="wait">
        {phase === 'intro' && (
          <motion.div key="intro" {...fade} className="mt-auto mb-[10svh] flex flex-col items-center gap-3 px-3 sm:mb-[14svh] sm:gap-6">
            <h1 className="legible font-display text-2xl tracking-wide text-cream sm:text-5xl">A Little Surprise Awaits...</h1>
            <p className="legible text-sm font-light text-cream/80">Scroll to step inside</p>
            <span className="hint-line block h-12 w-px bg-gold/80" aria-hidden="true" />
          </motion.div>
        )}
        {phase === 'reveal' && (
          <motion.div key="reveal" {...fade} className="mt-[max(2svh,env(safe-area-inset-top))] max-w-xl px-3 sm:mt-[7svh]">
            <h2 className="legible font-display text-3xl leading-tight tracking-[0.08em] text-cream sm:text-6xl">HAPPY BIRTHDAY!</h2>
            <p className="legible mt-3 font-display text-xl text-blush sm:text-2xl">{CONFIG.name}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'reveal' && (
          <motion.div key="foot" {...fade} transition={{ ...fade.transition, delay: 0.6 }} className="reveal-message pointer-events-auto mb-[max(3svh,env(safe-area-inset-bottom))] flex max-w-md flex-col items-center gap-3 px-4 sm:mb-[6svh] sm:gap-5">
            <p className="legible text-sm font-light leading-relaxed text-cream sm:text-lg">{wished ? CONFIG.wishMessage : CONFIG.message}</p>
            {!wished ? (
              <button onClick={onWish} className="rounded-full bg-cream px-8 py-3 text-base font-medium text-cocoa shadow-[0_0_40px_rgba(217,176,106,0.45)] transition-transform duration-300 hover:scale-105 active:scale-95">
                Make a wish
              </button>
            ) : (
              <button onClick={onReplay} className="rounded-full border border-gold/70 px-6 py-2.5 text-sm text-cream transition-colors hover:bg-gold/15">
                Watch the walk again
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
