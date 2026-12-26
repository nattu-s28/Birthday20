import { AnimatePresence, motion } from 'framer-motion'

const fade = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } }

export default function Overlay({
  phase,
  showWorldButton,
  doorUnlocked,
  flowMode = false,
  onUnlockDoor,
  onWorldOfYou,
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between px-6 text-center">
      <AnimatePresence mode="wait">
        {phase === 'intro' && (
          <motion.div
            key="intro"
            {...fade}
            className={`pointer-events-auto mt-auto flex flex-col items-center gap-3 px-3 ${
              doorUnlocked
                ? (flowMode ? 'mb-[152px] sm:mb-[164px]' : 'mb-[96px] sm:mb-[112px]')
                : (flowMode ? 'mb-[84px] sm:mb-[96px]' : 'mb-[10svh] sm:mb-[12svh]')
            }`}
          >
            {doorUnlocked ? (
              <p className="rounded-full border border-gold/40 bg-cocoa/75 px-4 py-1.5 text-xs font-light tracking-wide text-cream/95 shadow-lg sm:text-sm">
                Hold ↑ to step inside
              </p>
            ) : (
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={onUnlockDoor}
                className="pink-gloss-btn pointer-events-auto mt-1 px-9 py-3.5 text-sm sm:px-12 sm:py-4 sm:text-base"
              >
                <span className="relative z-10">Unlock the Door</span>
              </motion.button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'reveal' && showWorldButton && (
          <motion.div
            key="world-of-you"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 top-[54%] flex justify-center"
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.045 }}
              whileTap={{ scale: 0.96 }}
              onClick={onWorldOfYou}
              className="pink-gloss-btn pointer-events-auto max-w-[92vw] px-7 py-3.5 text-center text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f07d9b] sm:whitespace-nowrap sm:px-11 sm:py-4 sm:text-base"
            >
              <span className="relative z-10">Unlock the Door</span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}
