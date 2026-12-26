import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.24, ease: 'easeOut' },
}

function HeartDecoration({ className }) {
  return (
    <svg className={className} viewBox="0 0 32 30" aria-hidden="true">
      <path
        d="M16 27 4.7 16.4C-2 9.9 7.3 1.2 14 7l2 1.8L18 7c6.7-5.8 16 2.9 9.3 9.4L16 27Z"
        fill="#e69a9e"
        fillOpacity="0.55"
        stroke="#b65d68"
        strokeWidth="1.5"
      />
    </svg>
  )
}

function RibbonBow() {
  return (
    <svg className="memory-card-ribbon" viewBox="0 0 116 116" aria-hidden="true">
      <path d="M57 54 28 107 49 98 62 111 70 58" fill="#d98790" stroke="#b76570" strokeWidth="2" />
      <path d="M64 54 91 103 72 97 60 111 53 58" fill="#edabb0" stroke="#bd737d" strokeWidth="2" />
      <path d="M59 54C36 44 24 21 34 12c12-10 26 15 27 38M61 54c20-17 42-22 46-9 4 14-22 18-45 14" fill="#f3b9bd" stroke="#bd737d" strokeWidth="2" />
      <path d="M56 48c-12 0-17 17-5 20 9 2 17-8 12-16M64 48c13-2 19 14 8 19-8 4-17-4-13-14" fill="#e99ea5" stroke="#b76570" strokeWidth="2" />
      <circle cx="60" cy="55" r="6" fill="#c56f79" />
    </svg>
  )
}

export default function MemoryCard({ frame, onClose }) {
  const closeButton = useRef(null)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
    if (!frame) return undefined

    closeButton.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [frame, onClose])

  const captionAlignment = ['left', 'center', 'right'].includes(frame?.captionAlignment)
    ? frame.captionAlignment
    : 'center'

  return (
    <AnimatePresence>
      {frame && (
        <motion.div
          key={frame.id}
          {...fade}
          className="fixed inset-0 z-40 flex items-center justify-center px-4 py-[max(16px,env(safe-area-inset-top))]"
          role="presentation"
          onClick={onClose}
        >
          <div className="absolute inset-0 bg-[#120b08]/[0.86] sm:bg-[#120b08]/75 sm:backdrop-blur-[3px]" />
          <motion.article
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="memory-card-paper relative z-10 flex h-[min(88svh,780px)] w-[min(90vw,440px)] flex-col will-change-transform"
            role="dialog"
            aria-modal="true"
            aria-label={`Memory ${frame.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              ref={closeButton}
              type="button"
              onClick={onClose}
              aria-label="Close memory"
              className="absolute -right-2 -top-2 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[#8d6448] bg-[#f7ead1] text-2xl leading-none text-[#513a2b] shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              ×
            </button>
            <RibbonBow />
            <HeartDecoration className="memory-card-heart memory-card-heart-top" />
            <HeartDecoration className="memory-card-heart memory-card-heart-bottom" />

            <div className="memory-card-inner flex min-h-0 flex-1 flex-col">
              <div className="memory-card-photo relative min-h-[150px] flex-1 overflow-hidden">
                {frame.image && !imageFailed && (
                  <motion.img
                    key={frame.image}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.22 }}
                    src={frame.image}
                    alt={frame.caption || 'Memory photograph'}
                    decoding="async"
                    onError={() => setImageFailed(true)}
                    className="h-full w-full"
                    style={{
                      objectFit: 'contain',
                      objectPosition: frame.imagePosition || 'center',
                    }}
                  />
                )}
                {imageFailed && (
                  <p role="status" className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-[#725944]">
                    This photo could not be loaded.
                  </p>
                )}
              </div>

              {frame.date && <p className="memory-card-date">{frame.date}</p>}
              {frame.caption && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.06 }}
                  className="memory-card-caption"
                  style={{ textAlign: captionAlignment }}
                >
                  {frame.caption}
                </motion.p>
              )}
              {frame.description && (
                <p className="memory-card-description">{frame.description}</p>
              )}
            </div>
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
