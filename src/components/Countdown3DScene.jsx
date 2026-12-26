import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clampInitialDpr, getGraphicsProfile } from '../lib/graphicsProfile'
import { bindWebGLContextHandlers, usePageVisible } from '../lib/usePageVisible'
import { isMobile } from '../lib/utils'

const NUMERAL_FONT = '"Bodoni Moda", "Playfair Display", Georgia, serif'
const TIMER_W = 8.4
const TIMER_H = 2.05

function paintSpaceTimerCanvas(canvas, text, colorMode = 'front') {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // High-contrast Didone serif numerals matching the uploaded reference
  let fontSize = Math.round(h * 0.68)
  ctx.font = `600 ${fontSize}px ${NUMERAL_FONT}`
  const maxW = w * 0.94
  const measured = ctx.measureText(text).width
  if (measured > maxW) {
    fontSize = Math.floor(fontSize * (maxW / measured))
    ctx.font = `600 ${fontSize}px ${NUMERAL_FONT}`
  }

  const cx = w / 2
  const cy = h / 2 + fontSize * 0.03

  if (colorMode === 'front') {
    // Smoky electric purple neon halo matching the uploaded reference
    ctx.shadowColor = '#9b1fff'
    ctx.shadowBlur = h * 0.2
    ctx.fillStyle = '#c94dff'
    ctx.fillText(text, cx, cy)

    ctx.shadowColor = '#e36bff'
    ctx.shadowBlur = h * 0.08
    const grad = ctx.createLinearGradient(0, cy - fontSize * 0.52, 0, cy + fontSize * 0.52)
    grad.addColorStop(0, '#fff7ff')
    grad.addColorStop(0.32, '#f4c4ff')
    grad.addColorStop(0.68, '#d44fff')
    grad.addColorStop(1, '#8c1eff')
    ctx.fillStyle = grad
    ctx.fillText(text, cx, cy)

    // Delicate hot white-lavender rim preserving crisp thin Didone hairlines
    ctx.shadowBlur = 0
    ctx.lineWidth = Math.max(1.5, h * 0.0045)
    ctx.strokeStyle = 'rgba(255, 232, 255, 0.72)'
    ctx.strokeText(text, cx, cy)
  } else {
    // Deep royal-purple 3D extruded depth slices
    ctx.shadowBlur = 0
    ctx.fillStyle = colorMode
    ctx.fillText(text, cx, cy)
  }

  ctx.restore()
}

function SpaceParticles({ mobile, warp }) {
  const count = mobile ? 750 : 1650
  const warpRef = useRef(0)

  const sys = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const speeds = new Float32Array(count)

    const palette = [
      new THREE.Color('#ffffff'), // crisp starlight
      new THREE.Color('#f0c8ff'), // pale lavender
      new THREE.Color('#c84dff'), // electric purple neon
      new THREE.Color('#ff66e5'), // neon orchid magenta
    ]

    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      positions[i3] = (Math.random() - 0.5) * 46
      positions[i3 + 1] = (Math.random() - 0.5) * 28
      positions[i3 + 2] = -32 + Math.random() * 38
      const c = palette[i % 9 === 0 ? 2 : i % 5 === 0 ? 1 : i % 11 === 0 ? 3 : 0]
      colors[i3] = c.r
      colors[i3 + 1] = c.g
      colors[i3 + 2] = c.b
      sizes[i] = (i % 10 === 0 ? 2.9 : 1.0) + Math.random() * 1.6
      phases[i] = Math.random() * Math.PI * 2
      speeds[i] = 0.32 + Math.random() * 0.72
    }

    const geometry = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(positions, 3)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', posAttr)
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = 0.55 + 0.45 * sin(uTime * 1.85 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (56.0 / max(-mv.z, 1.0)), 1.0, 16.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float core = pow(max(0.0, 1.0 - d), 2.4);
          float halo = pow(max(0.0, 1.0 - d), 1.3) * 0.48;
          gl_FragColor = vec4(vColor * (1.15 + core * 0.8), (core + halo) * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { geometry, material, posAttr, positions, speeds }
  }, [count])

  useEffect(() => () => {
    sys.geometry.dispose()
    sys.material.dispose()
  }, [sys])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    sys.material.uniforms.uTime.value = clock.elapsedTime
    const targetWarp = warp ? 11.5 : 1.0
    warpRef.current = THREE.MathUtils.lerp(warpRef.current, targetWarp, 1 - Math.exp(-dt * 2.2))

    const { positions, speeds } = sys
    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      positions[i3 + 2] += speeds[i] * warpRef.current * dt
      if (positions[i3 + 2] > 6) {
        positions[i3 + 2] = -32
        positions[i3] = (Math.random() - 0.5) * 46
        positions[i3 + 1] = (Math.random() - 0.5) * 28
      }
    }
    sys.posAttr.needsUpdate = true
  })

  return <points geometry={sys.geometry} material={sys.material} frustumCulled={false} />
}

// Multi-layer 3D extruded Orbitron space countdown text (crisp font + real Z parallax depth!)
function SpaceTimer3D({ text, visible }) {
  const groupRef = useRef(null)
  const opacityRef = useRef(visible ? 1 : 0)
  const { size, camera, gl } = useThree()

  const assets = useMemo(() => {
    const depthColors = ['#1a042e', '#2d0852', '#471080', '#791ed1', 'front']
    const layers = depthColors.map((mode) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1600
      canvas.height = 360
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearMipmapLinearFilter
      texture.magFilter = THREE.LinearFilter
      texture.generateMipmaps = true
      texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      })
      return { canvas, texture, material, mode }
    })
    return { layers }
  }, [gl])

  // Repaint cleanly whenever seconds tick OR once Orbitron finishes loading
  useEffect(() => {
    const paintAll = () => {
      assets.layers.forEach((layer) => {
        paintSpaceTimerCanvas(layer.canvas, text, layer.mode)
        layer.texture.needsUpdate = true
      })
    }
    paintAll()
    let alive = true
    document.fonts?.load?.('600 120px "Bodoni Moda"').then(() => {
      if (alive) paintAll()
    }).catch(() => {})
    return () => { alive = false }
  }, [assets, text])

  useEffect(() => () => {
    assets.layers.forEach((layer) => {
      layer.texture.dispose()
      layer.material.dispose()
    })
  }, [assets])

  // Responsive framing across both mobile portrait & desktop widescreen
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    const fovRad = THREE.MathUtils.degToRad(camera.fov)
    const tanHalf = Math.tan(fovRad / 2)
    const fitWidthZ = (TIMER_W / 2) / (tanHalf * aspect * 0.72)
    const fitHeightZ = (TIMER_H / 2) / (tanHalf * 0.27)
    camera.position.z = Math.max(7.6, fitWidthZ, fitHeightZ)
    camera.updateProjectionMatrix()
  }, [camera, size.height, size.width])

  useFrame(({ clock, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const targetOp = visible ? 1 : 0
    opacityRef.current = THREE.MathUtils.lerp(opacityRef.current, targetOp, 1 - Math.exp(-dt * 4.5))

    if (groupRef.current) {
      const targetRotY = pointer.x * 0.16 + Math.sin(t * 0.42) * 0.055
      const targetRotX = -pointer.y * 0.1 + Math.cos(t * 0.35) * 0.035
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, 1 - Math.exp(-dt * 4))
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, 1 - Math.exp(-dt * 4))
      // Keep 3D timer tightly nested directly beneath the portrait & wish line, centered vertically
      const baseY = size.width < size.height ? -0.95 : -1.25
      groupRef.current.position.y = baseY + Math.sin(t * 0.72) * 0.035
      const zoomScale = 1 + (1 - opacityRef.current) * 0.18
      groupRef.current.scale.setScalar(zoomScale)
      groupRef.current.visible = opacityRef.current > 0.01
    }

    assets.layers.forEach((layer, idx) => {
      const layerWeight = idx === assets.layers.length - 1 ? 1 : 0.78
      layer.material.opacity = opacityRef.current * layerWeight
    })
  })

  return (
    <group ref={groupRef} position={[0, -1.25, 0]}>
      {assets.layers.map((layer, idx) => (
        <mesh
          key={idx}
          position={[0, 0, (idx - (assets.layers.length - 1)) * 0.038]}
          material={layer.material}
        >
          <planeGeometry args={[TIMER_W, TIMER_H]} />
        </mesh>
      ))}
    </group>
  )
}

export default function Countdown3DScene({ timerText, timerVisible, warp }) {
  const mobile = isMobile()
  const profile = getGraphicsProfile(mobile)
  const dpr = clampInitialDpr(profile)
  const pageVisible = usePageVisible()
  const [contextLost, setContextLost] = useState(false)
  const cleanupRef = useRef(null)

  const handleCreated = useCallback(({ gl }) => {
    cleanupRef.current?.()
    cleanupRef.current = bindWebGLContextHandlers(
      gl.domElement,
      () => setContextLost(true),
      () => setContextLost(false),
    )
  }, [])

  useEffect(() => () => {
    cleanupRef.current?.()
    cleanupRef.current = null
  }, [])

  if (contextLost) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black text-sm text-[#f3d1ff]">
        Restoring 3D space...
      </div>
    )
  }

  return (
    <Canvas
      frameloop={pageVisible ? 'always' : 'never'}
      dpr={dpr}
      camera={{ position: [0, 0, 12], fov: 40, near: 0.1, far: 120 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={handleCreated}
      style={{ position: 'absolute', inset: 0 }}
    >
      <color attach="background" args={['#000000']} />
      <SpaceParticles mobile={mobile} warp={warp} />
      <SpaceTimer3D text={timerText} visible={timerVisible} />
    </Canvas>
  )
}
