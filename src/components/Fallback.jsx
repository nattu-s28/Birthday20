import { CONFIG } from '../config'

// Shown when WebGL is unavailable or the 3D scene fails to start.
export default function Fallback() {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center gap-6 bg-cocoa px-6 text-center">
      <h1 className="font-display text-5xl tracking-[0.08em] text-cream sm:text-7xl">HAPPY BIRTHDAY!</h1>
      <p className="font-display text-2xl text-blush">{CONFIG.name}</p>
      <p className="max-w-md font-light leading-relaxed text-cream/90">{CONFIG.message}</p>
      <p className="max-w-md text-sm text-cream/60">Your browser can't show the 3D walkthrough, so here is the message on its own. Turn on hardware acceleration or try another browser to see the full experience.</p>
    </div>
  )
}
