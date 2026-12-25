import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { BIRTHDAY_NICKNAMES } from './worldConfig'

const TRIGGER_PROGRESS = 0.72 // starts shooting skyshots continuously as you approach the Celebration Area

const PALETTES = [
  ['#ffd87a', '#fff4cc', '#ffab3d'], // warm gold & champagne
  ['#ff4d7d', '#ffc2d6', '#ff8fb0'], // crimson rose & blush
  ['#b983ff', '#f0ddff', '#7ac8ff'], // violet & sky
  ['#ff6b4a', '#ffd36b', '#fff5de'], // coral sunset & gold
  ['#6ef2b8', '#d9ffe8', '#ffd87a'], // mint emerald & gold
]

const vertexShader = `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(-mvPosition.z, 1.0)), 0.0, 42.0);
  }
`

const fragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float core = pow(max(0.0, 1.0 - d), 2.2);
    float halo = pow(max(0.0, 1.0 - d), 1.1) * 0.55;
    float alpha = (core + halo) * vAlpha;
    gl_FragColor = vec4(vColor * (1.2 + core * 1.15), alpha);
  }
`

function paintNicknameCanvas(canvas, text, glowColor) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Auto-fit font cleanly so even longer nicknames never clip
  let fontSize = Math.round(h * 0.46)
  ctx.font = `${fontSize}px "Great Vibes", "Segoe Script", cursive`
  const maxW = w * 0.84
  const measured = ctx.measureText(text).width
  if (measured > maxW) {
    fontSize = Math.max(Math.round(h * 0.24), Math.floor(fontSize * (maxW / measured)))
    ctx.font = `${fontSize}px "Great Vibes", "Segoe Script", cursive`
  }

  // Outer firework-matched glow
  ctx.shadowColor = glowColor
  ctx.shadowBlur = h * 0.16
  ctx.fillStyle = glowColor
  ctx.fillText(text, w / 2, h / 2)

  // Luminous bright center stroke/fill
  ctx.shadowColor = '#fff7d6'
  ctx.shadowBlur = h * 0.055
  ctx.fillStyle = '#fffcf2'
  ctx.fillText(text, w / 2, h / 2)
  ctx.restore()
}

export default function SkyshotFireworks({ mobile, welcomeStarted }) {
  const maxParticles = mobile ? 320 : 720
  const maxRockets = mobile ? 3 : 5
  const maxLabels = mobile ? 3 : 5

  const sys = useMemo(() => {
    const positions = new Float32Array(maxParticles * 3)
    const colors = new Float32Array(maxParticles * 3)
    const sizes = new Float32Array(maxParticles)
    const alphas = new Float32Array(maxParticles)

    const geometry = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(positions, 3)
    const colAttr = new THREE.BufferAttribute(colors, 3)
    const sizeAttr = new THREE.BufferAttribute(sizes, 1)
    const alphaAttr = new THREE.BufferAttribute(alphas, 1)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    sizeAttr.setUsage(THREE.DynamicDrawUsage)
    alphaAttr.setUsage(THREE.DynamicDrawUsage)

    geometry.setAttribute('position', posAttr)
    geometry.setAttribute('aColor', colAttr)
    geometry.setAttribute('aSize', sizeAttr)
    geometry.setAttribute('aAlpha', alphaAttr)

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })

    // Pre-allocated particle pool (0 GC during animation!)
    const pool = Array.from({ length: maxParticles }, () => ({
      active: false,
      isRocket: false,
      age: 0,
      life: 1,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 1,
      b: 1,
      size: 2,
      twinklePhase: 0,
      twinkle: false,
    }))

    // Reusable skyshot nickname sprite pool (zero per-blast GPU allocation!)
    const labels = Array.from({ length: maxLabels }, () => {
      const canvas = document.createElement('canvas')
      canvas.width = mobile ? 512 : 768
      canvas.height = mobile ? 160 : 240
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearFilter
      texture.magFilter = THREE.LinearFilter
      texture.generateMipmaps = false
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      })
      const sprite = new THREE.Sprite(mat)
      sprite.visible = false
      return {
        canvas,
        texture,
        material: mat,
        sprite,
        active: false,
        age: 0,
        life: 2.8,
        x: 0,
        y: 0,
        z: 0,
      }
    })

    const rockets = []
    return {
      geometry,
      material,
      posAttr,
      colAttr,
      sizeAttr,
      alphaAttr,
      positions,
      colors,
      sizes,
      alphas,
      pool,
      labels,
      rockets,
    }
  }, [maxLabels, maxParticles, mobile])

  const cursorRef = useRef(0)
  const labelCursorRef = useRef(0)
  const nicknameIndexRef = useRef(0)
  const spawnTimerRef = useRef(0.15)
  const colorObj = useMemo(() => new THREE.Color(), [])

  useEffect(() => () => {
    sys.geometry.dispose()
    sys.material.dispose()
    sys.labels.forEach((lbl) => {
      lbl.texture.dispose()
      lbl.material.dispose()
    })
  }, [sys])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const active = welcomeStarted || (scrollState.worldMode && scrollState.cameraPathProgress >= TRIGGER_PROGRESS)

    const alloc = () => {
      for (let step = 0; step < maxParticles; step++) {
        const idx = (cursorRef.current + step) % maxParticles
        if (!sys.pool[idx].active) {
          cursorRef.current = (idx + 1) % maxParticles
          return sys.pool[idx]
        }
      }
      const idx = cursorRef.current
      cursorRef.current = (idx + 1) % maxParticles
      return sys.pool[idx]
    }

    const spawnLabel = (rx, ry, rz, glowColor) => {
      let slot = null
      for (let step = 0; step < maxLabels; step++) {
        const idx = (labelCursorRef.current + step) % maxLabels
        if (!sys.labels[idx].active) {
          labelCursorRef.current = (idx + 1) % maxLabels
          slot = sys.labels[idx]
          break
        }
      }
      if (!slot) {
        slot = sys.labels[labelCursorRef.current]
        labelCursorRef.current = (labelCursorRef.current + 1) % maxLabels
      }
      const nickname = BIRTHDAY_NICKNAMES[nicknameIndexRef.current % BIRTHDAY_NICKNAMES.length]
      nicknameIndexRef.current = (nicknameIndexRef.current + 1) % BIRTHDAY_NICKNAMES.length

      paintNicknameCanvas(slot.canvas, nickname, glowColor)
      slot.texture.needsUpdate = true
      slot.active = true
      slot.age = 0
      slot.life = 2.85
      slot.x = rx
      slot.y = ry
      slot.z = rz + 0.6 // slightly in front of particles so text reads crisp inside the burst!
      slot.sprite.position.set(slot.x, slot.y, slot.z)
      slot.sprite.visible = true
      slot.material.opacity = 0
    }

    const explode = (rx, ry, rz, palette) => {
      const burstCount = mobile ? 66 : 118
      const baseSpeed = mobile ? 7.8 : 9.2
      for (let i = 0; i < burstCount; i++) {
        const p = alloc()
        // Uniform spherical distribution for classic round skyshot peony/chrysanthemum burst
        const u = Math.random()
        const v = Math.random()
        const theta = u * Math.PI * 2
        const phi = Math.acos(2 * v - 1)
        const speed = baseSpeed * (0.48 + Math.random() * 0.62)
        const sinP = Math.sin(phi)
        p.active = true
        p.isRocket = false
        p.age = 0
        p.life = 1.45 + Math.random() * 0.95
        p.x = rx
        p.y = ry
        p.z = rz
        p.vx = sinP * Math.cos(theta) * speed
        p.vy = Math.cos(phi) * speed
        p.vz = sinP * Math.sin(theta) * speed * 0.55

        colorObj.set(palette[i % palette.length])
        p.r = colorObj.r
        p.g = colorObj.g
        p.b = colorObj.b
        p.size = (mobile ? 2.8 : 3.2) + Math.random() * 2.1
        p.twinklePhase = Math.random() * Math.PI * 2
        p.twinkle = i % 3 === 0
      }

      // Bright white-gold core flash
      const flash = alloc()
      flash.active = true
      flash.isRocket = false
      flash.age = 0
      flash.life = 0.34
      flash.x = rx
      flash.y = ry
      flash.z = rz
      flash.vx = 0
      flash.vy = 0
      flash.vz = 0
      flash.r = 1
      flash.g = 0.95
      flash.b = 0.78
      flash.size = mobile ? 14 : 18
      flash.twinkle = false

      // Reveal next nickname right in the sky where this skyshot blasted!
      spawnLabel(rx, ry, rz, palette[0])
    }

    // Continuously launch skyshots cleanly visible above the floral arch
    if (active) {
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 && sys.rockets.length < maxRockets) {
        const launchX = (Math.random() - 0.5) * 26
        const launchZ = -86 - Math.random() * 12
        const targetY = 11.5 + Math.random() * 7.5
        const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)]
        sys.rockets.push({
          x: launchX,
          y: 0.4,
          z: launchZ,
          vx: (Math.random() - 0.5) * 2.0,
          vy: 14.5 + Math.random() * 5.0,
          targetY,
          palette,
          trailAccum: 0,
        })
        spawnTimerRef.current = mobile ? (1.25 + Math.random() * 0.75) : (0.9 + Math.random() * 0.55)
      }
    }

    // Update rising rockets + golden spark tails
    for (let i = sys.rockets.length - 1; i >= 0; i--) {
      const r = sys.rockets[i]
      r.x += r.vx * dt
      r.y += r.vy * dt
      r.vy -= 2.4 * dt

      r.trailAccum += dt
      if (r.trailAccum >= 0.025) {
        r.trailAccum = 0
        const t = alloc()
        t.active = true
        t.isRocket = true
        t.age = 0
        t.life = 0.48
        t.x = r.x + (Math.random() - 0.5) * 0.14
        t.y = r.y
        t.z = r.z + (Math.random() - 0.5) * 0.14
        t.vx = (Math.random() - 0.5) * 0.45
        t.vy = -1.2 - Math.random() * 0.9
        t.vz = (Math.random() - 0.5) * 0.45
        t.r = 1.0
        t.g = 0.84
        t.b = 0.48
        t.size = mobile ? 3.2 : 3.8
        t.twinkle = false
      }

      if (r.y >= r.targetY || r.vy <= 3.5) {
        explode(r.x, r.y, r.z, r.palette)
        sys.rockets.splice(i, 1)
      }
    }

    // Update all firework particles into typed arrays
    const { pool, positions, colors, sizes, alphas } = sys
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i]
      const i3 = i * 3
      if (!p.active) {
        alphas[i] = 0
        positions[i3 + 1] = -999
        continue
      }
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        alphas[i] = 0
        positions[i3 + 1] = -999
        continue
      }

      const lifeT = p.age / p.life
      if (!p.isRocket) {
        const drag = Math.exp(-dt * 1.45)
        p.vx *= drag
        p.vy *= drag
        p.vz *= drag
        p.vy -= 2.85 * dt
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt

      positions[i3] = p.x
      positions[i3 + 1] = p.y
      positions[i3 + 2] = p.z
      colors[i3] = p.r
      colors[i3 + 1] = p.g
      colors[i3 + 2] = p.b

      let fade = 1 - lifeT * lifeT
      if (p.twinkle && lifeT > 0.35) {
        fade *= 0.45 + 0.55 * Math.sin(p.age * 28 + p.twinklePhase) ** 2
      }
      alphas[i] = Math.max(0, fade)
      sizes[i] = p.size * (p.isRocket ? (1 - lifeT * 0.5) : (1 - lifeT * 0.32))
    }

    // Update floating skyshot nickname sprites
    for (let i = 0; i < maxLabels; i++) {
      const lbl = sys.labels[i]
      if (!lbl.active) continue
      lbl.age += dt
      if (lbl.age >= lbl.life) {
        lbl.active = false
        lbl.sprite.visible = false
        lbl.material.opacity = 0
        continue
      }
      const lt = lbl.age / lbl.life
      let alpha = 1
      let grow = 1
      if (lt < 0.14) {
        const t = lt / 0.14
        const ease = 1 - (1 - t) ** 3
        alpha = ease
        grow = 0.45 + ease * 0.65
      } else if (lt > 0.66) {
        const t = (lt - 0.66) / 0.34
        alpha = 1 - t * t
        grow = 1.1 + t * 0.16
      } else {
        grow = 1.1
      }
      const baseW = mobile ? 9.8 : 11.4
      const baseH = baseW * (1 / 3.2)
      lbl.sprite.scale.set(baseW * grow, baseH * grow, 1)
      lbl.sprite.position.set(lbl.x, lbl.y + lt * 1.85, lbl.z)
      lbl.material.opacity = Math.max(0, Math.min(1, alpha))
    }

    sys.posAttr.needsUpdate = true
    sys.colAttr.needsUpdate = true
    sys.sizeAttr.needsUpdate = true
    sys.alphaAttr.needsUpdate = true
  })

  return (
    <group name="skyshot-fireworks">
      <points geometry={sys.geometry} material={sys.material} frustumCulled={false} />
      {sys.labels.map((lbl, idx) => (
        <primitive key={idx} object={lbl.sprite} />
      ))}
    </group>
  )
}
