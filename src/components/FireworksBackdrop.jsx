import { useEffect, useRef } from 'react'

const DEFAULT_PALETTES = [
  ['#fff4ff', '#f0a6ff', '#d04fff', '#9a1fff'], // neon purple
  ['#fff8e1', '#ffd76a', '#ff9e44', '#ff5e9c'], // gold & rose
  ['#fff0f7', '#ff8cd1', '#ff3ea5', '#b931fc'], // romantic pink-violet
  ['#f5faff', '#c4b5ff', '#f472b6', '#fde047'], // pearl pastel burst
]

const PETAL_COLORS = ['#ff5e96', '#ff99c2', '#e0285a', '#ffcfe2', '#ffd98a']

/**
 * High-speed Canvas2D fireworks + optional petal rain layer on ONE canvas:
 * - Pre-baked radial halo sprites & curved petal sprites (zero per-frame gradient/DOM cost)
 * - Hoisted drag math + batched white core pass (1 fill() per frame)
 * - 30 FPS cap on mobile so UI/wish transitions & 3D cake spin stay silky smooth
 */
export default function FireworksBackdrop({
  active,
  palettes = DEFAULT_PALETTES,
  className = '',
  burstIntensity = 1,
  petals = false,
  edgeBias = false,
  petalScale = 1,
  maxFps = null,
}) {
  const fxCanvasRef = useRef(null)

  useEffect(() => {
    if (!active) return undefined
    const canvas = fxCanvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const isMobile = window.innerWidth < 768
    const dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    const maxSparks = Math.round((isMobile ? 280 : 620) * Math.min(1.5, burstIntensity))
    const burstCountBase = Math.round((isMobile ? 30 : 58) * Math.min(1.35, burstIntensity))
    const frameIntervalMs = maxFps
      ? 1000 / maxFps
      : (isMobile ? 33 : 16)

    // Pre-bake 64x64 radial halo sprites once (50x faster than createRadialGradient every frame)
    const haloSprites = new Map()
    const getHaloSprite = (color) => {
      if (haloSprites.has(color)) return haloSprites.get(color)
      const off = document.createElement('canvas')
      off.width = 64
      off.height = 64
      const octx = off.getContext('2d')
      const grad = octx.createRadialGradient(32, 32, 0, 32, 32, 32)
      grad.addColorStop(0, color)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      octx.fillStyle = grad
      octx.fillRect(0, 0, 64, 64)
      haloSprites.set(color, off)
      return off
    }
    palettes.forEach((p) => getHaloSprite(p[1]))

    // Pre-bake tiny curved tulip/rose petal sprites once (zero DOM nodes, zero CSS blur!)
    const petalSprites = petals ? PETAL_COLORS.map((hex) => {
      const off = document.createElement('canvas')
      off.width = 28
      off.height = 28
      const pctx = off.getContext('2d')
      pctx.translate(14, 14)
      const g = pctx.createRadialGradient(-2, -3, 1, 0, 0, 12)
      g.addColorStop(0, '#fff5f8')
      g.addColorStop(0.28, hex)
      g.addColorStop(1, hex)
      pctx.fillStyle = g
      pctx.beginPath()
      pctx.moveTo(0, -11)
      pctx.bezierCurveTo(10, -7, 10, 7, 0, 11)
      pctx.bezierCurveTo(-10, 7, -10, -7, 0, -11)
      pctx.closePath()
      pctx.fill()
      return off
    }) : []

    let width = window.innerWidth
    let height = window.innerHeight

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Pre-seed lightweight falling petal pool
    const petalCount = petals ? Math.round((isMobile ? 42 : 76) * petalScale) : 0
    const petalList = Array.from({ length: petalCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height - height * 0.25,
      vy: 42 + Math.random() * 56,
      vx: (Math.random() - 0.5) * 28,
      swayAmp: 18 + Math.random() * 28,
      swayFreq: 1.1 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 2.4,
      scale: 0.45 + Math.random() * 0.52,
      alpha: 0.62 + Math.random() * 0.34,
      sprite: petalSprites[i % petalSprites.length],
    }))

    const rockets = []
    const sparks = []
    const flashes = []

    const detonate = (x, y, palette) => {
      flashes.push({
        x,
        y,
        sprite: getHaloSprite(palette[1]),
        radius: isMobile ? 96 : 165,
        life: 0,
        maxLife: 0.3,
      })

      const doubleRing = Math.random() < 0.62
      const count = Math.min(burstCountBase, Math.max(16, maxSparks - sparks.length))
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16
        const speed = (isMobile ? 148 : 220) * (0.52 + Math.random() * 0.72)
        sparks.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: palette[i % palette.length],
          size: 1.55 + Math.random() * 1.75,
          life: 0,
          maxLife: 0.96 + Math.random() * 0.72,
          gravity: 108 + Math.random() * 48,
          twinkle: Math.random() * Math.PI * 2,
        })
      }

      if (doubleRing && sparks.length < maxSparks - 14) {
        const innerCount = isMobile ? 14 : 26
        const innerColor = palette[0]
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount
          const speed = (isMobile ? 76 : 116) * (0.85 + Math.random() * 0.3)
          sparks.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: innerColor,
            size: 1.35 + Math.random() * 1.15,
            life: 0,
            maxLife: 0.74 + Math.random() * 0.34,
            gravity: 78,
            twinkle: Math.random() * Math.PI * 2,
          })
        }
      }
    }

    const launchRocket = (zone = 'any') => {
      let targetX
      if (zone === 'left') targetX = width * (0.08 + Math.random() * 0.24)
      else if (zone === 'right') targetX = width * (0.68 + Math.random() * 0.24)
      else if (edgeBias) {
        targetX = Math.random() < 0.5
          ? width * (0.08 + Math.random() * 0.25)
          : width * (0.67 + Math.random() * 0.25)
      } else {
        targetX = width * (0.1 + Math.random() * 0.8)
      }

      const startX = targetX + (Math.random() - 0.5) * width * 0.08
      const startY = height + 16
      const targetY = edgeBias
        ? height * (0.1 + Math.random() * 0.34)
        : height * (0.1 + Math.random() * 0.44)
      const palette = palettes[Math.floor(Math.random() * palettes.length)]
      const duration = 0.42 + Math.random() * 0.22

      rockets.push({
        x: startX,
        y: startY,
        px: startX,
        py: startY,
        vx: (targetX - startX) / duration,
        vy: (targetY - startY) / duration,
        targetY,
        palette,
        life: 0,
        maxLife: duration,
      })
    }

    // Lush opening multi-burst salvo immediately!
    detonate(width * 0.18, height * 0.24, palettes[0])
    detonate(width * 0.82, height * 0.26, palettes[1 % palettes.length])
    if (!edgeBias) detonate(width * 0.5, height * 0.2, palettes[2 % palettes.length])
    launchRocket('left')
    launchRocket('right')
    if (!isMobile && burstIntensity > 1.1) launchRocket(edgeBias ? 'left' : 'any')

    let lastTime = performance.now()
    let spawnTimer = 0.26
    let rafId = 0

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick)
      const elapsedMs = now - lastTime
      if (elapsedMs < frameIntervalMs) return
      const dt = Math.min(0.045, elapsedMs / 1000)
      lastTime = now
      const tSec = now * 0.001

      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
      ctx.fillRect(0, 0, width, height)

      // Richer spawn pacing scaled cleanly by burstIntensity
      spawnTimer -= dt
      if (spawnTimer <= 0) {
        const pick = Math.random()
        if (pick < 0.36) launchRocket('left')
        else if (pick < 0.72) launchRocket('right')
        else launchRocket('any')
        if ((!isMobile && Math.random() < 0.58) || (isMobile && Math.random() < 0.32 * burstIntensity)) {
          launchRocket(pick < 0.5 ? 'right' : 'left')
        }
        const baseGap = (isMobile ? 0.56 : 0.36) / Math.max(0.8, Math.min(1.5, burstIntensity))
        spawnTimer = baseGap + Math.random() * 0.24
      }

      // Draw pre-baked falling tulip/rose petals cleanly in source-over
      if (petalList.length) {
        ctx.globalCompositeOperation = 'source-over'
        for (let i = 0; i < petalList.length; i++) {
          const p = petalList[i]
          p.y += p.vy * dt
          p.x += (p.vx + Math.sin(tSec * p.swayFreq + p.phase) * p.swayAmp) * dt
          p.rot += p.vRot * dt
          if (p.y > height + 24) {
            p.y = -24
            p.x = Math.random() * width
          }
          if (p.x < -28) p.x = width + 24
          else if (p.x > width + 28) p.x = -24

          const flutter = 0.55 + 0.45 * Math.abs(Math.cos(tSec * 2.1 + p.phase))
          ctx.save()
          ctx.globalAlpha = p.alpha
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          ctx.scale(p.scale, p.scale * flutter)
          ctx.drawImage(p.sprite, -14, -14)
          ctx.restore()
        }
      }

      ctx.globalCompositeOperation = 'lighter'

      // Blit pre-baked radial halo sprites (ultra cheap!)
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        f.life += dt
        if (f.life >= f.maxLife) {
          flashes.splice(i, 1)
          continue
        }
        const p = f.life / f.maxLife
        const r = f.radius * (0.45 + 0.55 * p)
        ctx.globalAlpha = (1 - p) * 0.34
        ctx.drawImage(f.sprite, f.x - r, f.y - r, r * 2, r * 2)
      }

      // Rising rockets
      ctx.lineCap = 'round'
      ctx.lineWidth = 2.4
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]
        r.px = r.x
        r.py = r.y
        r.life += dt
        r.x += r.vx * dt
        r.y += r.vy * dt

        ctx.globalAlpha = 0.92
        ctx.strokeStyle = r.palette[0]
        ctx.beginPath()
        ctx.moveTo(r.px, r.py)
        ctx.lineTo(r.x, r.y)
        ctx.stroke()

        if (r.life >= r.maxLife || r.y <= r.targetY) {
          detonate(r.x, r.y, r.palette)
          rockets.splice(i, 1)
        }
      }

      const dragStep = Math.pow(0.968, dt * 60)

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.life += dt
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1)
          continue
        }
        s.px = s.x
        s.py = s.y
        s.vx *= dragStep
        s.vy = s.vy * dragStep + s.gravity * dt
        s.x += s.vx * dt
        s.y += s.vy * dt

        const progress = s.life / s.maxLife
        const fade = (1 - progress) * (1 - progress * 0.42)
        const twinkle = progress > 0.58 ? 0.68 + 0.32 * Math.sin(now * 0.024 + s.twinkle) : 1
        ctx.globalAlpha = Math.max(0, fade * twinkle)
        ctx.strokeStyle = s.color
        ctx.lineWidth = s.size * (1 - progress * 0.5)
        ctx.beginPath()
        ctx.moveTo(s.px, s.py)
        ctx.lineTo(s.x, s.y)
        ctx.stroke()
      }

      // Single batched white pinpoint spark-head pass (1 fill call per frame!)
      ctx.globalAlpha = 0.88
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i]
        if (s.life / s.maxLife >= 0.74) continue
        const r = s.size * 0.5
        ctx.moveTo(s.x + r, s.y)
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2)
      }
      ctx.fill()

      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      haloSprites.clear()
    }
  }, [active, burstIntensity, edgeBias, maxFps, palettes, petalScale, petals])

  return (
    <canvas
      ref={fxCanvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[5] h-full w-full transition-opacity duration-500 ${
        active ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    />
  )
}
