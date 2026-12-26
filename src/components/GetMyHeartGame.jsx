import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { playButtonSoft, playKeyReveal } from '../lib/audio'
import { getHeartGameDigits } from '../lib/secrets'

const PASSWORD_DIGITS = getHeartGameDigits()
const TOTAL_ARROWS = 13
const REQUIRED_HITS = 9
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'
const NUMERAL_FONT = '"Bodoni Moda", "Playfair Display", Georgia, serif'
const FINAL_HINT_TEXT = 'Hint : Together - Me - You - Our'

function shuffleNumbers(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

function drawHeartPath(ctx, cx, cy, size) {
  ctx.beginPath()
  const s = size
  ctx.moveTo(cx, cy + s * 0.62)
  ctx.bezierCurveTo(cx - s * 1.15, cy - s * 0.05, cx - s * 0.92, cy - s * 0.95, cx, cy - s * 0.34)
  ctx.bezierCurveTo(cx + s * 0.92, cy - s * 0.95, cx + s * 1.15, cy - s * 0.05, cx, cy + s * 0.62)
  ctx.closePath()
}

function drawBow(ctx, bx, by, aimAngle, pullRatio) {
  ctx.save()
  ctx.translate(bx, by)
  ctx.rotate(aimAngle)

  const bowR = 46
  const stringPullX = -16 - pullRatio * 28

  // Glowing bowstring
  ctx.strokeStyle = 'rgba(255, 226, 255, 0.92)'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-4, -bowR)
  ctx.lineTo(stringPullX, 0)
  ctx.lineTo(-4, bowR)
  ctx.stroke()

  // Ornate curved Love Bow limbs (purple-gold neon)
  ctx.shadowColor = '#d24dff'
  ctx.shadowBlur = 16
  ctx.strokeStyle = '#f2b8ff'
  ctx.lineWidth = 5.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-4, -bowR)
  ctx.quadraticCurveTo(24 - pullRatio * 5, -bowR * 0.55, 18, 0)
  ctx.quadraticCurveTo(24 - pullRatio * 5, bowR * 0.55, -4, bowR)
  ctx.stroke()

  ctx.shadowBlur = 0
  ctx.strokeStyle = '#ffdf9e'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-4, -bowR)
  ctx.quadraticCurveTo(20 - pullRatio * 4, -bowR * 0.55, 15, 0)
  ctx.quadraticCurveTo(20 - pullRatio * 4, bowR * 0.55, -4, bowR)
  ctx.stroke()

  // Nocked arrow waiting to launch
  if (pullRatio > -0.1) {
    drawArrowLocal(ctx, stringPullX + 26, 0, 56)
  }

  ctx.restore()
}

function drawArrowLocal(ctx, cx, cy, len = 54) {
  const half = len / 2
  // Shaft
  ctx.shadowColor = '#ff66b5'
  ctx.shadowBlur = 10
  ctx.strokeStyle = '#fff0fb'
  ctx.lineWidth = 2.8
  ctx.beginPath()
  ctx.moveTo(cx - half, cy)
  ctx.lineTo(cx + half - 8, cy)
  ctx.stroke()

  // Heart-shaped glowing arrowhead
  ctx.fillStyle = '#ff4f9a'
  ctx.beginPath()
  ctx.moveTo(cx + half + 6, cy)
  ctx.lineTo(cx + half - 9, cy - 7)
  ctx.lineTo(cx + half - 5, cy)
  ctx.lineTo(cx + half - 9, cy + 7)
  ctx.closePath()
  ctx.fill()

  // Feathered tail fins
  ctx.shadowBlur = 0
  ctx.strokeStyle = '#e58cff'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(cx - half + 8, cy)
  ctx.lineTo(cx - half - 4, cy - 7)
  ctx.moveTo(cx - half + 8, cy)
  ctx.lineTo(cx - half - 4, cy + 7)
  ctx.stroke()
}

export default function GetMyHeartGame({ onBackToLock }) {
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const respawnTimerRef = useRef(0)

  const [arrowsLeft, setArrowsLeft] = useState(TOTAL_ARROWS)
  const [hitsCount, setHitsCount] = useState(0)
  const [popup, setPopup] = useState(null) // { kind: 'number'|'hint', value: string|number }
  const [gameOver, setGameOver] = useState(false)
  const [wonHint, setWonHint] = useState(false)
  const [hasPulledOnce, setHasPulledOnce] = useState(false)

  // Live simulation state kept in ref for 60 FPS zero-allocation updates
  const simRef = useRef(null)
  if (!simRef.current) {
    simRef.current = {
      width: 800,
      height: 500,
      bowX: 96,
      bowY: 380,
      aimAngle: -0.58,
      pullRatio: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragCurX: 0,
      dragCurY: 0,
      arrowsLeft: TOTAL_ARROWS,
      hitsCount: 0,
      order: shuffleNumbers(PASSWORD_DIGITS),
      arrow: null, // { x, y, vx, vy, angle }
      heart: { x: 600, y: 200, radius: 34, visible: true, bobPhase: 0 },
      particles: [],
      stars: Array.from({ length: 75 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.8,
        p: Math.random() * Math.PI * 2,
        c: Math.random() > 0.45 ? '#f5d4ff' : '#ffffff',
      })),
      finished: false,
    }
  }

  const spawnHeart = useCallback((sim) => {
    const minX = sim.width * 0.54
    const maxX = sim.width * 0.88
    const minY = Math.max(92, sim.height * 0.18)
    const maxY = Math.min(sim.height - 96, sim.height * 0.74)
    sim.heart = {
      x: minX + Math.random() * Math.max(40, maxX - minX),
      y: minY + Math.random() * Math.max(40, maxY - minY),
      radius: Math.max(26, Math.min(38, sim.width * 0.044)),
      visible: true,
      bobPhase: Math.random() * Math.PI * 2,
    }
  }, [])

  const spawnBurst = useCallback((sim, x, y, colorA, colorB, count = 28) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 90 + Math.random() * 240
      sim.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.7 + Math.random() * 0.55,
        age: 0,
        size: 3 + Math.random() * 5,
        color: i % 2 === 0 ? colorA : colorB,
      })
    }
  }, [])

  const resetGame = useCallback(() => {
    window.clearTimeout(respawnTimerRef.current)
    const sim = simRef.current
    sim.arrowsLeft = TOTAL_ARROWS
    sim.hitsCount = 0
    sim.order = shuffleNumbers(PASSWORD_DIGITS)
    sim.arrow = null
    sim.particles = []
    sim.dragging = false
    sim.pullRatio = 0
    sim.aimAngle = -0.58
    sim.finished = false
    spawnHeart(sim)
    setArrowsLeft(TOTAL_ARROWS)
    setHitsCount(0)
    setPopup(null)
    setGameOver(false)
    setWonHint(false)
    setHasPulledOnce(false)
  }, [spawnHeart])

  // Resize canvas cleanly to crisp Retina resolution
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(300, rect.width)
      const h = Math.max(320, rect.height)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const ctx = canvas.getContext('2d')
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const sim = simRef.current
      sim.width = w
      sim.height = h
      // Place Love Bow higher & slightly inward right at the marked spot for easy pull-back on mobile & desktop
      sim.bowX = Math.max(96, Math.min(185, w * 0.15))
      sim.bowY = Math.max(190, Math.min(h - 140, h * 0.65))
      if (!sim.heart || sim.heart.x > w * 0.94 || sim.heart.x < w * 0.45) {
        spawnHeart(sim)
      }
    }

    resize()
    spawnHeart(simRef.current)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [spawnHeart])

  // Main 60 FPS canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let lastTime = performance.now()
    const gravity = 430

    const loop = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04)
      lastTime = now
      const t = now * 0.001
      const sim = simRef.current
      const { width: w, height: h } = sim

      // Pure deep space black with subtle violet nebula wash
      const bg = ctx.createRadialGradient(w * 0.52, h * 0.42, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.8)
      bg.addColorStop(0, '#160426')
      bg.addColorStop(0.55, '#07010d')
      bg.addColorStop(1, '#000000')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      // Twinkling stars
      for (let i = 0; i < sim.stars.length; i++) {
        const s = sim.stars[i]
        const alpha = 0.25 + 0.65 * Math.sin(t * 1.6 + s.p) ** 2
        ctx.fillStyle = s.c
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // Update & draw glowing target Heart on right side
      const ht = sim.heart
      if (ht && ht.visible) {
        const hy = ht.y + Math.sin(t * 2.5 + ht.bobPhase) * 11
        const pulse = 1 + Math.sin(t * 4.4) * 0.065
        ctx.save()
        ctx.translate(ht.x, hy)
        ctx.scale(pulse, pulse)
        ctx.shadowColor = '#ff2a85'
        ctx.shadowBlur = 28
        const hGrad = ctx.createRadialGradient(-6, -10, 4, 0, 0, ht.radius * 1.15)
        hGrad.addColorStop(0, '#ffd4e9')
        hGrad.addColorStop(0.35, '#ff4d94')
        hGrad.addColorStop(0.8, '#c91268')
        hGrad.addColorStop(1, '#6b003b')
        drawHeartPath(ctx, 0, 0, ht.radius)
        ctx.fillStyle = hGrad
        ctx.fill()
        ctx.strokeStyle = 'rgba(255, 224, 240, 0.85)'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()
      }

      // Draw trajectory preview while pulling bowstring
      if (sim.dragging && sim.pullRatio > 0.06 && !sim.arrow && !sim.finished) {
        const maxSpeed = Math.max(760, Math.hypot(w, h) * 0.96)
        const speed = (0.36 + sim.pullRatio * 0.64) * maxSpeed
        const vx = Math.cos(sim.aimAngle) * speed
        const vy = Math.sin(sim.aimAngle) * speed
        ctx.fillStyle = 'rgba(232, 168, 255, 0.82)'
        for (let step = 1; step <= 12; step++) {
          const st = step * 0.052
          const px = sim.bowX + vx * st
          const py = sim.bowY + vy * st + 0.5 * gravity * st * st
          if (px > w + 20 || py > h + 20) break
          ctx.globalAlpha = Math.max(0.12, 1 - step / 13)
          ctx.beginPath()
          ctx.arc(px, py, 3.2 - step * 0.16, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }

      // Update & draw flying arrow
      if (sim.arrow) {
        const ar = sim.arrow
        ar.vy += gravity * dt
        ar.x += ar.vx * dt
        ar.y += ar.vy * dt
        ar.angle = Math.atan2(ar.vy, ar.vx)

        // Check forgiving romantic hitbox against pulsing Heart!
        if (ht && ht.visible) {
          const hy = ht.y + Math.sin(t * 2.5 + ht.bobPhase) * 11
          const tipX = ar.x + Math.cos(ar.angle) * 26
          const tipY = ar.y + Math.sin(ar.angle) * 26
          const dist = Math.hypot(tipX - ht.x, tipY - hy)
          if (dist <= ht.radius * 1.18) {
            ht.visible = false
            sim.arrow = null
            playKeyReveal()
            spawnBurst(sim, ht.x, hy, '#ff5ca8', '#df8aff', 34)

            if (sim.hitsCount < PASSWORD_DIGITS.length) {
              // Hits 1..8: flash one shuffled digit from [6,8,2,7,2,8,1,3]
              const num = sim.order[sim.hitsCount]
              sim.hitsCount += 1
              setHitsCount(sim.hitsCount)
              setPopup({ kind: 'number', value: num })
            } else {
              // Hit 9: ALL 9 hearts hit -> unlock and reveal the final hint!
              sim.hitsCount += 1
              setHitsCount(sim.hitsCount)
              sim.finished = true
              setWonHint(true)
              setPopup({ kind: 'hint', value: FINAL_HINT_TEXT })
              setGameOver(true)
            }

            if (!sim.finished) {
              if (sim.arrowsLeft > 0) {
                window.clearTimeout(respawnTimerRef.current)
                respawnTimerRef.current = window.setTimeout(() => {
                  if (!sim.finished) spawnHeart(sim)
                }, 700)
              } else {
                // Out of 13 arrows before hitting all 9 hearts -> NO hint revealed!
                sim.finished = true
                setWonHint(false)
                setGameOver(true)
              }
            }
          }
        }

        // Remove arrow if it leaves screen bounds
        if (sim.arrow && (ar.x > w + 80 || ar.x < -80 || ar.y > h + 80 || ar.y < -120)) {
          sim.arrow = null
          if (sim.arrowsLeft <= 0 && !sim.finished) {
            // Out of 13 arrows before hitting all 9 hearts -> NO hint revealed!
            sim.finished = true
            setWonHint(false)
            setGameOver(true)
          } else if (!sim.finished) {
            // Reposition heart randomly on the right side for every arrow!
            spawnHeart(sim)
          }
        }

        if (sim.arrow) {
          ctx.save()
          ctx.translate(sim.arrow.x, sim.arrow.y)
          ctx.rotate(sim.arrow.angle)
          drawArrowLocal(ctx, 0, 0, 56)
          ctx.restore()
        }
      }

      // Update & draw explosion sparks
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i]
        p.age += dt
        if (p.age >= p.life) {
          sim.particles.splice(i, 1)
          continue
        }
        p.vy += 180 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life)
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // Draw Love Bow in left bottom
      drawBow(
        ctx,
        sim.bowX,
        sim.bowY,
        sim.aimAngle,
        sim.arrow || sim.finished ? -1 : sim.pullRatio,
      )

      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafRef.current)
      window.clearTimeout(respawnTimerRef.current)
    }
  }, [spawnBurst, spawnHeart])

  // Pointer aim & slingshot release handlers (supports touch + mouse smoothly!)
  const getLocalPt = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const handlePointerDown = (e) => {
    const sim = simRef.current
    if (sim.arrow || sim.finished || sim.arrowsLeft <= 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const pt = getLocalPt(e)
    sim.dragging = true
    sim.dragStartX = pt.x
    sim.dragStartY = pt.y
    sim.dragCurX = pt.x
    sim.dragCurY = pt.y
    sim.pullRatio = 0.08
    setPopup(null)
    setHasPulledOnce(true)
  }

  const handlePointerMove = (e) => {
    const sim = simRef.current
    if (!sim.dragging) return
    const pt = getLocalPt(e)
    sim.dragCurX = pt.x
    sim.dragCurY = pt.y
    const dx = sim.dragStartX - pt.x
    const dy = sim.dragStartY - pt.y
    const dist = Math.hypot(dx, dy)
    if (dist > 8) {
      // Intuitive aim: pulling back shoots forward toward the right; if dragging right, aim directly right!
      const rawAngle = dx >= -10 ? Math.atan2(dy, Math.max(12, dx)) : Math.atan2(pt.y - sim.bowY, Math.max(18, pt.x - sim.bowX))
      sim.aimAngle = Math.max(-1.28, Math.min(0.28, rawAngle))
      sim.pullRatio = Math.max(0.12, Math.min(1, dist / 145))
    }
  }

  const handlePointerUp = () => {
    const sim = simRef.current
    if (!sim.dragging) return
    sim.dragging = false
    if (sim.pullRatio < 0.1 || sim.arrow || sim.finished || sim.arrowsLeft <= 0) {
      sim.pullRatio = 0
      return
    }
    const maxSpeed = Math.max(760, Math.hypot(sim.width, sim.height) * 0.96)
    const speed = (0.36 + sim.pullRatio * 0.64) * maxSpeed
    sim.arrow = {
      x: sim.bowX,
      y: sim.bowY,
      vx: Math.cos(sim.aimAngle) * speed,
      vy: Math.sin(sim.aimAngle) * speed,
      angle: sim.aimAngle,
    }
    sim.pullRatio = 0
    sim.arrowsLeft -= 1
    setArrowsLeft(sim.arrowsLeft)
    playButtonSoft()
  }

  return (
    <motion.div
      key="get-my-heart-game"
      initial={{ x: '100%', opacity: 0.4 }}
      animate={{ x: '0%', opacity: 1 }}
      exit={{ x: '100%', opacity: 0.4 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-black select-none"
    >
      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playButtonSoft()
              onBackToLock?.()
            }}
            className="pointer-events-auto rounded-full border border-[#d675ff]/60 bg-[#1a052b]/85 px-3.5 py-1.5 text-[11px] font-bold text-[#f3d1ff] uppercase transition hover:bg-[#310a52] sm:px-4 sm:py-2 sm:text-xs"
            style={{ fontFamily: SPACE_FONT }}
          >
            ← Lock
          </button>
          <span
            className="text-sm font-bold tracking-widest text-[#fae8ff] uppercase sm:text-base"
            style={{
              fontFamily: SPACE_FONT,
              textShadow: '0 0 14px rgba(210,77,255,0.85)',
            }}
          >
            Get my Heart
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="rounded-full border border-[#ff73b3]/55 bg-[#23051e]/85 px-3.5 py-1.5 text-xs font-bold text-[#ffd1e8] sm:px-4 sm:text-sm"
            style={{ fontFamily: SPACE_FONT }}
          >
            💖 {hitsCount} / {REQUIRED_HITS}
          </div>
          <div
            className="rounded-full border border-[#d675ff]/55 bg-[#160426]/85 px-3.5 py-1.5 text-xs font-bold text-[#f5d6ff] sm:px-4 sm:text-sm"
            style={{ fontFamily: SPACE_FONT }}
          >
            🏹 {arrowsLeft} / {TOTAL_ARROWS}
          </div>
        </div>
      </div>

      {/* Full-screen interactive Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="h-full w-full touch-none cursor-crosshair"
      />

      {/* First-shot helper */}
      {!hasPulledOnce && !gameOver && (
        <p
          className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#d675ff]/45 bg-[#140424]/80 px-4 py-1.5 text-[11px] font-bold tracking-wider text-[#f3d1ff] uppercase sm:text-xs"
          style={{ fontFamily: SPACE_FONT }}
        >
          Drag &amp; Release to Shoot the Heart
        </p>
      )}

      {/* Floating revealed number badge */}
      <AnimatePresence>
        {popup && popup.kind === 'number' && !gameOver && (
          <motion.div
            key={`num-${hitsCount}-${popup.value}`}
            initial={{ opacity: 0, scale: 0.4, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: -20 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-1"
          >
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#f0b8ff] bg-[#1a052b]/[0.92] text-6xl font-semibold text-[#fff5ff] shadow-[0_0_45px_rgba(210,77,255,0.9)] sm:h-28 sm:w-28 sm:text-7xl"
              style={{ fontFamily: NUMERAL_FONT }}
            >
              {popup.value}
            </div>
            <span
              className="rounded-full bg-black/70 px-3 py-0.5 text-[11px] font-bold tracking-widest text-[#f3c4ff] uppercase"
              style={{ fontFamily: SPACE_FONT }}
            >
              Heart Hit!
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Finish Card (Final Hint + Play Again + Back to Lock) */}
      <AnimatePresence>
        {gameOver && (
          <motion.div
            key="game-complete"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/[0.72] p-4"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex w-[min(92vw,460px)] flex-col items-center gap-5 rounded-3xl border-2 border-[#d97bff]/80 bg-gradient-to-b from-[#200636]/[0.96] to-[#0c0214]/[0.98] p-6 text-center text-[#fbeeff] shadow-[0_0_60px_rgba(196,61,255,0.45)] sm:p-8"
            >
              <p
                className="text-xs font-bold tracking-[0.22em] text-[#e8a6ff] uppercase"
                style={{ fontFamily: SPACE_FONT }}
              >
                {wonHint ? 'All 9 Hearts Hit!' : `${hitsCount} / ${REQUIRED_HITS} Hearts Hit`}
              </p>

              {/* Show hint ONLY when all 9 hearts were hit! */}
              {wonHint ? (
                <div className="w-full rounded-2xl border border-[#d675ff]/60 bg-[#140424]/90 px-4 py-4">
                  <p
                    className="text-sm font-bold leading-relaxed text-[#fff2ff] sm:text-base"
                    style={{ fontFamily: '"Courier Prime", monospace' }}
                  >
                    {FINAL_HINT_TEXT}
                  </p>
                </div>
              ) : (
                <div className="w-full rounded-2xl border border-[#ff73a8]/55 bg-[#240519]/85 px-4 py-4">
                  <p
                    className="text-sm leading-relaxed text-[#ffd6e6] sm:text-base"
                    style={{ fontFamily: '"Courier Prime", monospace' }}
                  >
                    Hit all <strong>9 hearts</strong> within 13 arrows to unlock the final hint!
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    playButtonSoft()
                    resetGame()
                  }}
                  className="rounded-full border border-[#d675ff]/75 bg-[#2a0745] px-7 py-2.5 text-xs font-bold tracking-[0.14em] text-[#f5d6ff] uppercase shadow-[0_0_22px_rgba(196,61,255,0.4)] transition hover:bg-[#3f0c66] sm:px-8 sm:py-3 sm:text-sm"
                  style={{ fontFamily: SPACE_FONT }}
                >
                  Play Again
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    playButtonSoft()
                    onBackToLock?.()
                  }}
                  className="pink-gloss-btn px-7 py-2.5 text-xs sm:px-8 sm:py-3 sm:text-sm"
                >
                  <span className="relative z-10">Back to Lock</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
