import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import Overlay from './components/Overlay'
import MusicToggle from './components/MusicToggle'
import Fallback from './components/Fallback'
import ErrorBoundary from './components/ErrorBoundary'
import { scrollState } from './lib/scrollState'
import { hasWebGL, isMobile } from './lib/utils'
import { setMusic, chime } from './lib/audio'

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin)
ScrollTrigger.config({ ignoreMobileResize: false })

// The 3D bundle is loaded lazily so the first paint is instant.
const Scene = lazy(() => import('./components/Scene'))

export default function App() {
  const webgl = useRef(hasWebGL()).current
  const [mobile, setMobile] = useState(isMobile())
  const stage = useRef(null)
  const [phase, setPhase] = useState('intro')
  const [wished, setWished] = useState(false)
  const [music, setMusicOn] = useState(false)
  const lastPhase = useRef('intro')

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px), (pointer: coarse)')
    const update = () => setMobile(media.matches)
    media.addEventListener?.('change', update)
    window.addEventListener('orientationchange', update)
    let resizeTimer
    const refresh = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => ScrollTrigger.refresh(), 120)
    }
    window.addEventListener('resize', refresh)
    return () => {
      media.removeEventListener?.('change', update)
      window.removeEventListener('orientationchange', update)
      window.removeEventListener('resize', refresh)
      clearTimeout(resizeTimer)
    }
  }, [])

  useLayoutEffect(() => {
    if (!webgl) return
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: stage.current,
        start: 'top top',
        end: mobile ? '+=450%' : '+=600%',
        pin: true,
        scrub: true,
        onUpdate: (self) => {
          scrollState.progress = self.progress
          const next = self.progress < 0.08 ? 'intro' : self.progress > 0.94 ? 'reveal' : 'travel'
          if (next !== lastPhase.current) {
            lastPhase.current = next
            setPhase(next)
            if (next === 'reveal') chime()
          }
        },
      })
    }, stage)
    return () => ctx.revert()
  }, [webgl, mobile])

  useEffect(() => () => setMusic(false), [])

  const toggleMusic = async () => {
    const next = !music
    setMusicOn(next)
    await setMusic(next)
  }
  const replay = () => {
    setWished(false)
    gsap.to(window, { scrollTo: 0, duration: 4, ease: 'power2.inOut' })
  }

  if (!webgl) return <Fallback />

  return (
    <main>
      <section ref={stage} className="relative h-[100svh] min-h-[320px] w-full overflow-hidden bg-cocoa">
        <ErrorBoundary>
          <Suspense fallback={<div className="flex h-full items-center justify-center font-display text-2xl text-cream/80">Opening the doors...</div>}>
            <Scene wished={wished} mobile={mobile} />
          </Suspense>
        </ErrorBoundary>
        <Overlay phase={phase} wished={wished} onWish={() => setWished(true)} onReplay={replay} />
        <MusicToggle on={music} onToggle={toggleMusic} />
      </section>
    </main>
  )
}
