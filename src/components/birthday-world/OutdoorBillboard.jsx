import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  BILLBOARD_PLACEMENT,
  BILLBOARD_VIDEO_URL,
  BIRTHDAY_NICKNAMES,
} from './worldConfig'
import { MINI_CARD_URLS } from '../../lib/miniCardImages'
import { getGraphicsProfile, getSafeAnisotropy } from '../../lib/graphicsProfile'

const NICKNAME_CYCLE = 3.2
const PHOTO_HOLD_SEC = 4.2
const PHOTO_FADE_SEC = 1.1

function drawCoverImage(ctx, img, w, h, alpha, zoom = 1) {
  if (!img?.complete || !img.naturalWidth || !img.naturalHeight || alpha <= 0.005) return
  const imgRatio = img.naturalWidth / img.naturalHeight
  const boxRatio = w / h
  let dw = w
  let dh = h
  if (imgRatio > boxRatio) {
    dh = h
    dw = h * imgRatio
  } else {
    dw = w
    dh = w / imgRatio
  }
  dw *= zoom
  dh *= zoom
  const dx = (w - dw) * 0.5
  const dy = (h - dh) * 0.5
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.drawImage(img, dx, dy, dw, dh)
  ctx.restore()
}

function drawHeart(ctx, x, y, size, color, alpha) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.beginPath()
  ctx.moveTo(0, 0.35)
  ctx.bezierCurveTo(-0.5, -0.15, -1.0, 0.3, -0.5, 0.85)
  ctx.lineTo(0, 1.35)
  ctx.lineTo(0.5, 0.85)
  ctx.bezierCurveTo(1.0, 0.3, 0.5, -0.15, 0, 0.35)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function createParticles(count) {
  const items = []
  let seed = 4219
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < count; i++) {
    items.push({
      x: rand(),
      y: rand(),
      speed: 0.02 + rand() * 0.04,
      size: 0.008 + rand() * 0.016,
      phase: rand() * Math.PI * 2,
      drift: (rand() - 0.5) * 0.025,
      heart: i % 3 === 0,
      hue: i % 2 === 0 ? '#ffd7e4' : '#ffe3ad',
    })
  }
  return items
}

function drawAnimatedFrame(ctx, w, h, time, particles, nicknameList, slideState, mobile = false) {
  const glowScale = mobile ? 0.35 : 1
  // Deep romantic velvet backdrop with breathing glow
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.9)
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, '#140814')
  bg.addColorStop(0.32, '#2d0f27')
  bg.addColorStop(0.66, '#431430')
  bg.addColorStop(1, '#190817')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Continuous smooth full-screen looping mini-cards background at 40% opacity
  if (slideState?.curImg) {
    const localT = slideState.elapsed
    const fadeStart = PHOTO_HOLD_SEC - PHOTO_FADE_SEC
    const zoom = 1.0 + (localT / PHOTO_HOLD_SEC) * 0.06
    if (localT >= fadeStart && slideState.nextImg?.complete) {
      const f = Math.min(1, (localT - fadeStart) / PHOTO_FADE_SEC)
      const ease = f * f * (3 - 2 * f)
      drawCoverImage(ctx, slideState.curImg, w, h, 0.4 * (1 - ease), zoom)
      drawCoverImage(ctx, slideState.nextImg, w, h, 0.4 * ease, 1.0 + ease * 0.015)
    } else {
      drawCoverImage(ctx, slideState.curImg, w, h, 0.4, zoom)
    }
  }

  // Soft ambient radial glow behind main text
  const glow = ctx.createRadialGradient(
    w * 0.5,
    h * (0.5 + Math.sin(time * 0.6) * 0.03),
    h * 0.06,
    w * 0.5,
    h * 0.5,
    w * (0.48 + pulse * 0.06),
  )
  glow.addColorStop(0, 'rgba(255, 138, 184, 0.36)')
  glow.addColorStop(0.45, 'rgba(189, 72, 130, 0.16)')
  glow.addColorStop(1, 'rgba(20, 8, 20, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Soft bokeh & floating hearts
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    const y = (1.1 - ((p.y + time * p.speed) % 1.2)) * h
    const x = (p.x + Math.sin(time * 0.7 + p.phase) * p.drift) * w
    const twinkle = 0.35 + 0.65 * Math.sin(time * 1.9 + p.phase) ** 2
    if (p.heart) {
      drawHeart(ctx, x, y, h * p.size * 1.45, p.hue, 0.18 + twinkle * 0.28)
    } else {
      const r = h * p.size
      const orb = ctx.createRadialGradient(x, y, 0, x, y, r * 2.1)
      orb.addColorStop(0, `rgba(255, 224, 210, ${0.42 * twinkle})`)
      orb.addColorStop(1, 'rgba(255, 190, 215, 0)')
      ctx.fillStyle = orb
      ctx.beginPath()
      ctx.arc(x, y, r * 2.1, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Luminous thin inner decorative frame
  const padX = w * 0.036
  const padY = h * 0.055
  ctx.save()
  ctx.strokeStyle = `rgba(247, 215, 160, ${0.46 + pulse * 0.22})`
  ctx.lineWidth = Math.max(1.8, h * 0.005)
  ctx.strokeRect(padX, padY, w - padX * 2, h - padY * 2)
  ctx.strokeStyle = 'rgba(255, 194, 214, 0.28)'
  ctx.lineWidth = Math.max(1, h * 0.0028)
  ctx.strokeRect(padX + h * 0.02, padY + h * 0.02, w - (padX + h * 0.02) * 2, h - (padY + h * 0.02) * 2)
  ctx.restore()

  // Corner hearts
  drawHeart(ctx, padX + h * 0.075, padY + h * 0.06, h * 0.026, '#f6b3c9', 0.88)
  drawHeart(ctx, w - padX - h * 0.075, padY + h * 0.06, h * 0.026, '#f6b3c9', 0.88)
  drawHeart(ctx, padX + h * 0.075, h - padY - h * 0.1, h * 0.026, '#f6b3c9', 0.88)
  drawHeart(ctx, w - padX - h * 0.075, h - padY - h * 0.1, h * 0.026, '#f6b3c9', 0.88)

  // Date label at top
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `500 ${Math.round(h * 0.048)}px "Hanken Grotesk", sans-serif`
  ctx.fillStyle = '#f5d9a1'
  ctx.shadowColor = 'rgba(255, 200, 120, 0.45)'
  ctx.shadowBlur = h * 0.03 * glowScale
  ctx.fillText('28  •  12  •  2026', w * 0.5, h * 0.15)
  ctx.restore()

  // Top greeting in Quiska-style curled serif font
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const fontStack = '"Quiska", "Emilys Candy", Georgia, serif'
  let greetingSize = Math.round(h * 0.16)
  ctx.font = `${greetingSize}px ${fontStack}`
  const gMeasured = ctx.measureText('Happiest Birthday').width
  if (gMeasured > w * 0.86) {
    greetingSize = Math.max(Math.round(h * 0.1), Math.floor(greetingSize * ((w * 0.86) / gMeasured)))
    ctx.font = `${greetingSize}px ${fontStack}`
  }
  const titleScale = 1 + Math.sin(time * 1.4) * 0.02
  ctx.translate(w * 0.5, h * 0.34)
  ctx.scale(titleScale, titleScale)
  ctx.shadowColor = 'rgba(255, 130, 178, 0.85)'
  ctx.shadowBlur = h * 0.075 * glowScale
  ctx.fillStyle = '#fff3f6'
  ctx.fillText('Happiest Birthday', 0, 0)
  ctx.restore()

  // Glowing divider line with heart center
  const divY = h * 0.485
  const lineHalf = w * 0.3
  ctx.save()
  const lineGrad = ctx.createLinearGradient(w * 0.5 - lineHalf, divY, w * 0.5 + lineHalf, divY)
  lineGrad.addColorStop(0, 'rgba(247, 215, 160, 0)')
  lineGrad.addColorStop(0.5, 'rgba(247, 215, 160, 0.88)')
  lineGrad.addColorStop(1, 'rgba(247, 215, 160, 0)')
  ctx.strokeStyle = lineGrad
  ctx.lineWidth = Math.max(1.5, h * 0.0045)
  ctx.beginPath()
  ctx.moveTo(w * 0.5 - lineHalf, divY)
  ctx.lineTo(w * 0.5 + lineHalf, divY)
  ctx.stroke()
  drawHeart(ctx, w * 0.5, divY - h * 0.022, h * 0.032, '#ff8eb8', 0.96)
  ctx.restore()

  // Looping animated nicknames
  const totalTime = Math.max(0, time)
  const index = Math.floor(totalTime / NICKNAME_CYCLE) % nicknameList.length
  const localT = (totalTime % NICKNAME_CYCLE) / NICKNAME_CYCLE
  let alpha = 1
  let offsetY = 0
  let scale = 1

  if (localT < 0.2) {
    const t = localT / 0.2
    const ease = 1 - (1 - t) ** 3
    alpha = ease
    offsetY = (1 - ease) * h * 0.06
    scale = 0.86 + ease * 0.14
  } else if (localT > 0.8) {
    const t = (localT - 0.8) / 0.2
    const ease = t * t
    alpha = 1 - ease
    offsetY = -ease * h * 0.05
    scale = 1 + ease * 0.07
  } else {
    scale = 1 + Math.sin((localT - 0.2) / 0.6 * Math.PI) * 0.045
  }

  const nickname = nicknameList[index]
  ctx.save()
  ctx.globalAlpha = THREE.MathUtils.clamp(alpha, 0, 1)
  ctx.translate(w * 0.5, h * 0.665 + offsetY)
  ctx.scale(scale, scale)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Auto-fit font size for longer nicknames so nothing ever clips
  const nickFontStack = '"Quiska", "Emilys Candy", Georgia, serif'
  let nickSize = Math.round(h * 0.185)
  ctx.font = `${nickSize}px ${nickFontStack}`
  const maxTextW = w * 0.82
  const measured = ctx.measureText(nickname).width
  if (measured > maxTextW) {
    nickSize = Math.max(Math.round(h * 0.095), Math.floor(nickSize * (maxTextW / measured)))
    ctx.font = `${nickSize}px ${nickFontStack}`
  }

  ctx.shadowColor = 'rgba(255, 198, 128, 0.82)'
  ctx.shadowBlur = h * 0.085 * glowScale
  const nickGrad = ctx.createLinearGradient(0, -nickSize * 0.5, 0, nickSize * 0.5)
  nickGrad.addColorStop(0, '#fff9ec')
  nickGrad.addColorStop(0.55, '#ffd7e4')
  nickGrad.addColorStop(1, '#f3b768')
  ctx.fillStyle = nickGrad
  ctx.fillText(nickname, 0, 0)
  ctx.restore()

  // Pulsing twin heart accents beside bottom text
  const heartBeat = 1 + 0.16 * Math.max(0, Math.sin(time * 3.8)) ** 4
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `${Math.round(h * 0.062)}px "Quiska", "Emilys Candy", Georgia, serif`
  ctx.fillStyle = 'rgba(255, 228, 214, 0.88)'
  ctx.shadowColor = 'rgba(255, 170, 200, 0.45)'
  ctx.shadowBlur = h * 0.025 * glowScale
  ctx.fillText('Forever & Always', w * 0.5, h * 0.845)
  ctx.shadowColor = 'rgba(255, 110, 165, 0.8)'
  ctx.shadowBlur = h * 0.035 * glowScale
  drawHeart(ctx, w * 0.34, h * 0.822, h * 0.024 * heartBeat, '#ff7ca9', 0.92)
  drawHeart(ctx, w * 0.66, h * 0.822, h * 0.024 * heartBeat, '#ff7ca9', 0.92)
  ctx.restore()

  // Subtle LED horizontal scanlines for billboard realism
  ctx.fillStyle = 'rgba(0, 0, 0, 0.11)'
  const step = Math.max(3, Math.round(h / 120))
  for (let y = 0; y < h; y += step) {
    ctx.fillRect(0, y, w, 1)
  }
}

export default function OutdoorBillboard({ mobile, welcomeStarted }) {
  const gl = useThree((state) => state.gl)
  const {
    position,
    rotationY,
    screenWidth,
    screenHeight,
    poleHeight,
  } = BILLBOARD_PLACEMENT

  const bezelThickness = 0.09
  const trimThickness = 0.045
  const cabinetDepth = 0.38
  const innerW = screenWidth + bezelThickness * 2
  const innerH = screenHeight + bezelThickness * 2
  const outerW = innerW + trimThickness * 2
  const outerH = innerH + trimThickness * 2
  const cabinetCenterY = poleHeight + outerH / 2

  const [videoTexture, setVideoTexture] = useState(null)
  const animTime = useRef(0)
  const frameAccum = useRef(0)
  // Sliding 2-image cache keeps memory flat over unlimited looping (never decodes all 39 at once)
  const slideRef = useRef({ index: 0, elapsed: 0, curImg: null, nextImg: null })

  useEffect(() => {
    if (!MINI_CARD_URLS.length) return undefined
    let alive = true
    const loadImg = (url) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      return img
    }
    const st = slideRef.current
    st.index = 0
    st.elapsed = 0
    st.curImg = loadImg(MINI_CARD_URLS[0])
    st.nextImg = loadImg(MINI_CARD_URLS[1 % MINI_CARD_URLS.length])

    return () => {
      alive = false
      if (st.curImg) st.curImg.src = ''
      if (st.nextImg) st.nextImg.src = ''
      st.curImg = null
      st.nextImg = null
      void alive
    }
  }, [])

  const canvasData = useMemo(() => {
    const w = 960
    const h = 540
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    const particles = createParticles(mobile ? 18 : 34)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false
    drawAnimatedFrame(ctx, w, h, 0.9, particles, BIRTHDAY_NICKNAMES)
    texture.needsUpdate = true
    return { canvas, ctx, w, h, particles, texture }
  }, [mobile])

  useEffect(() => {
    canvasData.texture.anisotropy = getSafeAnisotropy(gl, getGraphicsProfile(mobile).textAnisotropy)
    let alive = true
    document.fonts?.ready?.then(() => {
      if (!alive) return
      drawAnimatedFrame(canvasData.ctx, canvasData.w, canvasData.h, Math.max(0.9, animTime.current), canvasData.particles, BIRTHDAY_NICKNAMES)
      canvasData.texture.needsUpdate = true
    })
    return () => {
      alive = false
      canvasData.texture.dispose()
    }
  }, [canvasData, gl, mobile])

  useEffect(() => {
    if (!BILLBOARD_VIDEO_URL) return undefined
    const video = document.createElement('video')
    video.src = BILLBOARD_VIDEO_URL
    video.crossOrigin = 'anonymous'
    video.loop = true
    video.muted = true
    video.playsInline = true
    video.preload = 'metadata'

    const texture = new THREE.VideoTexture(video)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter

    const onReady = () => {
      setVideoTexture(texture)
      video.play().catch(() => {})
    }
    const onError = () => {
      texture.dispose()
      setVideoTexture(null)
    }

    video.addEventListener('loadeddata', onReady, { once: true })
    video.addEventListener('error', onError, { once: true })
    video.load()

    return () => {
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('error', onError)
      video.pause()
      video.src = ''
      texture.dispose()
      setVideoTexture(null)
    }
  }, [])

  useFrame((_, delta) => {
    if (videoTexture) return
    const dt = Math.min(delta, 0.05)
    animTime.current += dt

    // Advance sliding 2-image slideshow smoothly (only 2 images kept decoded in memory)
    const st = slideRef.current
    if (MINI_CARD_URLS.length && st.curImg) {
      st.elapsed += dt
      if (st.elapsed >= PHOTO_HOLD_SEC) {
        st.elapsed -= PHOTO_HOLD_SEC
        st.index = (st.index + 1) % MINI_CARD_URLS.length
        const nextUrl = MINI_CARD_URLS[(st.index + 1) % MINI_CARD_URLS.length]
        if (st.curImg) st.curImg.src = ''
        st.curImg = st.nextImg
        const preload = new Image()
        preload.decoding = 'async'
        preload.src = nextUrl
        st.nextImg = preload
      }
    }

    frameAccum.current += dt
    const targetInterval = mobile ? 1 / 12 : 1 / 24
    if (frameAccum.current < targetInterval) return
    frameAccum.current = 0
    drawAnimatedFrame(
      canvasData.ctx,
      canvasData.w,
      canvasData.h,
      animTime.current,
      canvasData.particles,
      BIRTHDAY_NICKNAMES,
      st,
      mobile,
    )
    canvasData.texture.needsUpdate = true
  })

  const activeMap = videoTexture || canvasData.texture
  const boltOffsets = mobile
    ? [[-0.31, -0.31], [0.31, -0.31], [-0.31, 0.31], [0.31, 0.31]]
    : [
      [-0.31, -0.31], [0, -0.31], [0.31, -0.31],
      [-0.31, 0], [0.31, 0],
      [-0.31, 0.31], [0, 0.31], [0.31, 0.31],
    ]

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="outdoor-led-billboard">
      {/* Concrete ground plinth */}
      <mesh position={[0, -0.09, 0]} receiveShadow={!mobile} castShadow={!mobile}>
        <boxGeometry args={[1.45, 0.28, 1.45]} />
        <meshStandardMaterial color="#8a8c89" roughness={0.94} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.07, 0]} receiveShadow={!mobile}>
        <boxGeometry args={[1.18, 0.06, 1.18]} />
        <meshStandardMaterial color="#a1a39f" roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Bolted steel base flange */}
      <mesh position={[0, 0.125, 0]} castShadow={!mobile}>
        <boxGeometry args={[0.84, 0.055, 0.84]} />
        <meshStandardMaterial color="#2f3338" metalness={0.78} roughness={0.42} />
      </mesh>
      {boltOffsets.map(([bx, bz], index) => (
        <mesh key={index} position={[bx, 0.165, bz]}>
          <cylinderGeometry args={[0.028, 0.028, 0.035, 6]} />
          <meshStandardMaterial color="#6e7379" metalness={0.85} roughness={0.32} />
        </mesh>
      ))}

      {/* Base gusset stiffener ribs */}
      {[-1, 1].map((side) => (
        <group key={`gusset-${side}`}>
          <mesh position={[side * 0.26, 0.32, 0]} rotation={[0, 0, side * 0.36]}>
            <boxGeometry args={[0.04, 0.42, 0.18]} />
            <meshStandardMaterial color="#3c4148" metalness={0.76} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.32, side * 0.26]} rotation={[side * -0.36, 0, 0]}>
            <boxGeometry args={[0.18, 0.42, 0.04]} />
            <meshStandardMaterial color="#3c4148" metalness={0.76} roughness={0.42} />
          </mesh>
        </group>
      ))}

      {/* Main steel monopole column */}
      <mesh position={[0, poleHeight / 2 + 0.06, -0.06]} castShadow={!mobile} receiveShadow={!mobile}>
        <boxGeometry args={[0.38, poleHeight + 0.12, 0.38]} />
        <meshStandardMaterial color="#4c525a" metalness={0.74} roughness={0.38} />
      </mesh>
      {/* Subtle light highlight edge panel on column */}
      <mesh position={[0, poleHeight / 2 + 0.06, 0.132]}>
        <planeGeometry args={[0.28, poleHeight - 0.15]} />
        <meshStandardMaterial color="#646b74" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Under-cabinet heavy mounting saddle & T-bracket */}
      <mesh position={[0, poleHeight - 0.08, -0.06]} castShadow={!mobile}>
        <boxGeometry args={[3.1, 0.2, 0.62]} />
        <meshStandardMaterial color="#363b42" metalness={0.8} roughness={0.36} />
      </mesh>
      {[-0.86, 0.86].map((x, index) => (
        <mesh key={`brace-${index}`} position={[x, poleHeight - 0.46, -0.06]} rotation={[0, 0, x < 0 ? 0.92 : -0.92]}>
          <boxGeometry args={[0.12, 1.32, 0.2]} />
          <meshStandardMaterial color="#3b4047" metalness={0.78} roughness={0.4} />
        </mesh>
      ))}

      {/* LED Cabinet Housing */}
      <group position={[0, cabinetCenterY, 0.02]}>
        {/* Rear deep matte cabinet box */}
        <mesh position={[0, 0, -cabinetDepth / 2]} castShadow={!mobile} receiveShadow={!mobile}>
          <boxGeometry args={[innerW + 0.02, innerH + 0.02, cabinetDepth]} />
          <meshStandardMaterial color="#181b1f" metalness={0.62} roughness={0.52} />
        </mesh>

        {/* Rear structural spine & horizontal stiffener rails */}
        {!mobile && (
          <>
            <mesh position={[0, -outerH * 0.16, -cabinetDepth - 0.05]}>
              <boxGeometry args={[0.38, outerH * 0.68, 0.14]} />
              <meshStandardMaterial color="#31363d" metalness={0.78} roughness={0.42} />
            </mesh>
            {[-0.32, 0, 0.32].map((factor, i) => (
              <mesh key={`rail-${i}`} position={[0, outerH * factor, -cabinetDepth - 0.02]}>
                <boxGeometry args={[outerW * 0.88, 0.1, 0.06]} />
                <meshStandardMaterial color="#2a2f35" metalness={0.72} roughness={0.48} />
              </mesh>
            ))}
          </>
        )}

        {/* Matte black inner bezel border */}
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[innerW, innerH, 0.04]} />
          <meshStandardMaterial color="#0e1013" roughness={0.46} metalness={0.38} />
        </mesh>

        {/* Outer brushed-silver aluminum trim frame (4 crisp rails like the reference screen) */}
        <mesh position={[0, outerH / 2 - trimThickness / 2, -0.008]}>
          <boxGeometry args={[outerW, trimThickness, 0.1]} />
          <meshStandardMaterial color="#d9dde2" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[0, -outerH / 2 + trimThickness / 2, -0.008]}>
          <boxGeometry args={[outerW, trimThickness, 0.1]} />
          <meshStandardMaterial color="#cfd4da" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[-outerW / 2 + trimThickness / 2, 0, -0.008]}>
          <boxGeometry args={[trimThickness, outerH, 0.1]} />
          <meshStandardMaterial color="#d9dde2" metalness={0.86} roughness={0.24} />
        </mesh>
        <mesh position={[outerW / 2 - trimThickness / 2, 0, -0.008]}>
          <boxGeometry args={[trimThickness, outerH, 0.1]} />
          <meshStandardMaterial color="#cfd4da" metalness={0.86} roughness={0.24} />
        </mesh>

        {/* Exact 16:9 widescreen LED display surface (clear Z offset eliminates mobile Z-fighting flicker) */}
        <mesh position={[0, 0, 0.052]}>
          <planeGeometry args={[screenWidth, screenHeight]} />
          <meshBasicMaterial
            map={activeMap}
            toneMapped={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>

        {/* Soft subtle ambient glow cast onto ground/surrounding tulips */}
        {!mobile && (
          <pointLight
            position={[0, 0, 1.4]}
            color="#f6a8cb"
            intensity={welcomeStarted ? 2.4 : 1.5}
            distance={9}
            decay={2}
          />
        )}
      </group>
    </group>
  )
}
