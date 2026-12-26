import { useEffect, useState } from 'react'

/**
 * Tracks whether the browser tab is currently visible so WebGL canvases can
 * pause rendering (`frameloop="never"`) while hidden or backgrounded on mobile.
 */
export function usePageVisible() {
  const [visible, setVisible] = useState(() => (
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  ))

  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  return visible
}

/**
 * Attaches safe `webglcontextlost` / `webglcontextrestored` handlers to a
 * Three.js WebGLRenderer canvas and returns a cleanup function.
 */
export function bindWebGLContextHandlers(canvas, onLost, onRestored) {
  if (!canvas) return () => {}
  const handleLost = (event) => {
    event.preventDefault()
    onLost?.()
  }
  const handleRestored = () => {
    onRestored?.()
  }
  canvas.addEventListener('webglcontextlost', handleLost, false)
  canvas.addEventListener('webglcontextrestored', handleRestored, false)
  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost, false)
    canvas.removeEventListener('webglcontextrestored', handleRestored, false)
  }
}
