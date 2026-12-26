export default function MusicToggle({ on, onToggle }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={on}
      aria-label={on ? 'Turn music off' : 'Turn music on'}
      className="absolute right-4 top-4 z-20 flex h-11 w-11 touch-manipulation items-center justify-center rounded-full border border-gold/50 bg-cocoa/75 text-cream transition-colors hover:bg-cocoa/90 sm:backdrop-blur"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" />
        {on ? (<><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></>) : <path d="M17 9l5 6M22 9l-5 6" />}
      </svg>
    </button>
  )
}
