import { motion } from 'framer-motion'
import { playButtonSoft } from '../lib/audio'

/**
 * Consistent bottom-center step-by-step navigation pill.
 * Always sits in its own dedicated bottom safe zone while active overlays
 * shift upward via `flowMode` padding so zero buttons ever overlap.
 */
export default function FlowMoveButton({ label, onClick }) {
  if (!label || !onClick) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-[60] flex items-center justify-center px-4 sm:bottom-4">
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => {
          playButtonSoft()
          onClick()
        }}
        className="pink-gloss-btn pointer-events-auto whitespace-nowrap px-6 py-2 text-xs sm:px-8 sm:py-2.5 sm:text-sm"
      >
        <span className="relative z-10">{label}</span>
      </motion.button>
    </div>
  )
}
