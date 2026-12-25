import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { KEY_GUARANTEE_INTERVAL } from './spinWheelData'
import { playButtonSoft } from '../../lib/audio'

function ScrapbookRibbonBow() {
  return (
    <svg className="pointer-events-none absolute -top-5 left-1/2 z-20 w-24 -translate-x-1/2 drop-shadow-md" viewBox="0 0 116 74" aria-hidden="true">
      <path d="M58 34 30 68 48 60 58 72 68 60 86 68Z" fill="#e58ca6" stroke="#b95674" strokeWidth="2" />
      <path d="M56 32C34 18 14 4 12 22c-2 18 24 22 44 14Z" fill="#f7b6ca" stroke="#b95674" strokeWidth="2" />
      <path d="M60 32c22-14 42-28 44-10 2 18-24 22-44 14Z" fill="#f49fb9" stroke="#b95674" strokeWidth="2" />
      <circle cx="58" cy="34" r="8" fill="#d46c8a" stroke="#a64865" strokeWidth="2" />
    </svg>
  )
}

function ConfettiShower() {
  const pieces = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    left: `${(i * 4.2) % 100}%`,
    delay: `${((i % 8) * 0.25).toFixed(2)}s`,
    duration: `${(2.8 + (i % 4) * 0.45).toFixed(2)}s`,
    color: ['#ff8eb8', '#ffd875', '#fff4f7', '#e6b856', '#f7b2ca'][i % 5],
    drift: `${(i % 2 ? 1 : -1) * (16 + (i % 4) * 14)}px`,
    rotate: `${(i % 2 ? 1 : -1) * (180 + (i % 3) * 120)}deg`,
    isHeart: i % 5 === 0,
  })), [])

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-0 select-none"
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.duration,
            '--drift': p.drift,
            '--rot': p.rotate,
            color: p.color,
            fontSize: p.isHeart ? '18px' : undefined,
            width: p.isHeart ? undefined : '10px',
            height: p.isHeart ? undefined : '14px',
            borderRadius: p.isHeart ? undefined : '2px',
            backgroundColor: p.isHeart ? undefined : p.color,
          }}
        >
          {p.isHeart ? '💗' : ''}
        </span>
      ))}
    </div>
  )
}

export default function SpinWheelOverlay({
  wheelPhase, // 'idle' | 'intro' | 'ready' | 'spinning' | 'popup' | 'celebration'
  spinsUsed,
  collectedCount,
  recentRewards,
  hasKey,
  currentWin,
  onStartSpinGame,
  onSpin,
  onCollectReward,
  onContinueJourney,
}) {
  if (wheelPhase === 'idle') return null

  const spinsUntilGuaranteedKey = hasKey
    ? 0
    : KEY_GUARANTEE_INTERVAL - (spinsUsed % KEY_GUARANTEE_INTERVAL)

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-4 sm:p-6">
      {/* Desktop right-side / Mobile top compact Status & Reward Board */}
      {(wheelPhase === 'ready' || wheelPhase === 'spinning' || wheelPhase === 'popup') && (
        <motion.aside
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          className="pointer-events-auto mx-auto flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-[#f2c87a]/85 bg-[#200e1c]/92 p-3.5 text-[#fff8fb] shadow-[0_14px_40px_rgba(0,0,0,0.5)] lg:fixed lg:right-6 lg:top-1/2 lg:mx-0 lg:w-64 lg:-translate-y-1/2 lg:p-5"
          style={{ fontFamily: '"Courier Prime", monospace' }}
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-2 text-xs">
            <span className="font-bold tracking-wider text-[#ffd882] uppercase">Door Key Quest</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${hasKey ? 'bg-[#ffd875]/30 text-[#ffe699]' : 'bg-white/10 text-[#ffcee0]'}`}>
              {hasKey ? '🔑 Found!' : '🔒 Locked'}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#ffdce8]">
            <span>Spins: <strong>{spinsUsed}</strong></span>
            <span>Gifts: <strong>{collectedCount}</strong></span>
          </div>

          {!hasKey && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[#ffe8b5]">
                <span>{spinsUsed < 10 ? 'Warm-up spins' : 'Key guaranteed in'}</span>
                <strong>
                  {spinsUsed < 10
                    ? `${spinsUsed} / 10`
                    : `${spinsUntilGuaranteedKey} spin${spinsUntilGuaranteedKey === 1 ? '' : 's'}`}
                </strong>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ff96bc] via-[#ffd875] to-[#ff96bc] transition-all duration-300"
                  style={{ width: `${(((spinsUsed % KEY_GUARANTEE_INTERVAL) / KEY_GUARANTEE_INTERVAL) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Last 3 collected gifts strip */}
          <div className="grid grid-cols-3 gap-2 pt-1 lg:grid-cols-1">
            {Array.from({ length: 3 }, (_, slotIdx) => {
              const item = recentRewards[slotIdx]
              return (
                <div
                  key={slotIdx}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-center transition lg:flex-row lg:gap-2.5 lg:px-3 lg:text-left ${
                    item
                      ? 'border-[#f2c87a]/80 bg-[#fff2f6]/15 text-[#fff6f9]'
                      : 'border-dashed border-white/25 bg-white/5 text-white/40'
                  }`}
                >
                  <span className="text-xl leading-none">{item ? item.icon : '✨'}</span>
                  <span className="truncate text-[10px] leading-tight font-bold lg:text-xs">
                    {item ? item.shortLabel : `Gift ${slotIdx + 1}`}
                  </span>
                </div>
              )
            })}
          </div>
        </motion.aside>
      )}

      <AnimatePresence mode="wait">
        {/* 1. INTRODUCTION SCREEN */}
        {wheelPhase === 'intro' && (
          <motion.div
            key="wheel-intro"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-auto m-auto flex w-[min(92vw,520px)] flex-col items-center gap-5 rounded-3xl border-2 border-[#f2c87a]/80 bg-gradient-to-b from-[#fff5f8]/95 via-[#fffaf5]/92 to-[#fce7ef]/95 p-6 text-center text-[#3d1c29] shadow-[0_24px_80px_rgba(0,0,0,0.52)] backdrop-blur-md sm:p-8"
          >
            <p
              className="text-3xl text-[#b63c65] sm:text-4xl"
              style={{ fontFamily: '"Great Vibes", cursive' }}
            >
              Magical Birthday Wheel
            </p>
            <p
              className="text-sm leading-relaxed font-bold sm:text-base"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              &ldquo;Aiyoooo, Thangameee! A little surprise is waiting for you. Land on the <strong>Key to the Door 🔑</strong> to unlock the Celebration World!&rdquo;
            </p>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                onStartSpinGame?.()
              }}
              className="pink-gloss-btn px-10 py-3.5 text-base sm:px-12 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">LET&apos;S SPIN</span>
            </motion.button>
          </motion.div>
        )}

        {/* 2. BOTTOM SPIN BUTTON */}
        {(wheelPhase === 'ready' || wheelPhase === 'spinning') && (
          <motion.div
            key="spin-cta"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-auto mx-auto mt-auto mb-1 flex flex-col items-center gap-2"
          >
            <motion.button
              type="button"
              disabled={wheelPhase === 'spinning'}
              whileHover={wheelPhase === 'ready' ? { scale: 1.05 } : undefined}
              whileTap={wheelPhase === 'ready' ? { scale: 0.95 } : undefined}
              onClick={() => {
                playButtonSoft()
                onSpin?.()
              }}
              className="pink-gloss-btn px-12 py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60 sm:px-14 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">
                {wheelPhase === 'spinning' ? 'SPINNING...' : 'SPIN'}
              </span>
            </motion.button>
          </motion.div>
        )}

        {/* 3. VINTAGE CREAM SCRAPBOOK REWARD POPUP (with real dynamic data!) */}
        {wheelPhase === 'popup' && currentWin && (
          <motion.div
            key={`win-${currentWin.id}-${spinsUsed}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#140912]/76 p-4"
          >
            <motion.article
              initial={{ scale: 0.78, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.88, opacity: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex max-h-[90svh] w-[min(92vw,460px)] flex-col items-center gap-2.5 overflow-y-auto rounded-2xl border-[3px] border-[#d9ab4d] p-6 text-center text-[#3e241b] shadow-[0_26px_90px_rgba(0,0,0,0.62)] sm:p-7"
              style={{
                background: 'radial-gradient(ellipse at 50% 35%, #fffaf0 0%, #f5e5c8 68%, #ebd2a7 100%)',
                boxShadow: '0 26px 90px rgba(0,0,0,0.62), inset 0 0 26px rgba(176, 126, 62, 0.22)',
              }}
            >
              <ScrapbookRibbonBow />

              <span className="pointer-events-none absolute left-4 top-6 text-lg opacity-70" aria-hidden="true">💗</span>
              <span className="pointer-events-none absolute right-4 top-8 text-sm opacity-70" aria-hidden="true">✨</span>

              <p
                className="mt-2 text-xs font-bold tracking-[0.26em] text-[#a53b60] uppercase"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                {currentWin.isKey ? 'JACKPOT! YOU FOUND IT!' : 'YOU WON!'}
              </p>

              {/* Show animated emoji reward icon only (no memory images) */}
              <motion.span
                initial={{ scale: 0.4, rotate: -15 }}
                animate={{ scale: [0.4, 1.25, 1], rotate: 0 }}
                transition={{ duration: 0.5 }}
                className="my-2 text-7xl sm:text-8xl"
                aria-hidden="true"
              >
                {currentWin.icon}
              </motion.span>

              <h3
                className="text-2xl text-[#8d2c4d] sm:text-3xl"
                style={{ fontFamily: '"Great Vibes", cursive' }}
              >
                {currentWin.name}
              </h3>

              {currentWin.highlightText && (
                <p
                  className="rounded-full border border-[#d9a84f]/70 bg-[#fff5d9] px-4 py-1 text-lg text-[#9c2f55] sm:text-xl"
                  style={{ fontFamily: '"Great Vibes", cursive' }}
                >
                  {currentWin.highlightText}
                </p>
              )}

              <p
                className="max-w-[34ch] text-xs leading-relaxed text-[#4f3023] sm:text-sm"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                {currentWin.message}
              </p>

              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  playButtonSoft()
                  onCollectReward?.()
                }}
                className="pink-gloss-btn mt-2 px-8 py-3 text-sm sm:px-10 sm:py-3.5 sm:text-base"
              >
                <span className="relative z-10">
                  {currentWin.isKey ? 'UNLOCK THE DOOR 🔑' : currentWin.isExtraSpin ? 'SPIN AGAIN!' : 'COLLECT & SPIN AGAIN'}
                </span>
              </motion.button>
            </motion.article>
          </motion.div>
        )}

        {/* 4. FULL-SCREEN FINAL CELEBRATION (only after winning Key to the Door!) */}
        {wheelPhase === 'celebration' && (
          <motion.div
            key="wheel-celebration"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#2f1428]/95 via-[#421933]/94 to-[#1f0d1b]/97 p-5 text-center"
          >
            <ConfettiShower />
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex w-[min(92vw,560px)] flex-col items-center gap-5 rounded-3xl border-2 border-[#f2c87a]/85 bg-gradient-to-b from-[#fff5f8]/95 to-[#fde6ef]/95 p-7 text-[#3d1c29] shadow-[0_30px_100px_rgba(255,130,178,0.35)] sm:p-10"
            >
              <span className="text-5xl">🔑</span>
              <p
                className="text-base leading-relaxed font-bold sm:text-lg"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                Every spin brought you a little surprise, but you are my biggest gift.
              </p>
              <p
                className="text-3xl text-[#b63c65] sm:text-5xl"
                style={{ fontFamily: '"Great Vibes", cursive' }}
              >
                Happy Birthday, En Uyire! ❤️
              </p>
              <p
                className="text-xs text-[#703349]"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                You collected {collectedCount} sweet surprise{collectedCount === 1 ? '' : 's'} in {spinsUsed} spin{spinsUsed === 1 ? '' : 's'}!
              </p>
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  playButtonSoft()
                  onContinueJourney?.()
                }}
                className="pink-gloss-btn mt-2 px-9 py-3.5 text-sm sm:px-11 sm:py-4 sm:text-base"
              >
                <span className="relative z-10">Enter the Celebration Area</span>
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
