import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft, playKeyReveal } from '../../lib/audio'
import { verifyLetterPassword } from '../../lib/secrets'

export default function LoveLetterModal({ open, onClose }) {
  const [unlocked, setUnlocked] = useState(false)
  const [inputPw, setInputPw] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'error'

  useEffect(() => {
    if (!open) {
      // Strictly re-lock the letter every time it closes so only the password can open it
      setUnlocked(false)
      setInputPw('')
      setStatus('idle')
      return undefined
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const handleUnlockSubmit = (e) => {
    e?.preventDefault?.()
    playButtonSoft()
    if (verifyLetterPassword(inputPw.trim())) {
      playKeyReveal()
      setUnlocked(true)
      setStatus('idle')
    } else {
      setStatus('error')
      window.setTimeout(() => setStatus('idle'), 900)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="love-letter-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6"
          role="presentation"
          onClick={onClose}
        >
          {/* Valid Tailwind v3 opacity — avoids WebGL framebuffer blur stall on mobile */}
          <div className="absolute inset-0 bg-[#12070d]/[0.86] sm:bg-[#12070d]/[0.76] sm:backdrop-blur-[3px]" />

          <motion.article
            initial={{ opacity: 0, scaleY: 0.25, y: 24 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[88svh] w-[min(94vw,600px)] flex-col items-center overflow-y-auto rounded-2xl border-2 border-[#d9aa52] px-6 py-8 text-center text-[#3c1b28] shadow-[0_28px_90px_rgba(0,0,0,0.68)] will-change-transform sm:px-9 sm:py-10"
            style={{
              background: 'radial-gradient(ellipse at 50% 25%, #fffdf8 0%, #fff2df 56%, #f3dbbd 100%)',
              boxShadow: '0 28px 90px rgba(0,0,0,0.68), inset 0 0 34px rgba(186,128,68,0.18)',
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Love Letter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Wax seal heart crest */}
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#f2c87a] text-xl shadow-md"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #e6456e 0%, #a81c40 65%, #730d29 100%)',
              }}
              aria-hidden="true"
            >
              {unlocked ? '💗' : '🔒'}
            </div>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close love letter"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-[#a87842]/60 bg-[#fff5df] text-xl leading-none text-[#583321] shadow transition hover:scale-105"
            >
              ×
            </button>

            <p
              className="mb-3 text-[clamp(1.6rem,4.8vw,2.4rem)] leading-tight text-[#a52850]"
              style={{
                fontFamily: '"Quiska", "Emilys Candy", Georgia, serif',
                textShadow: '0 1px 0 rgba(255,255,255,0.8)',
              }}
            >
              {unlocked ? 'Happiest Birthday Ammuuuuuuu' : 'Sealed Love Letter'}
            </p>

            <div className="mb-5 h-px w-2/3 bg-gradient-to-r from-transparent via-[#c98f3f] to-transparent" />

            {!unlocked ? (
              <form onSubmit={handleUnlockSubmit} className="flex w-full max-w-xs flex-col items-center gap-3">
                <p
                  className="text-xs font-bold tracking-[0.14em] text-[#9c284e] uppercase"
                  style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
                >
                  🔒 Locked — Password Required
                </p>
                <p
                  className="text-xs leading-relaxed text-[#5c3024] sm:text-sm"
                  style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
                >
                  Cut the birthday cake and read the wishes to unlock this letter!
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={inputPw}
                  onChange={(e) => {
                    setInputPw(e.target.value.replace(/\D/g, '').slice(0, 12))
                    if (status === 'error') setStatus('idle')
                  }}
                  placeholder="Enter Letter Password"
                  className={`w-full rounded-full border-2 bg-[#fffaf0] px-4 py-2.5 text-center text-base font-bold tracking-[0.22em] text-[#3c1b28] outline-none transition ${
                    status === 'error'
                      ? 'border-[#d63664] shadow-[0_0_12px_rgba(214,54,100,0.45)]'
                      : 'border-[#d4a34c] focus:border-[#b52d5a]'
                  }`}
                  style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
                />
                {status === 'error' && (
                  <p
                    className="text-xs font-bold text-[#c22552]"
                    style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
                  >
                    Wrong password — check the cake wish screen!
                  </p>
                )}
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  className="pink-gloss-btn mt-1 px-8 py-2.5 text-sm sm:text-base"
                >
                  <span className="relative z-10">Open Letter 💌</span>
                </motion.button>
              </form>
            ) : (
              <div
                className="w-full space-y-4 text-left text-sm leading-relaxed text-[#46251d] sm:text-[15px]"
                style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
              >
                <p>Wish you Many Most Happiest Birthdayy Thangameeee❤️</p>
                <p>
                  Un Pakkathula Onum Thriyatha Maari Okanthurukenee Nanthan Edha Eluthiruken Diii Enaku Paper Pena la Eluthanum nu Aasaithan Ana Unnala Adha Vituku Eduthutu Poga Mudiyatheee..Adhan Endha E-Letter. Amuuuuuuu Nan Epo Un Pakkathula Iruken Romba Nimathiyaaaa Iruken Eptiyeeee Enna Irukiii Pidichuteee Padi Mahhh
                </p>
                <p>
                  Namma Life la Evolo Kastam Vanthuruchu nu Namaku Thrium Ini Vara Porathu Namaku Thriyathu Ellathaum Edheee Maari Kadanthu Varuvom Mahh....Unnala Adhu Seiya Mudiyala Edhu Mudiyalanu Feel Pannatha Diii.Ellamee Mudium Unnala Oru Nall. Paaru Nee Epo Evolo Risk Eduthu En Pakkathula Irukaa Thangameeeeee Endha Maari Life Long Irukanum Diii.....Unnoda Oru Oru Porantha Nallaium Edhee Maari Happiyaaa Nimathiyaa Kondadanum Diii Thangameeeeee.....Epo Un Pakkathula Iruka Maari Epoumee Irukanum Diii.
                </p>
                <p>
                  Nan Kovathula Enanamooo Pesiren....Ila ila Valila Enanamoo Pesiren Ennala Adhuku kovam nu Per Kuduthuren Ennala Edaum Control Panna Mudiyala Dii Adhunallla Edhu Vara Kudutha Valikum Inimel Kuduka Pora Valikum Ennaya Mannichuru Diii...
                </p>
                <p>
                  Romba Nimathiya Iruken Mah Epooo Aptiyaa Enna Paaru dii En Mogathula Evolo Happiness Irukunu Adhuku Kaaranam Nee Mattum than dii Ammmmmuuuu
                </p>
                <p>
                  Vituku Thriyama Inaiku Veliya Vanthurukom Ana Nalaikee Elaarukum Thiruraa Maari Povom Mahh. Un Bayatha Thookii Oorama Vachurudii Thangamee Epo En Pakkathula Safe a Feel Panriyaa Ilaa Nan Unna Safe a Pathupen dii Endha Feel a Epoumee Marakatha Dii Namma Bayamee Ilama Epoumee Meet Pannalam Diii Ammmmuuuuuu..Sirichutu Sandhosama Irudiii.
                </p>
                <p>
                  Epo En Tholla Sanchukoo Mahh...Mahh Endha Maari Vall Nall Muluka Unna Thanganum Mahh. Enaikummee Nan Unaku Evolo Baaramaaa Irukeneenu Enna Veruthuratha Dii Unaku Sandhosatha Vida Valiya than Adigama Kuduthuruken. Unaku Epoumee Happiness Mattumee Kudukanum nu Nenaikuren Mah Situvation ennaiya Apti Mathiruthu nan Panrathu Edhumee Ego valla Ilama Valiyalaaa Elathukum Ennaya Mannchurudiii Ammmuuuuu
                </p>
                <p>
                  Nimathiyaa Sandhosamaa Epoumee irupom Diii Thangameee...Sirichutee Sandosamaaa Inum Koodi Varusam Valvom Dii Ammuuuuuuu Edhukum Feel Pannatha Diii.
                </p>
                <p className="font-bold text-[#9c284e]">
                  Nan Irunthen..!! Iruken..!! Irupen..!! Dii Thangameeeee♾️
                </p>
                <p className="pt-1 text-center font-bold text-[#9c284e]">
                  Once Again Wish you Most Most Happiest Bday dii Thangameee🦢🧿🌷
                </p>
              </div>
            )}
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
