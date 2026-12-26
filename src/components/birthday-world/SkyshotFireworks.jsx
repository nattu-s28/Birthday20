import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../../lib/scrollState'
import { BIRTHDAY_NICKNAMES } from './worldConfig'

const TRIGGER_PROGRESS = 0.72 // starts shooting skyshots continuously near the Celebration Area

// Palettes matched to the realistic fireworks reference (warm gold brocade, ruby, sapphire, rose hearts)
const SHELL_PALETTES = {
  chrysanthemum: [
    { head: '#fffdf2', core: '#ffd97d', tail: '#ff7d26', smoke: '#a85a26', label: '#ffe08a' },
    { head: '#fff9e6', core: '#ffc34d', tail: '#f05a1f', smoke: '#994822', label: '#ffd073' },
  ],
  willow: [
    { head: '#fffaf0', core: '#ffd06b', tail: '#e3771e', smoke: '#945624', label: '#ffdc82' },
  ],
  palm: [
    { head: '#fffceb', core: '#ffda78', tail: '#f08224', smoke: '#9c5f28', label: '#ffe291' },
  ],
  peony: [
    { head: '#f5fbff', core: '#66b8ff', tail: '#2864ff', smoke: '#2656a8', label: '#96d0ff' }, // electric sapphire
    { head: '#fff2f4', core: '#ff4769', tail: '#d61838', smoke: '#992438', label: '#ff7d96' }, // ruby crimson
    { head: '#faf5ff', core: '#c496ff', tail: '#763df5', smoke: '#5c32a3', label: '#d8b8ff' }, // royal violet
  ],
  double_heart: [
    { head: '#fff5f8', core: '#ff6696', tail: '#ff9ec2', smoke: '#9c3052', label: '#ff99ba' },
  ],
}

const SHELL_SEQUENCE = [
  'chrysanthemum',
  'double_heart',
  'peony',
  'willow',
  'palm',
  'peony',
  'chrysanthemum',
  'double_heart',
]

const sparkVertexShader = `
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
    // Crisp radiant star tips that bloom brightly on detonation
    gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(-mvPosition.z, 1.0)), 0.0, 32.0);
  }
`

const sparkFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float pin = pow(max(0.0, 1.0 - d), 3.1);
    float glow = pow(max(0.0, 1.0 - d), 1.35) * 0.62;
    float alpha = (pin + glow) * vAlpha;
    gl_FragColor = vec4(vColor * (1.65 + pin * 1.75), alpha);
  }
`

const smokeVertexShader = `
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
    gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPosition.z, 1.0)), 0.0, 180.0);
  }
`

const smokeFragmentShader = `
  uniform sampler2D uMap;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a <= 0.004) discard;
    gl_FragColor = vec4(vColor * 1.35, a);
  }
`

function createSmokeTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)
  // Soft layered billowing smoke puff
  const puffs = [
    [64, 64, 52, 0.34],
    [48, 56, 34, 0.24],
    [82, 58, 32, 0.22],
    [58, 80, 34, 0.2],
    [76, 76, 30, 0.18],
  ]
  for (const [cx, cy, r, a] of puffs) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r)
    g.addColorStop(0, `rgba(255,255,255,${a})`)
    g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function paintNicknameCanvas(canvas, text, glowColor) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const fontStack = '"Quiska", "Emilys Candy", Georgia, serif'
  let fontSize = Math.round(h * 0.38)
  ctx.font = `${fontSize}px ${fontStack}`
  const maxW = w * 0.84
  const measured = ctx.measureText(text).width
  if (measured > maxW) {
    fontSize = Math.max(Math.round(h * 0.2), Math.floor(fontSize * (maxW / measured)))
    ctx.font = `${fontSize}px ${fontStack}`
  }

  ctx.shadowColor = glowColor
  ctx.shadowBlur = h * 0.15
  ctx.fillStyle = glowColor
  ctx.fillText(text, w / 2, h / 2)

  ctx.shadowColor = '#fff7df'
  ctx.shadowBlur = h * 0.045
  ctx.fillStyle = '#fffdf7'
  ctx.fillText(text, w / 2, h / 2)
  ctx.restore()
}

export default function SkyshotFireworks({ mobile, welcomeStarted }) {
  const maxStars = mobile ? 440 : 920
  const trailSegs = mobile ? 3 : 4
  const histLen = trailSegs + 1
  const maxSmoke = mobile ? 44 : 88
  const maxRockets = mobile ? 3 : 4
  const maxLabels = mobile ? 3 : 4

  const sys = useMemo(() => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2)

    // 1. Velocity-curved streak trails (LineSegments = 1 draw call, zero blurry circles!)
    const lineVertexCount = maxStars * trailSegs * 2
    const linePositions = new Float32Array(lineVertexCount * 3)
    const lineColors = new Float32Array(lineVertexCount * 3)
    const lineGeometry = new THREE.BufferGeometry()
    const linePosAttr = new THREE.BufferAttribute(linePositions, 3)
    const lineColAttr = new THREE.BufferAttribute(lineColors, 3)
    linePosAttr.setUsage(THREE.DynamicDrawUsage)
    lineColAttr.setUsage(THREE.DynamicDrawUsage)
    lineGeometry.setAttribute('position', linePosAttr)
    lineGeometry.setAttribute('color', lineColAttr)
    const lineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })

    // 2. Crisp pinpoint glowing star tips + crackling glitter (Points = 1 draw call)
    const tipPositions = new Float32Array(maxStars * 3)
    const tipColors = new Float32Array(maxStars * 3)
    const tipSizes = new Float32Array(maxStars)
    const tipAlphas = new Float32Array(maxStars)
    const tipGeometry = new THREE.BufferGeometry()
    const tipPosAttr = new THREE.BufferAttribute(tipPositions, 3)
    const tipColAttr = new THREE.BufferAttribute(tipColors, 3)
    const tipSizeAttr = new THREE.BufferAttribute(tipSizes, 1)
    const tipAlphaAttr = new THREE.BufferAttribute(tipAlphas, 1)
    tipPosAttr.setUsage(THREE.DynamicDrawUsage)
    tipColAttr.setUsage(THREE.DynamicDrawUsage)
    tipSizeAttr.setUsage(THREE.DynamicDrawUsage)
    tipAlphaAttr.setUsage(THREE.DynamicDrawUsage)
    tipGeometry.setAttribute('position', tipPosAttr)
    tipGeometry.setAttribute('aColor', tipColAttr)
    tipGeometry.setAttribute('aSize', tipSizeAttr)
    tipGeometry.setAttribute('aAlpha', tipAlphaAttr)
    const tipMaterial = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: pixelRatio } },
      vertexShader: sparkVertexShader,
      fragmentShader: sparkFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })

    // 3. Soft backlit illuminated smoke clouds (Points = 1 draw call)
    const smokeTex = createSmokeTexture()
    const smokePositions = new Float32Array(maxSmoke * 3)
    const smokeColors = new Float32Array(maxSmoke * 3)
    const smokeSizes = new Float32Array(maxSmoke)
    const smokeAlphas = new Float32Array(maxSmoke)
    const smokeGeometry = new THREE.BufferGeometry()
    const smokePosAttr = new THREE.BufferAttribute(smokePositions, 3)
    const smokeColAttr = new THREE.BufferAttribute(smokeColors, 3)
    const smokeSizeAttr = new THREE.BufferAttribute(smokeSizes, 1)
    const smokeAlphaAttr = new THREE.BufferAttribute(smokeAlphas, 1)
    smokePosAttr.setUsage(THREE.DynamicDrawUsage)
    smokeColAttr.setUsage(THREE.DynamicDrawUsage)
    smokeSizeAttr.setUsage(THREE.DynamicDrawUsage)
    smokeAlphaAttr.setUsage(THREE.DynamicDrawUsage)
    smokeGeometry.setAttribute('position', smokePosAttr)
    smokeGeometry.setAttribute('aColor', smokeColAttr)
    smokeGeometry.setAttribute('aSize', smokeSizeAttr)
    smokeGeometry.setAttribute('aAlpha', smokeAlphaAttr)
    const smokeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uMap: { value: smokeTex },
      },
      vertexShader: smokeVertexShader,
      fragmentShader: smokeFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })

    // Flat trail history (zero per-frame allocations!)
    const histX = new Float32Array(maxStars * histLen)
    const histY = new Float32Array(maxStars * histLen)
    const histZ = new Float32Array(maxStars * histLen)

    const stars = Array.from({ length: maxStars }, () => ({
      active: false,
      age: 0,
      life: 1,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 1.5,
      gravity: 2.8,
      hr: 1, hg: 1, hb: 1, // hot tip
      cr: 1, cg: 0.8, cb: 0.4, // core body
      tr: 0.8, tg: 0.35, tb: 0.1, // tail fade
      tipSize: 2.0,
      trailBright: 1.1,
      twinkle: false,
      twinklePhase: 0,
      sampleAccum: 0,
      sampleInterval: 0.032,
      isFlash: false,
    }))

    const smoke = Array.from({ length: maxSmoke }, () => ({
      active: false,
      age: 0,
      life: 3,
      x: 0, y: -999, z: 0,
      vx: 0, vy: 0, vz: 0,
      r: 0.3, g: 0.2, b: 0.15,
      startSize: 4, endSize: 12,
      peakAlpha: 0.14,
    }))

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
        canvas, texture, material: mat, sprite,
        active: false, age: 0, life: 3.0, x: 0, y: 0, z: 0,
      }
    })

    return {
      lineGeometry, lineMaterial, linePosAttr, lineColAttr, linePositions, lineColors,
      tipGeometry, tipMaterial, tipPosAttr, tipColAttr, tipSizeAttr, tipAlphaAttr,
      tipPositions, tipColors, tipSizes, tipAlphas,
      smokeTex, smokeGeometry, smokeMaterial, smokePosAttr, smokeColAttr, smokeSizeAttr, smokeAlphaAttr,
      smokePositions, smokeColors, smokeSizes, smokeAlphas,
      histX, histY, histZ,
      stars, smoke, labels,
      rockets: [],
    }
  }, [histLen, maxLabels, maxSmoke, maxStars, mobile, trailSegs])

  const starCursor = useRef(0)
  const smokeCursor = useRef(0)
  const labelCursor = useRef(0)
  const nicknameIdx = useRef(0)
  const shellIdx = useRef(0)
  const spawnTimer = useRef(0.18)
  const colorObj = useMemo(() => new THREE.Color(), [])

  useEffect(() => () => {
    sys.lineGeometry.dispose()
    sys.lineMaterial.dispose()
    sys.tipGeometry.dispose()
    sys.tipMaterial.dispose()
    sys.smokeTex.dispose()
    sys.smokeGeometry.dispose()
    sys.smokeMaterial.dispose()
    sys.labels.forEach((lbl) => {
      lbl.texture.dispose()
      lbl.material.dispose()
    })
  }, [sys])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const active = welcomeStarted || (scrollState.worldMode && scrollState.cameraPathProgress >= TRIGGER_PROGRESS)

    const allocStar = () => {
      for (let step = 0; step < maxStars; step++) {
        const idx = (starCursor.current + step) % maxStars
        if (!sys.stars[idx].active) {
          starCursor.current = (idx + 1) % maxStars
          return idx
        }
      }
      const idx = starCursor.current
      starCursor.current = (idx + 1) % maxStars
      return idx
    }

    const resetHist = (idx, x, y, z) => {
      const base = idx * histLen
      for (let h = 0; h < histLen; h++) {
        sys.histX[base + h] = x
        sys.histY[base + h] = y
        sys.histZ[base + h] = z
      }
    }

    const spawnSmoke = (x, y, z, hex, startSize, endSize, life, peakAlpha, vy = 0.65) => {
      const idx = smokeCursor.current
      smokeCursor.current = (idx + 1) % maxSmoke
      const sm = sys.smoke[idx]
      colorObj.set(hex)
      sm.active = true
      sm.age = 0
      sm.life = life
      sm.x = x
      sm.y = y
      sm.z = z
      sm.vx = (Math.random() - 0.5) * 0.55
      sm.vy = vy + Math.random() * 0.4
      sm.vz = (Math.random() - 0.5) * 0.25
      sm.r = colorObj.r
      sm.g = colorObj.g
      sm.b = colorObj.b
      sm.startSize = startSize
      sm.endSize = endSize
      sm.peakAlpha = peakAlpha
    }

    const spawnLabel = (rx, ry, rz, glowColor) => {
      let slot = null
      for (let step = 0; step < maxLabels; step++) {
        const idx = (labelCursor.current + step) % maxLabels
        if (!sys.labels[idx].active) {
          labelCursor.current = (idx + 1) % maxLabels
          slot = sys.labels[idx]
          break
        }
      }
      if (!slot) {
        slot = sys.labels[labelCursor.current]
        labelCursor.current = (labelCursor.current + 1) % maxLabels
      }
      const nickname = BIRTHDAY_NICKNAMES[nicknameIdx.current % BIRTHDAY_NICKNAMES.length]
      nicknameIdx.current = (nicknameIdx.current + 1) % BIRTHDAY_NICKNAMES.length
      paintNicknameCanvas(slot.canvas, nickname, glowColor)
      slot.texture.needsUpdate = true
      slot.active = true
      slot.age = 0
      slot.life = 2.9
      slot.x = rx
      slot.y = ry
      slot.z = rz + 1.0
      slot.sprite.position.set(slot.x, slot.y, slot.z)
      slot.sprite.visible = true
      slot.material.opacity = 0
    }

    const initStar = (x, y, z, vx, vy, vz, life, drag, gravity, pal, opts = {}) => {
      const idx = allocStar()
      const s = sys.stars[idx]
      s.active = true
      s.age = 0
      s.life = life
      s.x = x; s.y = y; s.z = z
      s.vx = vx; s.vy = vy; s.vz = vz
      s.drag = drag
      s.gravity = gravity
      colorObj.set(pal.head); s.hr = colorObj.r; s.hg = colorObj.g; s.hb = colorObj.b
      colorObj.set(pal.core); s.cr = colorObj.r; s.cg = colorObj.g; s.cb = colorObj.b
      colorObj.set(pal.tail); s.tr = colorObj.r; s.tg = colorObj.g; s.tb = colorObj.b
      s.tipSize = opts.tipSize ?? 1.8
      s.trailBright = opts.trailBright ?? 1.05
      s.twinkle = opts.twinkle ?? false
      s.twinklePhase = Math.random() * Math.PI * 2
      s.sampleAccum = 0
      s.sampleInterval = opts.sampleInterval ?? 0.036
      s.isFlash = opts.isFlash ?? false
      resetHist(idx, x, y, z)
    }

    const spawnHeartRing = (cx, cy, cz, scale, tilt, pal, count) => {
      const cosT = Math.cos(tilt)
      const sinT = Math.sin(tilt)
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2
        // Classic parametric heart outline matching the glowing pink hearts in the reference!
        const hx = 16 * Math.sin(t) ** 3
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
        const rx = (hx * cosT - hy * sinT) * scale
        const ry = (hx * sinT + hy * cosT) * scale
        const speed = 1.12 + (Math.random() - 0.5) * 0.08
        initStar(
          cx, cy, cz,
          rx * speed, ry * speed, (Math.random() - 0.5) * 0.6,
          2.1 + Math.random() * 0.5,
          1.85,
          0.75,
          pal,
          { tipSize: mobile ? 3.5 : 4.2, trailBright: 1.55, twinkle: true, sampleInterval: 0.032 }
        )
      }
    }

    const explode = (rx, ry, rz, shellType, pal) => {
      // Bright sky-illumination burst glow right when the shell detonates
      spawnSmoke(
        rx, ry, rz - 0.8,
        pal.core,
        mobile ? 9.0 : 12.5,
        mobile ? 22.0 : 30.0,
        1.05,
        0.34,
        0.15
      )
      // Soft illuminated smoke puffs lingering behind the burst
      const puffCount = mobile ? 3 : 5
      for (let k = 0; k < puffCount; k++) {
        spawnSmoke(
          rx + (Math.random() - 0.5) * 4.2,
          ry + (Math.random() - 0.5) * 3.4,
          rz - 1.5 - Math.random() * 1.4,
          pal.smoke,
          mobile ? 5.5 : 7.2,
          mobile ? 15.0 : 21.0,
          3.4 + Math.random() * 1.2,
          0.25,
          0.55
        )
      }

      if (shellType === 'double_heart') {
        // Interlocking romantic double hearts just like the reference image!
        spawnHeartRing(rx - 2.4, ry + 0.8, rz, 0.56, 0.14, pal, mobile ? 46 : 74)
        const smallPal = {
          head: '#fff4eb',
          core: '#ff8da1',
          tail: '#ffc299',
          smoke: pal.smoke,
        }
        spawnHeartRing(rx + 4.8, ry - 1.6, rz - 0.8, 0.36, -0.22, smallPal, mobile ? 32 : 52)
      } else if (shellType === 'willow') {
        // Thick drooping weeping golden arcs
        const n = mobile ? 58 : 112
        for (let i = 0; i < n; i++) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const sp = (mobile ? 8.2 : 9.8) * (0.62 + Math.random() * 0.45)
          const sinP = Math.sin(phi)
          initStar(
            rx, ry, rz,
            sinP * Math.cos(theta) * sp,
            Math.cos(phi) * sp * 0.92 + 1.2,
            sinP * Math.sin(theta) * sp * 0.45,
            2.35 + Math.random() * 0.95,
            1.28,
            3.35, // heavy golden weep
            pal,
            { tipSize: mobile ? 2.1 : 2.5, trailBright: 1.9, twinkle: i % 3 === 0, sampleInterval: 0.055 }
          )
        }
      } else if (shellType === 'palm') {
        // Bold weeping palm/crown spokes with glittering golden tips
        const arms = mobile ? 14 : 22
        for (let a = 0; a < arms; a++) {
          const theta = (a / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.18
          const elev = (Math.random() - 0.15) * 0.85
          const sp = (mobile ? 10.5 : 12.2) * (0.85 + Math.random() * 0.25)
          const vx = Math.cos(theta) * Math.cos(elev) * sp
          const vy = Math.sin(elev) * sp + 2.4
          const vz = Math.sin(theta) * Math.cos(elev) * sp * 0.4
          // Cluster 3 tight embers per palm frond for lush thick arching spokes
          for (let f = 0; f < 3; f++) {
            const k = 0.84 + f * 0.09
            initStar(
              rx, ry, rz,
              vx * k + (Math.random() - 0.5) * 0.65,
              vy * k + (Math.random() - 0.5) * 0.65,
              vz * k,
              2.15 + Math.random() * 0.65,
              1.42,
              4.2,
              pal,
              { tipSize: mobile ? 2.7 : 3.2, trailBright: 2.05, twinkle: f === 0, sampleInterval: 0.05 }
            )
          }
        }
      } else if (shellType === 'peony') {
        // Crisp sapphire-blue / ruby-crimson peony with bright pinpoint tips
        const n = mobile ? 76 : 138
        for (let i = 0; i < n; i++) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const sp = (mobile ? 9.0 : 10.6) * (0.72 + Math.random() * 0.36)
          const sinP = Math.sin(phi)
          initStar(
            rx, ry, rz,
            sinP * Math.cos(theta) * sp,
            Math.cos(phi) * sp,
            sinP * Math.sin(theta) * sp * 0.45,
            1.65 + Math.random() * 0.65,
            1.55,
            2.45,
            pal,
            { tipSize: mobile ? 2.6 : 3.1, trailBright: 1.85, twinkle: i % 4 === 0, sampleInterval: 0.036 }
          )
        }
      } else {
        // Classic razor-sharp golden chrysanthemum burst (hero shell from the reference!)
        const n = mobile ? 84 : 156
        for (let i = 0; i < n; i++) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const sp = (mobile ? 9.8 : 11.8) * (0.68 + Math.random() * 0.38)
          const sinP = Math.sin(phi)
          initStar(
            rx, ry, rz,
            sinP * Math.cos(theta) * sp,
            Math.cos(phi) * sp,
            sinP * Math.sin(theta) * sp * 0.48,
            1.85 + Math.random() * 0.72,
            1.38,
            2.85,
            pal,
            { tipSize: mobile ? 2.4 : 2.9, trailBright: 1.95, twinkle: i % 3 === 0, sampleInterval: 0.044 }
          )
        }
      }

      // Luminous radiant blast core flash that lights up the sky at detonation
      initStar(
        rx, ry, rz,
        0, 0, 0,
        0.34,
        1, 0,
        pal,
        { tipSize: mobile ? 15.0 : 21.0, trailBright: 0, isFlash: true }
      )

      // Show next nickname right where the skyshot blasted
      spawnLabel(rx, ry, rz, pal.label)
    }

    // Launch realistic ground mortars with glowing spark plumes
    if (active) {
      spawnTimer.current -= dt
      if (spawnTimer.current <= 0 && sys.rockets.length < maxRockets) {
        const shellType = SHELL_SEQUENCE[shellIdx.current % SHELL_SEQUENCE.length]
        shellIdx.current++
        const choices = SHELL_PALETTES[shellType]
        const pal = choices[Math.floor(Math.random() * choices.length)]
        const launchX = (Math.random() - 0.5) * 26
        const launchZ = -86 - Math.random() * 14
        const targetY = 12.2 + Math.random() * 7.0
        sys.rockets.push({
          x: launchX,
          y: 0.25,
          z: launchZ,
          vx: (Math.random() - 0.5) * 1.8,
          vy: 16.5 + Math.random() * 4.5,
          targetY,
          shellType,
          pal,
          trailAccum: 0,
          smokeAccum: 0,
        })
        // Ground firing flare & puff
        spawnSmoke(launchX, 1.2, launchZ - 0.5, pal.smoke, 2.2, 7.5, 2.2, 0.14, 1.8)
        spawnTimer.current = mobile ? (1.65 + Math.random() * 0.85) : (1.15 + Math.random() * 0.65)
      }
    }

    // Update rising rockets
    for (let i = sys.rockets.length - 1; i >= 0; i--) {
      const r = sys.rockets[i]
      r.x += r.vx * dt
      r.y += r.vy * dt
      r.vy -= 2.6 * dt
      r.trailAccum += dt
      r.smokeAccum += dt
      if (r.trailAccum >= 0.028) {
        r.trailAccum = 0
        initStar(
          r.x + (Math.random() - 0.5) * 0.12,
          r.y,
          r.z,
          (Math.random() - 0.5) * 0.7,
          -2.4 - Math.random() * 1.5,
          (Math.random() - 0.5) * 0.5,
          0.38 + Math.random() * 0.16,
          1.9,
          2.2,
          { head: '#fff6d1', core: '#ffbf59', tail: '#b85018' },
          { tipSize: mobile ? 1.8 : 2.1, trailBright: 0.88, sampleInterval: 0.024 }
        )
      }
      if (r.smokeAccum >= 0.18) {
        r.smokeAccum = 0
        spawnSmoke(r.x, r.y - 0.6, r.z - 0.4, '#5e3c26', 1.4, 4.2, 1.6, 0.065, 0.35)
      }
      if (r.y >= r.targetY || r.vy <= 3.6) {
        explode(r.x, r.y, r.z, r.shellType, r.pal)
        sys.rockets.splice(i, 1)
      }
    }

    // Update stars -> velocity-curved LineSegments + pinpoint glowing tips
    const {
      stars, histX, histY, histZ,
      linePositions, lineColors,
      tipPositions, tipColors, tipSizes, tipAlphas,
    } = sys

    for (let i = 0; i < maxStars; i++) {
      const s = stars[i]
      const i3 = i * 3
      const lBase = i * trailSegs * 6 // trailSegs segments * 2 verts * 3 floats

      if (!s.active) {
        tipAlphas[i] = 0
        tipPositions[i3 + 1] = -999
        for (let k = 0; k < trailSegs * 6; k += 3) {
          linePositions[lBase + k + 1] = -999
          lineColors[lBase + k] = 0
          lineColors[lBase + k + 1] = 0
          lineColors[lBase + k + 2] = 0
        }
        continue
      }

      s.age += dt
      if (s.age >= s.life) {
        s.active = false
        tipAlphas[i] = 0
        tipPositions[i3 + 1] = -999
        for (let k = 0; k < trailSegs * 6; k += 3) {
          linePositions[lBase + k + 1] = -999
          lineColors[lBase + k] = 0
          lineColors[lBase + k + 1] = 0
          lineColors[lBase + k + 2] = 0
        }
        continue
      }

      const lifeT = s.age / s.life
      const drag = Math.exp(-dt * s.drag)
      s.vx *= drag
      s.vy *= drag
      s.vz *= drag
      s.vy -= s.gravity * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.z += s.vz * dt

      // Shift trail history at fixed interval for smooth long curved ribbons
      const hBase = i * histLen
      s.sampleAccum += dt
      if (s.sampleAccum >= s.sampleInterval) {
        s.sampleAccum -= s.sampleInterval
        for (let h = histLen - 1; h > 0; h--) {
          histX[hBase + h] = histX[hBase + h - 1]
          histY[hBase + h] = histY[hBase + h - 1]
          histZ[hBase + h] = histZ[hBase + h - 1]
        }
      }
      histX[hBase] = s.x
      histY[hBase] = s.y
      histZ[hBase] = s.z

      // Fade curve + realistic tip strobe twinkle
      let fade = s.isFlash ? (1 - lifeT) ** 2.2 : (1 - lifeT * lifeT)
      if (s.twinkle && lifeT > 0.3) {
        fade *= 0.38 + 0.62 * Math.sin(s.age * 34 + s.twinklePhase) ** 2
      }
      fade = Math.max(0, fade)

      // Star tip point
      tipPositions[i3] = s.x
      tipPositions[i3 + 1] = s.y
      tipPositions[i3 + 2] = s.z
      tipColors[i3] = s.hr * 0.72 + s.cr * 0.28
      tipColors[i3 + 1] = s.hg * 0.72 + s.cg * 0.28
      tipColors[i3 + 2] = s.hb * 0.72 + s.cb * 0.28
      tipSizes[i] = s.tipSize * (s.isFlash ? (0.85 + lifeT * 0.7) : (1 - lifeT * 0.35))
      tipAlphas[i] = s.isFlash ? fade * 1.15 : Math.min(1.0, fade * 1.12)

      // Curved streak trail segments fading smoothly from bright tip -> ember tail -> zero
      if (s.trailBright > 0) {
        for (let seg = 0; seg < trailSegs; seg++) {
          const p0 = hBase + seg
          const p1 = p0 + 1
          const v0 = lBase + seg * 6
          const v1 = v0 + 3
          const f0 = (1 - seg / trailSegs) * fade * s.trailBright
          const f1 = (1 - (seg + 1) / trailSegs) * fade * s.trailBright
          const blend0 = seg / trailSegs
          const blend1 = (seg + 1) / trailSegs

          linePositions[v0] = histX[p0]
          linePositions[v0 + 1] = histY[p0]
          linePositions[v0 + 2] = histZ[p0]
          linePositions[v1] = histX[p1]
          linePositions[v1 + 1] = histY[p1]
          linePositions[v1 + 2] = histZ[p1]

          const r0 = s.cr * (1 - blend0) + s.tr * blend0
          const g0 = s.cg * (1 - blend0) + s.tg * blend0
          const b0 = s.cb * (1 - blend0) + s.tb * blend0
          const r1 = s.cr * (1 - blend1) + s.tr * blend1
          const g1 = s.cg * (1 - blend1) + s.tg * blend1
          const b1 = s.cb * (1 - blend1) + s.tb * blend1

          lineColors[v0] = r0 * f0
          lineColors[v0 + 1] = g0 * f0
          lineColors[v0 + 2] = b0 * f0
          lineColors[v1] = r1 * f1
          lineColors[v1 + 1] = g1 * f1
          lineColors[v1 + 2] = b1 * f1
        }
      } else {
        for (let k = 0; k < trailSegs * 6; k += 3) {
          linePositions[lBase + k + 1] = -999
          lineColors[lBase + k] = 0
          lineColors[lBase + k + 1] = 0
          lineColors[lBase + k + 2] = 0
        }
      }
    }

    // Update illuminated billowing smoke puffs
    const { smoke, smokePositions, smokeColors, smokeSizes, smokeAlphas } = sys
    for (let i = 0; i < maxSmoke; i++) {
      const sm = smoke[i]
      const i3 = i * 3
      if (!sm.active) {
        smokeAlphas[i] = 0
        smokePositions[i3 + 1] = -999
        continue
      }
      sm.age += dt
      if (sm.age >= sm.life) {
        sm.active = false
        smokeAlphas[i] = 0
        smokePositions[i3 + 1] = -999
        continue
      }
      const lt = sm.age / sm.life
      sm.x += sm.vx * dt
      sm.y += sm.vy * dt
      sm.z += sm.vz * dt
      smokePositions[i3] = sm.x
      smokePositions[i3 + 1] = sm.y
      smokePositions[i3 + 2] = sm.z
      smokeColors[i3] = sm.r
      smokeColors[i3 + 1] = sm.g
      smokeColors[i3 + 2] = sm.b
      smokeSizes[i] = sm.startSize + (sm.endSize - sm.startSize) * (1 - (1 - lt) ** 2)
      smokeAlphas[i] = lt < 0.16 ? (lt / 0.16) * sm.peakAlpha : sm.peakAlpha * (1 - lt) ** 1.4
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

    sys.linePosAttr.needsUpdate = true
    sys.lineColAttr.needsUpdate = true
    sys.tipPosAttr.needsUpdate = true
    sys.tipColAttr.needsUpdate = true
    sys.tipSizeAttr.needsUpdate = true
    sys.tipAlphaAttr.needsUpdate = true
    sys.smokePosAttr.needsUpdate = true
    sys.smokeColAttr.needsUpdate = true
    sys.smokeSizeAttr.needsUpdate = true
    sys.smokeAlphaAttr.needsUpdate = true
  })

  return (
    <group name="skyshot-fireworks">
      <points geometry={sys.smokeGeometry} material={sys.smokeMaterial} frustumCulled={false} renderOrder={1} />
      <lineSegments geometry={sys.lineGeometry} material={sys.lineMaterial} frustumCulled={false} renderOrder={2} />
      <points geometry={sys.tipGeometry} material={sys.tipMaterial} frustumCulled={false} renderOrder={3} />
      {sys.labels.map((lbl, idx) => (
        <primitive key={idx} object={lbl.sprite} renderOrder={4} />
      ))}
    </group>
  )
}
