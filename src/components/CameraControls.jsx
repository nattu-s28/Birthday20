import { useCallback, useEffect, useRef } from 'react'
import { scrollState } from '../lib/scrollState'

export default function CameraControls({ disabled = false, flowMode = false }) {
  const activePointer = useRef(null)

  const stop = useCallback((event) => {
    if (event?.pointerId !== undefined && activePointer.current !== event.pointerId) return
    activePointer.current = null
    scrollState.movementDirection = 0
  }, [])
  const stopImmediately = useCallback(() => {
    stop()
    scrollState.movementVelocity = 0
  }, [stop])

  const start = useCallback((direction, event) => {
    if (disabled || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    activePointer.current = event.pointerId
    scrollState.movementDirection = direction
  }, [disabled])

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stopImmediately()
    }
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stopImmediately)
    window.addEventListener('blur', stopImmediately)
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (disabled) stopImmediately()

    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stopImmediately)
      window.removeEventListener('blur', stopImmediately)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stopImmediately()
    }
  }, [disabled, stop, stopImmediately])

  const buttonClass = 'flex h-14 w-14 touch-none select-none items-center justify-center rounded-full border border-gold/65 bg-cocoa/85 text-3xl leading-none text-cream shadow-[0_4px_24px_rgba(0,0,0,0.38)] transition duration-200 hover:bg-gold/25 active:scale-95 active:bg-gold/40 disabled:cursor-not-allowed disabled:opacity-40 sm:h-16 sm:w-16 sm:backdrop-blur'

  return (
    <nav
      aria-label="Camera movement"
      className={`pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 gap-4 ${
        flowMode
          ? 'bottom-[calc(max(12px,env(safe-area-inset-bottom))+60px)] sm:bottom-[76px]'
          : 'bottom-5'
      }`}
    >
      <button
        type="button"
        aria-label="Move forward"
        title="Move forward"
        disabled={disabled}
        className={`${buttonClass} pointer-events-auto`}
        onPointerDown={(event) => start(1, event)}
        onPointerUp={stop}
        onPointerCancel={stopImmediately}
        onPointerLeave={stop}
        onLostPointerCapture={stopImmediately}
        onContextMenu={(event) => event.preventDefault()}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label="Move backward"
        title="Move backward"
        disabled={disabled}
        className={`${buttonClass} pointer-events-auto`}
        onPointerDown={(event) => start(-1, event)}
        onPointerUp={stop}
        onPointerCancel={stopImmediately}
        onPointerLeave={stop}
        onLostPointerCapture={stopImmediately}
        onContextMenu={(event) => event.preventDefault()}
      >
        ↓
      </button>
    </nav>
  )
}
