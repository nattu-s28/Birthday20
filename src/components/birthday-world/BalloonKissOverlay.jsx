import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const BURST_EMOJIS = ['💋', '😘', '❤️', '💖', '✨', '💕']

export default function BalloonKissOverlay({ kissEvent, onDone }) {
  useEffect(() => {
    if (!kissEvent) return undefined
    const timer = setTimeout(() => onDone?.(kissEvent.id), 2350)
    return () => clearTimeout(timer)
  }, [kissEvent, onDone])

  const sparks = useMemo(() => {
    if (!kissEvent) return []
    return Array.from({ length: 18 }, (_, i) => {
      const angle = (i / 18) * Math.PI * 2 + (i % 2) * 0.14
      const dist = 120 + (i % 4) * 65
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        rot: (i % 2 ? 1 : -1) * (18 + (i % 5) * 14),
        emoji: BURST_EMOJIS[i % BURST_EMOJIS.length],
        size: 1.5 + (i % 3) * 0.55,
      }
    })
  }, [kissEvent])

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <AnimatePresence>
        {kissEvent && (
          <motion.div
            key={kissEvent.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="relative flex flex-col items-center justify-center"
          >
            {/* Fast zooming giant kiss emoji that blasts open near the screen! */}
            <motion.div
              initial={{ scale: 0.2, y: 120, opacity: 0.9 }}
              animate={{
                scale: [0.2, 2.35, 3.1, 0],
                y: [120, -10, -18, -30],
                rotate: [-12, 8, -4, 12],
                opacity: [0.95, 1, 1, 0],
              }}
              transition={{
                duration: 0.85,
                times: [0, 0.34, 0.62, 1],
                ease: 'easeOut',
              }}
              className="select-none text-7xl will-change-transform sm:text-8xl"
              style={{ textShadow: '0 0 24px rgba(255, 78, 136, 0.85)' }}
              aria-hidden="true"
            >
              💋
            </motion.div>

            {/* Radial kiss & heart blast around the screen */}
            {sparks.map((s, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                animate={{
                  x: s.x,
                  y: s.y,
                  scale: [0.2, s.size, s.size * 0.8],
                  rotate: s.rot,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  delay: 0.32,
                  duration: 1.25,
                  times: [0, 0.22, 0.65, 1],
                  ease: 'easeOut',
                }}
                className="absolute select-none text-2xl sm:text-3xl"
                aria-hidden="true"
              >
                {s.emoji}
              </motion.span>
            ))}

            {/* Glowing "Ummmmmmmmmaaaaaaaaa" blast text */}
            <motion.p
              initial={{ scale: 0.4, opacity: 0, y: 20 }}
              animate={{
                scale: [0.4, 1.12, 1.0, 1.05],
                opacity: [0, 1, 1, 0],
                y: [20, 0, -6, -24],
              }}
              transition={{
                delay: 0.3,
                duration: 1.95,
                times: [0, 0.22, 0.72, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute whitespace-nowrap px-4 text-center text-4xl sm:text-6xl md:text-7xl"
              style={{
                fontFamily: '"Quiska", "Emilys Candy", Georgia, serif',
                color: '#fff4f7',
                textShadow:
                  '0 0 18px rgba(255, 72, 132, 0.95), 0 0 42px rgba(255, 130, 180, 0.85), 0 4px 18px rgba(0, 0, 0, 0.5)',
              }}
            >
              Ummmmmmmmmaaaaaaaaa
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
