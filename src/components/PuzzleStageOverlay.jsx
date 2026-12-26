import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import FireworksBackdrop from './FireworksBackdrop'
import { playButtonSoft, playKeyReveal, playWheelCelebration } from '../lib/audio'

const PUZZLE_IMG = '/images/puzzle-birthday.webp'
const COLS = 5
const ROWS = 5
const TOTAL_TILES = COLS * ROWS
const ROMANTIC_FONT = '"Quiska", "Emilys Candy", Georgia, serif'
const SPACE_FONT = '"Orbitron", "Hanken Grotesk", sans-serif'

const WISH_1 = 'Wish you Happiest Birthday Dii Thangameeeee'
const WISH_2 = 'Today you are Placed your leg Into 20 years, 240 months, 7,305 days, 10,519,200 minutes, and 631,152,000 seconds'
const WISH_3 = 'May God bless you with endless joy, good health, and all your dreams ahead, My Love'

// Deterministic organic interlocking tab pattern (+1 = outward bulb, -1 = inward socket)
function generateEdges() {
  let seed = 20261228
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  const vEdges = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS - 1 }, () => (rand() > 0.5 ? 1 : -1)),
  )
  const hEdges = Array.from({ length: ROWS - 1 }, () =>
    Array.from({ length: COLS }, () => (rand() > 0.5 ? 1 : -1)),
  )
  return { vEdges, hEdges }
}

// Trace one classic rounded jigsaw edge from (x0,y0) -> (x1,y1)
// In screen coords (Y down), left-hand normal (ty, -tx) points outward on CW rect traversal
function traceJigsawEdge(ctx, x0, y0, x1, y1, dir) {
  if (dir === 0) {
    ctx.lineTo(x1, y1)
    return
  }
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  const tx = dx / len
  const ty = dy / len
  const nx = ty * dir
  const ny = -tx * dir

  const pt = (u, v) => [
    x0 + tx * (u * len) + nx * (v * len),
    y0 + ty * (u * len) + ny * (v * len),
  ]

  // Classic pinched-neck rounded jigsaw tab profile
  const p1 = pt(0.35, 0.0)
  const c1 = pt(0.37, 0.04)
  const c2 = pt(0.41, 0.07)
  const p2 = pt(0.40, 0.11)
  const c3 = pt(0.34, 0.18)
  const c4 = pt(0.37, 0.25)
  const p3 = pt(0.50, 0.25)
  const c5 = pt(0.63, 0.25)
  const c6 = pt(0.66, 0.18)
  const p4 = pt(0.60, 0.11)
  const c7 = pt(0.59, 0.07)
  const c8 = pt(0.63, 0.04)
  const p5 = pt(0.65, 0.0)

  ctx.lineTo(p1[0], p1[1])
  ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1])
  ctx.bezierCurveTo(c3[0], c3[1], c4[0], c4[1], p3[0], p3[1])
  ctx.bezierCurveTo(c5[0], c5[1], c6[0], c6[1], p4[0], p4[1])
  ctx.bezierCurveTo(c7[0], c7[1], c8[0], c8[1], p5[0], p5[1])
  ctx.lineTo(x1, y1)
}

function tracePiecePath(ctx, ox, oy, pw, ph, edges) {
  ctx.beginPath()
  ctx.moveTo(ox, oy)
  traceJigsawEdge(ctx, ox, oy, ox + pw, oy, edges.top)
  traceJigsawEdge(ctx, ox + pw, oy, ox + pw, oy + ph, edges.right)
  traceJigsawEdge(ctx, ox + pw, oy + ph, ox, oy + ph, edges.bottom)
  traceJigsawEdge(ctx, ox, oy + ph, ox, oy, edges.left)
  ctx.closePath()
}

function WhiteCloudsLayer() {
  const puffs = [
    { left: '-12%', top: '12%', w: '68vw', h: '52vh', dx: '18%', dy: '6%', delay: 0 },
    { left: '44%', top: '6%', w: '68vw', h: '54vh', dx: '-18%', dy: '8%', delay: 0.08 },
    { left: '-15%', top: '46%', w: '72vw', h: '58vh', dx: '20%', dy: '-10%', delay: 0.14 },
    { left: '42%', top: '44%', w: '74vw', h: '60vh', dx: '-20%', dy: '-8%', delay: 0.1 },
    { left: '16%', top: '-12%', w: '70vw', h: '52vh', dx: '0%', dy: '24%', delay: 0.06 },
    { left: '12%', top: '60%', w: '78vw', h: '56vh', dx: '0%', dy: '-22%', delay: 0.18 },
    { left: '12%', top: '20%', w: '78vw', h: '62vh', dx: '0%', dy: '0%', delay: 0.25 },
  ]
  return (
    <motion.div
      key="white-clouds-transition"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {puffs.map((p, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, scale: 0.72, x: 0, y: 0 }}
          animate={{ opacity: 1, scale: 1.48, x: p.dx, y: p.dy }}
          transition={{ duration: 1.45, delay: p.delay, ease: [0.22, 1, 0.36, 1] }}
          className="absolute rounded-full"
          style={{
            left: p.left,
            top: p.top,
            width: p.w,
            height: p.h,
            background: 'radial-gradient(circle, #ffffff 0%, rgba(252,248,255,0.96) 52%, rgba(255,255,255,0) 78%)',
          }}
        />
      ))}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.85, delay: 0.85, ease: 'easeInOut' }}
        className="absolute inset-0 bg-white"
      />
    </motion.div>
  )
}

export default function PuzzleStageOverlay({ onComplete }) {
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const timersRef = useRef([])
  const finishedRef = useRef(false)
  const hintUntilRef = useRef(0)

  const [placedCount, setPlacedCount] = useState(0)
  // 'playing' | 'merged' | 'zoom' | 'wish1' | 'wish2' | 'wish3' | 'clouds'
  const [stage, setStage] = useState('playing')
  const [imgReady, setImgReady] = useState(false)

  const simRef = useRef({
    img: null,
    dpr: 1,
    width: 800,
    height: 600,
    boardX: 200,
    boardY: 90,
    boardW: 360,
    boardH: 480,
    cellW: 72,
    cellH: 96,
    pad: 26,
    edges: generateEdges(),
    pieces: [], // { id, row, col, edges, x, y, targetX, targetY, placed, sprite }
    draggingId: null,
    dragOffX: 0,
    dragOffY: 0,
    zOrder: [],
    sparks: [],
  })

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 11.7 + 3) % 96}%`,
    top: `${(i * 17.3 + 5) % 94}%`,
    size: 1.5 + (i % 3) * 1.1,
    delay: (i * 0.25) % 3,
    dur: 3 + (i % 4) * 0.85,
  })), [])

  const startVictorySequence = useCallback(() => {
    clearTimers()
    // Free all 25 offscreen Jigsaw sprite canvases immediately so RAM/VRAM is clear for wishes
    const sim = simRef.current
    sim.pieces.forEach((p) => {
      if (p.sprite) {
        p.sprite.width = 0
        p.sprite.height = 0
      }
    })
    sim.pieces = []
    sim.zOrder = []
    sim.sparks = []
    sim.img = null
    if (canvasRef.current) {
      canvasRef.current.width = 0
      canvasRef.current.height = 0
    }
    setStage('merged')
    playWheelCelebration()

    // Slow, dreamy cinematic pacing so nothing feels rushed or immediate:
    // 1. Merge seamlessly (0..2.0s)
    // 2. Slow zoom & dissolve away (2.0..5.2s)
    // 3. Calm dark breath (5.2..6.6s)
    // 4. Wish 1 slow 2.6s fade-in + 10s hold (6.6..19.1s)
    // 5. Wish 2 slow 2.4s fade-in + generous read time (19.6..30.6s)
    // 6. Wish 3 slow 2.4s fade-in + warm hold (31.1..40.6s)
    // 7. Soft white clouds transition (41.0..43.4s) -> 3D Entrance
    timersRef.current.push(
      window.setTimeout(() => setStage('zoom'), 2000),
      window.setTimeout(() => setStage('breath'), 5200),
      window.setTimeout(() => setStage('wish1'), 6600),
      window.setTimeout(() => setStage('wish2'), 19600),
      window.setTimeout(() => setStage('wish3'), 31100),
      window.setTimeout(() => setStage('clouds'), 41000),
      window.setTimeout(() => {
        if (finishedRef.current) return
        finishedRef.current = true
        onComplete?.()
      }, 43400),
    )
  }, [clearTimers, onComplete])

  // Pre-slice image into 25 laser-cut jigsaw offscreen sprite canvases
  const buildLayoutAndSprites = useCallback((scatterPositions = false) => {
    const sim = simRef.current
    const { img, width: w, height: h, dpr, edges } = sim
    if (!img) return

    const isPortrait = w < h * 0.9
    const maxBoardW = isPortrait ? w * 0.86 : Math.min(w * 0.44, 440)
    const maxBoardH = isPortrait ? h * 0.56 : h * 0.78
    const aspect = 3 / 4
    let boardH = maxBoardH
    let boardW = boardH * aspect
    if (boardW > maxBoardW) {
      boardW = maxBoardW
      boardH = boardW / aspect
    }

    const boardX = (w - boardW) / 2
    const boardY = isPortrait ? 64 : (h - boardH) / 2 + 16
    const cellW = boardW / COLS
    const cellH = boardH / ROWS
    const pad = Math.ceil(Math.max(cellW, cellH) * 0.3)

    sim.boardX = boardX
    sim.boardY = boardY
    sim.boardW = boardW
    sim.boardH = boardH
    sim.cellW = cellW
    sim.cellH = cellH
    sim.pad = pad

    // Compute shuffled scatter positions (left/right wings on desktop; neat bottom tray on mobile!)
    const prevById = new Map(sim.pieces.map((p) => [p.id, p]))
    const pieces = []
    const orderIds = Array.from({ length: TOTAL_TILES }, (_, i) => i)
    for (let i = orderIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = orderIds[i]
      orderIds[i] = orderIds[j]
      orderIds[j] = tmp
    }

    const slotPos = (idx) => {
      if (isPortrait) {
        // Neat bottom tray below the board so every piece is visible & thumb-reachable!
        const trayTop = boardY + boardH + 22
        const trayH = Math.max(90, h - trayTop - 16)
        const trayCols = 9
        const trayRows = Math.ceil(TOTAL_TILES / trayCols)
        const c = idx % trayCols
        const r = Math.floor(idx / trayCols)
        const stepX = (w - 32 - cellW * 0.65) / Math.max(1, trayCols - 1)
        const stepY = trayRows > 1 ? (trayH - cellH * 0.6) / (trayRows - 1) : 0
        return [
          16 + c * stepX + (Math.random() - 0.5) * 8,
          trayTop + r * stepY + (Math.random() - 0.5) * 6,
        ]
      }
      // Desktop: split nicely into left and right trays flanking the puzzle board
      const onLeft = idx % 2 === 0
      const sideIdx = Math.floor(idx / 2)
      const sideW = Math.max(80, boardX - 24)
      const sideCols = sideW > cellW * 2.1 ? 3 : 2
      const sideRows = Math.ceil(13 / sideCols)
      const sc = sideIdx % sideCols
      const sr = Math.floor(sideIdx / sideCols)
      const startX = onLeft ? 18 : boardX + boardW + 18
      const usableW = Math.max(cellW * 0.4, sideW - cellW * 0.85)
      const usableH = Math.max(cellH * 0.5, h - 120 - cellH * 0.85)
      return [
        startX + (sideCols > 1 ? (sc / (sideCols - 1)) * usableW : usableW * 0.4) + (Math.random() - 0.5) * 14,
        74 + (sideRows > 1 ? (sr / (sideRows - 1)) * usableH : usableH * 0.4) + (Math.random() - 0.5) * 12,
      ]
    }

    const srcCellW = img.naturalWidth / COLS
    const srcCellH = img.naturalHeight / ROWS

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const id = r * COLS + c
        const pe = {
          top: r === 0 ? 0 : -edges.hEdges[r - 1][c],
          right: c === COLS - 1 ? 0 : edges.vEdges[r][c],
          bottom: r === ROWS - 1 ? 0 : edges.hEdges[r][c],
          left: c === 0 ? 0 : -edges.vEdges[r][c - 1],
        }

        // Pre-render exact clipped jigsaw piece sprite at crisp Retina DPR
        const spW = Math.ceil((cellW + pad * 2) * dpr)
        const spH = Math.ceil((cellH + pad * 2) * dpr)
        const sprite = document.createElement('canvas')
        sprite.width = spW
        sprite.height = spH
        const sctx = sprite.getContext('2d')
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0)

        tracePiecePath(sctx, pad, pad, cellW, cellH, pe)
        sctx.save()
        sctx.clip()
        // Map source image tightly across the whole board including overhanging tab region!
        const sx = c * srcCellW - (pad / cellW) * srcCellW
        const sy = r * srcCellH - (pad / cellH) * srcCellH
        const sw = srcCellW + (pad * 2 / cellW) * srcCellW
        const sh = srcCellH + (pad * 2 / cellH) * srcCellH
        sctx.drawImage(img, sx, sy, sw, sh, 0, 0, cellW + pad * 2, cellH + pad * 2)
        sctx.restore()

        // Crisp subtle beveled outline so unplaced pieces pop cleanly like real cardboard jigsaw pieces
        tracePiecePath(sctx, pad, pad, cellW, cellH, pe)
        sctx.strokeStyle = 'rgba(20, 4, 28, 0.78)'
        sctx.lineWidth = 2.1
        sctx.stroke()
        sctx.strokeStyle = 'rgba(255, 224, 255, 0.45)'
        sctx.lineWidth = 0.85
        sctx.stroke()

        const targetX = boardX + c * cellW
        const targetY = boardY + r * cellH
        const prev = prevById.get(id)
        const placed = prev ? prev.placed : false
        let x = targetX
        let y = targetY
        if (!placed) {
          if (scatterPositions || !prev) {
            const sp = slotPos(orderIds.indexOf(id))
            x = sp[0]
            y = sp[1]
          } else {
            x = Math.max(8, Math.min(w - cellW - 8, prev.x))
            y = Math.max(60, Math.min(h - cellH - 8, prev.y))
          }
        }

        pieces.push({ id, row: r, col: c, edges: pe, x, y, targetX, targetY, placed, sprite })
      }
    }

    sim.pieces = pieces
    if (!sim.zOrder.length) sim.zOrder = pieces.map((p) => p.id)
  }, [])

  // Load puzzle image once
  useEffect(() => {
    let alive = true
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (!alive) return
      simRef.current.img = img
      setImgReady(true)
      buildLayoutAndSprites(true)
    }
    img.src = PUZZLE_IMG
    return () => { alive = false }
  }, [buildLayoutAndSprites])

  // Resize canvas cleanly & rebuild crisp DPR sprites
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(300, rect.width)
      const h = Math.max(400, rect.height)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const sim = simRef.current
      sim.width = w
      sim.height = h
      sim.dpr = dpr
      if (sim.img) buildLayoutAndSprites(sim.pieces.length === 0)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [buildLayoutAndSprites])

  // 60 FPS Canvas render loop
  useEffect(() => {
    if (stage !== 'playing') return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let last = performance.now()

    const draw = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const sim = simRef.current
      const { width: w, height: h, dpr, boardX, boardY, boardW, boardH, cellW, cellH, pad } = sim

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // Draw puzzle board backing & subtle faint jigsaw guide grid
      if (sim.img) {
        ctx.save()
        ctx.fillStyle = 'rgba(20, 6, 36, 0.84)'
        ctx.strokeStyle = 'rgba(226, 130, 255, 0.72)'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.roundRect(boardX - 4, boardY - 4, boardW + 8, boardH + 8, 12)
        ctx.fill()
        ctx.stroke()

        // Keep the board blank by default; only peek the guide image when Hint is tapped
        if (now < hintUntilRef.current) {
          ctx.globalAlpha = 0.62
          ctx.drawImage(sim.img, boardX, boardY, boardW, boardH)
          ctx.globalAlpha = 1
        }

        // Subtle interlocking slot outlines inside the board
        ctx.strokeStyle = 'rgba(235, 175, 255, 0.22)'
        ctx.lineWidth = 1
        for (const p of sim.pieces) {
          tracePiecePath(ctx, p.targetX, p.targetY, cellW, cellH, p.edges)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Draw placed locked pieces cleanly underneath (zero shadow so seams vanish nicely!)
      for (const p of sim.pieces) {
        if (!p.placed) continue
        ctx.drawImage(p.sprite, p.x - pad, p.y - pad, cellW + pad * 2, cellH + pad * 2)
      }

      // Draw unplaced & dragged pieces in zOrder on top
      for (const id of sim.zOrder) {
        const p = sim.pieces[id]
        if (!p || p.placed) continue
        const isDrag = sim.draggingId === p.id
        ctx.save()
        if (isDrag) {
          ctx.shadowColor = 'rgba(255, 196, 255, 0.75)'
          ctx.shadowBlur = 18
          ctx.translate(p.x + cellW / 2, p.y + cellH / 2)
          ctx.scale(1.06, 1.06)
          ctx.drawImage(p.sprite, -cellW / 2 - pad, -cellH / 2 - pad, cellW + pad * 2, cellH + pad * 2)
        } else {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
          ctx.shadowBlur = 8
          ctx.drawImage(p.sprite, p.x - pad, p.y - pad, cellW + pad * 2, cellH + pad * 2)
        }
        ctx.restore()
      }

      // Snap sparkle particles
      for (let i = sim.sparks.length - 1; i >= 0; i--) {
        const s = sim.sparks[i]
        s.age += dt
        if (s.age >= s.life) {
          sim.sparks.splice(i, 1)
          continue
        }
        s.x += s.vx * dt
        s.y += s.vy * dt
        ctx.globalAlpha = Math.max(0, 1 - s.age / s.life)
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      rafRef.current = requestAnimationFrame(draw)
    }

    rafRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafRef.current)
  }, [imgReady, stage])

  // Pointer drag & magnetic snap handlers (touch + mouse)
  const getPt = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const handlePointerDown = (e) => {
    if (stage !== 'playing') return
    const sim = simRef.current
    const pt = getPt(e)
    // Pick topmost unplaced piece under pointer
    for (let i = sim.zOrder.length - 1; i >= 0; i--) {
      const p = sim.pieces[sim.zOrder[i]]
      if (!p || p.placed) continue
      if (
        pt.x >= p.x - 10 &&
        pt.x <= p.x + sim.cellW + 10 &&
        pt.y >= p.y - 10 &&
        pt.y <= p.y + sim.cellH + 10
      ) {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        sim.draggingId = p.id
        sim.dragOffX = pt.x - p.x
        sim.dragOffY = pt.y - p.y
        // Bring picked piece to top of draw stack
        sim.zOrder = sim.zOrder.filter((id) => id !== p.id)
        sim.zOrder.push(p.id)
        playButtonSoft()
        return
      }
    }
  }

  const handlePointerMove = (e) => {
    const sim = simRef.current
    if (sim.draggingId === null) return
    const p = sim.pieces[sim.draggingId]
    if (!p) return
    const pt = getPt(e)
    p.x = Math.max(-sim.pad * 0.4, Math.min(sim.width - sim.cellW + sim.pad * 0.4, pt.x - sim.dragOffX))
    p.y = Math.max(48, Math.min(sim.height - sim.cellH + sim.pad * 0.3, pt.y - sim.dragOffY))
  }

  const handlePointerUp = () => {
    const sim = simRef.current
    if (sim.draggingId === null) return
    const p = sim.pieces[sim.draggingId]
    sim.draggingId = null
    if (!p || p.placed) return

    const dist = Math.hypot(p.x - p.targetX, p.y - p.targetY)
    const snapRadius = Math.max(sim.cellW, sim.cellH) * 0.48
    if (dist <= snapRadius) {
      p.x = p.targetX
      p.y = p.targetY
      p.placed = true
      playKeyReveal()
      // Little golden-pink snap sparkle burst
      const cx = p.targetX + sim.cellW / 2
      const cy = p.targetY + sim.cellH / 2
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2
        const sp = 55 + Math.random() * 95
        sim.sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 2.5 + Math.random() * 3,
          age: 0,
          life: 0.48 + Math.random() * 0.25,
          color: k % 2 === 0 ? '#ffe08a' : '#ff8fd0',
        })
      }

      const count = sim.pieces.reduce((acc, item) => acc + (item.placed ? 1 : 0), 0)
      setPlacedCount(count)
      if (count >= TOTAL_TILES) {
        startVictorySequence()
      }
    }
  }

  const handlePeekHint = () => {
    if (stage !== 'playing') return
    playButtonSoft()
    hintUntilRef.current = performance.now() + 2600
  }

  const showMergedHero = stage === 'merged' || stage === 'zoom'
  const showFireworks = stage !== 'playing' && stage !== 'clouds'

  return (
    <motion.div
      key="puzzle-stage-overlay"
      initial={{ x: '100%', opacity: 0.6 }}
      animate={{ x: '0%', opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        background: 'radial-gradient(ellipse at 50% 42%, #290a3d 0%, #0e0319 56%, #000000 100%)',
      }}
    >
      {/* Twinkling background stars (paused while fireworks run so mobile stays silky smooth) */}
      {!showFireworks && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {stars.map((s, idx) => (
            <motion.span
              key={idx}
              className="absolute rounded-full bg-[#f5dcff]"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                boxShadow: '0 0 8px rgba(226, 130, 255, 0.8)',
              }}
              animate={{ opacity: [0.18, 0.9, 0.18] }}
              transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>
      )}

      {/* Rich background fireworks + smooth Canvas2D petal rain until the wishes end */}
      <FireworksBackdrop active={showFireworks} petals burstIntensity={1.45} />

      {/* Top HUD during gameplay */}
      {stage === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-3.5">
          <h2
            className="text-base text-[#fae8ff] sm:text-2xl"
            style={{
              fontFamily: ROMANTIC_FONT,
              textShadow: '0 0 14px rgba(210,77,255,0.85)',
            }}
          >
            Jigsaw Puzzle
          </h2>

          <div className="pointer-events-auto flex items-center gap-2">
            <span
              className="rounded-full border border-[#d675ff]/55 bg-[#160426]/85 px-3 py-1 text-[11px] font-bold text-[#f5d6ff] sm:px-3.5 sm:py-1.5 sm:text-xs"
              style={{ fontFamily: SPACE_FONT }}
            >
              {placedCount} / {TOTAL_TILES}
            </span>
            <button
              type="button"
              onClick={handlePeekHint}
              className="rounded-full border border-[#f5b8da]/60 bg-[#26082c]/85 px-3 py-1 text-[11px] font-bold text-[#ffd6eb] transition hover:bg-[#3f0e47] sm:px-3.5 sm:py-1.5 sm:text-xs"
              style={{ fontFamily: SPACE_FONT }}
            >
              Hint
            </button>
          </div>
        </div>
      )}

      {/* Full-screen interactive Canvas Jigsaw Board & 25 Interlocking Pieces */}
      {stage === 'playing' && (
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative z-10 h-full w-full touch-none cursor-grab active:cursor-grabbing"
        />
      )}

      {/* Seamless Merged Complete Image -> Zoom -> Vanish (GPU transform only, static halo behind) */}
      <AnimatePresence>
        {showMergedHero && (
          <div className="pointer-events-none relative z-20 flex items-center justify-center">
            <div
              className="absolute h-[112%] w-[112%] rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(255,140,205,0.42) 0%, rgba(196,61,255,0.22) 48%, rgba(0,0,0,0) 76%)',
              }}
              aria-hidden="true"
            />
            <motion.img
              key="jigsaw-merged-hero"
              src={PUZZLE_IMG}
              alt="Completed Birthday Jigsaw"
              initial={{ opacity: 0.92, scale: 1 }}
              animate={{
                scale: stage === 'zoom' ? 1.38 : 1,
                opacity: stage === 'zoom' ? [1, 1, 0] : 1,
              }}
              exit={{ opacity: 0 }}
              transition={
                stage === 'zoom'
                  ? { duration: 2.8, ease: [0.22, 1, 0.36, 1], opacity: { duration: 2.8, times: [0, 0.55, 1] } }
                  : { duration: 0.9 }
              }
              className="relative aspect-[3/4] w-[min(86vw,440px)] max-h-[78svh] rounded-2xl object-cover will-change-transform"
            />
          </div>
        )}
      </AnimatePresence>

      {/* Smooth GPU-composited Wish Messages (no animated scale on text-shadow!) */}
      <AnimatePresence mode="wait">
        {stage === 'wish1' && (
          <motion.p
            key="wish-1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], exit: { duration: 1.0, ease: 'easeInOut' } }}
            className="relative z-20 max-w-[90vw] px-4 text-center text-[clamp(1.9rem,5.4vw,3.9rem)] leading-tight text-[#fff2fc] will-change-transform"
            style={{
              fontFamily: ROMANTIC_FONT,
              textShadow: '0 0 18px rgba(255,112,184,0.9), 0 0 42px rgba(176,58,255,0.68)',
            }}
          >
            {WISH_1}
          </motion.p>
        )}

        {stage === 'wish2' && (
          <motion.p
            key="wish-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], exit: { duration: 1.0, ease: 'easeInOut' } }}
            className="relative z-20 max-w-[90vw] px-4 sm:max-w-[780px] text-center text-[clamp(1.3rem,3.6vw,2.4rem)] leading-relaxed text-[#fae8ff] will-change-transform"
            style={{
              fontFamily: ROMANTIC_FONT,
              textShadow: '0 0 16px rgba(210,77,255,0.85), 0 0 36px rgba(132,18,255,0.62)',
            }}
          >
            {WISH_2}
          </motion.p>
        )}

        {stage === 'wish3' && (
          <motion.p
            key="wish-3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], exit: { duration: 1.0, ease: 'easeInOut' } }}
            className="relative z-20 max-w-[90vw] px-4 sm:max-w-[740px] text-center text-[clamp(1.5rem,4.1vw,2.75rem)] leading-relaxed text-[#fff5fb] will-change-transform"
            style={{
              fontFamily: ROMANTIC_FONT,
              textShadow: '0 0 18px rgba(255,112,184,0.88), 0 0 40px rgba(196,61,255,0.65)',
            }}
          >
            {WISH_3}
          </motion.p>
        )}
      </AnimatePresence>

      {/* White Cloud Vanish Transition into the 3D Entrance */}
      {stage === 'clouds' && <WhiteCloudsLayer />}
    </motion.div>
  )
}
