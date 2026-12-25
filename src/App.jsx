import { useCallback, useEffect, useRef, useState } from 'react'
import Overlay from './components/Overlay'
import MusicToggle from './components/MusicToggle'
import Fallback from './components/Fallback'
import ErrorBoundary from './components/ErrorBoundary'
import Scene from './components/Scene'
import CameraControls from './components/CameraControls'
import MemoryCard from './components/memory-gallery/MemoryCard'
import { MEMORY_GALLERY } from './components/memory-gallery/memoryGalleryData'
import { scrollState } from './lib/scrollState'
import { hasWebGL, isMobile } from './lib/utils'
import { setMusic, chime } from './lib/audio'

export default function App() {
  const [webgl] = useState(hasWebGL)
  const [mobile, setMobile] = useState(isMobile())
  const [phase, setPhase] = useState('intro')
  const [wished, setWished] = useState(false)
  const [music, setMusicOn] = useState(false)
  const [selectedFrameId, setSelectedFrameId] = useState(null)
  const lastPhase = useRef('intro')
  const selectedFrame = MEMORY_GALLERY.find((frame) => frame.id === selectedFrameId) ?? null

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px), (pointer: coarse)')
    const update = () => setMobile(media.matches)
    media.addEventListener?.('change', update)
    window.addEventListener('orientationchange', update)
    return () => {
      media.removeEventListener?.('change', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  useEffect(() => () => {
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = false
  }, [])

  useEffect(() => () => setMusic(false), [])

  const handleProgress = useCallback((_, nextPhase) => {
    if (nextPhase === lastPhase.current) return
    lastPhase.current = nextPhase
    setPhase(nextPhase)
    if (nextPhase === 'reveal') chime()
  }, [])

  const openMemory = useCallback((frame) => {
    scrollState.movementDirection = 0
    scrollState.movementVelocity = 0
    scrollState.isMemoryOpen = true
    setSelectedFrameId(frame.id)
  }, [])

  const closeMemory = useCallback(() => {
    scrollState.isMemoryOpen = false
    setSelectedFrameId(null)
  }, [])

  const toggleMusic = async () => {
    const next = !music
    setMusicOn(next)
    await setMusic(next)
  }

  if (!webgl) return <Fallback />

  return (
    <main>
      <section className="relative h-[100svh] min-h-[320px] w-full overflow-hidden bg-cocoa">
        <ErrorBoundary>
          <Scene
            wished={wished}
            mobile={mobile}
            selectedFrameId={selectedFrameId}
            onFrameSelect={openMemory}
            onProgress={handleProgress}
          />
        </ErrorBoundary>
        <Overlay phase={phase} wished={wished} onWish={() => setWished(true)} />
        <MusicToggle on={music} onToggle={toggleMusic} />
        <CameraControls disabled={Boolean(selectedFrame)} />
        <MemoryCard frame={selectedFrame} onClose={closeMemory} />
      </section>
    </main>
  )
}
