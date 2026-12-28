import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft } from '../../lib/audio'

export default function MysteryGameOverlay({
  gamePhase, // 'idle' | 'intro' | 'pick' | 'result' | 'door-unlock' | 'unlocked'
  roundNumber,
  pickedResult, // { isKey, message } | null
  onStartPlay,
  onPickBox,
  onRetryRound,
  onStartDoorUnlock,
  onEnterMemories,
  onReplay,
  flowMode = false,
}) {
  if (gamePhase === 'idle') return null

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-between px-4 pt-6 sm:pt-8 ${
        flowMode ? 'pb-[calc(max(12px,env(safe-area-inset-bottom))+68px)] sm:pb-24' : 'pb-6 sm:pb-8'
      }`}
    >
      {/* Top Round Pill */}
      {(gamePhase === 'pick' || gamePhase === 'result') && (
        <div
          className="pointer-events-auto flex items-center gap-3 rounded-full border border-[#f5c7d7]/75 bg-[#200e1c]/[0.92] px-5 py-2 text-xs text-[#fff8fb] shadow-lg sm:backdrop-blur-md sm:text-sm"
          style={{ fontFamily: '"Courier Prime", monospace' }}
        >
          <span className="font-bold text-[#ffd982]">Round {roundNumber}</span>
          <span className="text-white/30">•</span>
          <span>1 Chance • Find the Key 🔑</span>
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* 1. INTRO SCREEN */}
        {gamePhase === 'intro' && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto my-auto flex w-[min(92vw,520px)] flex-col items-center gap-5 rounded-3xl border border-[#f5c8d8]/85 bg-gradient-to-b from-[#fff7fa]/[0.98] via-[#fffcf8]/[0.97] to-[#fdebf2]/[0.98] p-6 text-center text-[#2c101b] shadow-[0_24px_80px_rgba(0,0,0,0.58)] sm:p-8 sm:backdrop-blur-md"
          >
            <p
              className="text-3xl text-[#b63c65] sm:text-4xl"
              style={{ fontFamily: '"Quiska", "Emilys Candy", Georgia, serif' }}
            >
              5 Mystery Gift Boxes
            </p>
            <div
              className="space-y-3 text-sm leading-relaxed sm:text-base"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              <p className="font-bold">Heyyyy Thangameee! 🥹💗</p>
              <p>There are <strong>5 identical gift boxes</strong> in front of you — and only <strong>1 chance</strong> each round!</p>
              <p>One box hides the <strong>Golden Key 🔑</strong> to unlock the door, and the other 4 say <strong>Try Again</strong>!</p>
              <p className="font-bold text-[#9c2f55]">Pick wisely, my Pretty Girl!</p>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                playButtonSoft()
                onStartPlay?.()
              }}
              className="pink-gloss-btn mt-1 px-10 py-3.5 text-base sm:px-12 sm:py-4 sm:text-lg"
            >
              <span className="relative z-10">LET&apos;S PLAY!</span>
            </motion.button>
            <p className="text-[10px] tracking-widest text-[#7c5264]/75 uppercase" style={{ fontFamily: '"Courier Prime", monospace' }}>
              Modified
            </p>
          </motion.div>
        )}

        {/* 2. PICK 1 OF 5 BOXES HUD (cleanly at bottom so all 5 3D boxes shine!) */}
        {gamePhase === 'pick' && (
          <motion.div
            key="pick"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.3 }}
            className="pointer-events-auto mt-auto flex w-[min(94vw,520px)] flex-col items-center gap-3 rounded-3xl border border-[#f5c8d8]/75 bg-[#200e1c]/[0.94] px-5 py-4 text-center shadow-2xl sm:backdrop-blur-md"
          >
            <p
              className="text-xs font-bold tracking-[0.14em] text-[#ffd9a0] uppercase sm:text-sm"
              style={{ fontFamily: '"Courier Prime", monospace' }}
            >
              Choose 1 Gift Box!
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {[0, 1, 2, 3, 4].map((idx) => (
                <motion.button
                  key={idx}
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    playButtonSoft()
                    onPickBox?.(idx)
                  }}
                  className="pink-gloss-btn px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  <span className="relative z-10">Box {idx + 1}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {/* 3. RESULT CARD (Key found OR Dare message + Try Again!) */}
        {gamePhase === 'result' && pickedResult && (
          <motion.div
            key={`res-${roundNumber}-${pickedResult.isKey ? 'key' : 'dare'}`}
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto mt-auto flex w-[min(92vw,520px)] flex-col items-center gap-3 rounded-3xl border-2 border-[#f2c46d]/85 bg-gradient-to-b from-[#fff7fa]/[0.98] to-[#fde8f0]/[0.98] p-5 text-center text-[#3d1c29] shadow-[0_22px_70px_rgba(0,0,0,0.55)] sm:p-7 sm:backdrop-blur-md"
          >
            {pickedResult.isKey ? (
              <>
                <p className="text-3xl text-[#b63c65] sm:text-4xl" style={{ fontFamily: '"Quiska", "Emilys Candy", Georgia, serif' }}>
                  You Found the Key! 🔑
                </p>
                <p className="text-sm font-bold leading-relaxed sm:text-base" style={{ fontFamily: '"Courier Prime", monospace' }}>
                  Yayyyyy! You found it, Thangameee! 🥹🔑<br />
                  You have successfully discovered the key to our memories!
                </p>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    playButtonSoft()
                    onStartDoorUnlock?.()
                  }}
                  className="pink-gloss-btn mt-1 px-9 py-3 text-sm sm:px-11 sm:py-3.5 sm:text-base"
                >
                  <span className="relative z-10">Unlock Our Door 🔑</span>
                </motion.button>
              </>
            ) : (
              <>
                <p className="text-xs font-bold tracking-[0.2em] text-[#a53b60] uppercase" style={{ fontFamily: '"Courier Prime", monospace' }}>
                  Oops! No Key in This Box! 🤭
                </p>
                <p className="text-2xl text-[#9a284f] sm:text-3xl" style={{ fontFamily: '"Quiska", "Emilys Candy", Georgia, serif' }}>
                  {pickedResult.message}
                </p>
                <p className="text-xs text-[#6e3449]" style={{ fontFamily: '"Courier Prime", monospace' }}>
                  Shuffle the boxes and try again to find the Key!
                </p>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    playButtonSoft()
                    onRetryRound?.()
                  }}
                  className="pink-gloss-btn mt-1 px-9 py-3 text-sm sm:px-11 sm:py-3.5 sm:text-base"
                >
                  <span className="relative z-10">Try Again (Shuffle Boxes)</span>
                </motion.button>
                <p className="text-[10px] tracking-widest text-[#7c5264]/75 uppercase" style={{ fontFamily: '"Courier Prime", monospace' }}>
                  Modified
                </p>
              </>
            )}
          </motion.div>
        )}

        {/* 4. FINAL DOOR UNLOCKED CELEBRATION MESSAGE */}
        {gamePhase === 'unlocked' && (
          <motion.div
            key="unlocked"
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.5 }}
            className="pointer-events-auto my-auto flex w-[min(92vw,520px)] flex-col items-center gap-4 rounded-3xl border-2 border-[#f2c46d]/85 bg-gradient-to-b from-[#fff5f8]/[0.98] to-[#fde8f0]/[0.98] p-6 text-center text-[#3d1c29] shadow-[0_24px_80px_rgba(0,0,0,0.52)] sm:p-7 sm:backdrop-blur-md"
          >
            <p className="text-2xl text-[#b63c65] sm:text-3xl" style={{ fontFamily: '"Quiska", "Emilys Candy", Georgia, serif' }}>
              The Door is Open!
            </p>
            <div className="space-y-2 text-sm font-bold leading-relaxed sm:text-base" style={{ fontFamily: '"Courier Prime", monospace' }}>
              <p>You found the key to my heart, Chellameee! 🩷</p>
              <p className="font-normal text-[#6b3448]">Now come... let&apos;s walk through all our beautiful memories together.</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  playButtonSoft()
                  onEnterMemories?.()
                }}
                className="pink-gloss-btn px-8 py-3 text-sm sm:px-10 sm:py-3.5 sm:text-base"
              >
                <span className="relative z-10">Walk Through Our Memories →</span>
              </motion.button>
              <button
                type="button"
                onClick={() => {
                  playButtonSoft()
                  onReplay?.()
                }}
                className="text-xs font-bold text-[#9c395d] underline underline-offset-4 hover:text-[#6e1f3d]"
                style={{ fontFamily: '"Courier Prime", monospace' }}
              >
                Replay 5-Box Game
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
