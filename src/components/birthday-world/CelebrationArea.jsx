import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Sparkles, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../../lib/utils'
import OutdoorBillboard from './OutdoorBillboard'
import SkyshotFireworks from './SkyshotFireworks'
import { LUXURY_GIFTS } from './luxuryGifts'
import { scrollState } from '../../lib/scrollState'
import { playBalloonPop } from '../../lib/audio'

const CAKE_MODEL_URL = '/models/Cake/Birthday_Cake_Siva_Mah.glb'
const GIFT_MODEL_URL = '/models/Gift/Luxury_Gift_Box.glb'

const ARCH_Z = -76.2
const TABLE_Z = -74.8
const TABLE_TOP_Y = 1.04

function FloralArch({ mobile }) {
  const arch = useMemo(() => {
    const random = rng(5182)
    const leafPositions = []
    const bloomPositions = []
    const bloomPalette = ['#fff2e8', '#f6c2cb', '#f7d4be', '#d8b7dd', '#e99ab0', '#fffaf3', '#f4b5c6']

    const points = []
    // Left vertical leg, smooth top semicircle, right vertical leg
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(-3.85, -0.05 + (i / 10) * 2.15, 0))
    for (let i = 1; i < 36; i++) {
      const a = Math.PI - (i / 36) * Math.PI
      points.push(new THREE.Vector3(Math.cos(a) * 3.85, 2.1 + Math.sin(a) * 3.65, 0))
    }
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(3.85, 2.1 - (i / 10) * 2.15, 0))

    const curve = new THREE.CatmullRomCurve3(points)
    const frameGeo = new THREE.TubeGeometry(curve, mobile ? 36 : 56, 0.16, 8, false)
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1b311d', roughness: 0.9 })

    const leafCount = mobile ? 200 : 360
    for (let i = 0; i < leafCount; i++) {
      const t = random()
      const pt = curve.getPoint(t)
      const angle = random() * Math.PI * 2
      const rad = 0.16 + random() * 0.34
      leafPositions.push({
        p: [pt.x + Math.cos(angle) * rad, pt.y + Math.sin(angle) * rad * 0.72, pt.z + (random() - 0.5) * 0.52],
        r: [random() * Math.PI, random() * Math.PI, random() * Math.PI],
        s: [0.22 + random() * 0.16, 0.1 + random() * 0.08, 0.24 + random() * 0.16],
        c: random() < 0.5 ? '#234224' : random() < 0.5 ? '#2f542d' : '#1b331d',
      })
    }

    const bloomCount = mobile ? 175 : 320
    for (let i = 0; i < bloomCount; i++) {
      const t = random()
      const pt = curve.getPoint(t)
      const angle = random() * Math.PI * 2
      const rad = 0.18 + random() * 0.34
      const sz = 0.11 + random() * 0.095
      bloomPositions.push({
        p: [pt.x + Math.cos(angle) * rad, pt.y + Math.sin(angle) * rad * 0.72, pt.z + 0.16 + random() * 0.3],
        s: [sz, sz * 0.85, sz],
        c: bloomPalette[Math.floor(random() * bloomPalette.length)],
      })
    }

    const leafGeo = new THREE.DodecahedronGeometry(1, 0)
    const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 })
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafPositions.length)

    const bloomGeo = new THREE.DodecahedronGeometry(1, 1)
    const bloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.58,
      emissive: '#221514',
      emissiveIntensity: 0.28,
    })
    const bloomMesh = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomPositions.length)

    const matrix = new THREE.Matrix4()
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const scl = new THREE.Vector3()
    const col = new THREE.Color()

    leafPositions.forEach((it, i) => {
      pos.set(...it.p)
      quat.setFromEuler(euler.set(...it.r))
      scl.set(...it.s)
      matrix.compose(pos, quat, scl)
      leafMesh.setMatrixAt(i, matrix)
      leafMesh.setColorAt(i, col.set(it.c))
    })
    bloomPositions.forEach((it, i) => {
      pos.set(...it.p)
      quat.identity()
      scl.set(...it.s)
      matrix.compose(pos, quat, scl)
      bloomMesh.setMatrixAt(i, matrix)
      bloomMesh.setColorAt(i, col.set(it.c))
    })

    leafMesh.instanceMatrix.needsUpdate = true
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true
    bloomMesh.instanceMatrix.needsUpdate = true
    if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true

    return { frameGeo, frameMat, leafMesh, bloomMesh, leafGeo, leafMat, bloomGeo, bloomMat }
  }, [mobile])

  useEffect(() => () => {
    arch.frameGeo.dispose()
    arch.frameMat.dispose()
    arch.leafMesh.dispose()
    arch.bloomMesh.dispose()
    arch.leafGeo.dispose()
    arch.leafMat.dispose()
    arch.bloomGeo.dispose()
    arch.bloomMat.dispose()
  }, [arch])

  return (
    <group position={[0, 0, ARCH_Z]} name="floral-arch">
      <mesh geometry={arch.frameGeo} material={arch.frameMat} />
      <primitive object={arch.leafMesh} />
      <primitive object={arch.bloomMesh} />
    </group>
  )
}

function NeonHappyBirthdaySign({ mobile }) {
  const matRef = useRef(null)

  const texture = useMemo(() => {
    const w = mobile ? 640 : 1280
    const h = mobile ? 320 : 640
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const size1 = Math.round(h * 0.25)
      const size2 = Math.round(h * 0.27)

      // Outer warm amber neon halo (generous margins prevent any rectangular clipping!)
      ctx.shadowColor = '#ff9c2a'
      ctx.shadowBlur = h * 0.1
      ctx.fillStyle = '#ffcf70'
      ctx.font = `${size1}px "Great Vibes", "Segoe Script", cursive`
      ctx.fillText('Happiest Birthday', w / 2, h * 0.36)
      ctx.font = `${size2}px "Great Vibes", "Segoe Script", cursive`
      ctx.fillText('Siva Mah', w / 2, h * 0.67)

      // Bright crisp inner neon tube core
      ctx.shadowColor = '#ffbe4d'
      ctx.shadowBlur = h * 0.035
      ctx.fillStyle = '#fff9e2'
      ctx.font = `${size1}px "Great Vibes", "Segoe Script", cursive`
      ctx.fillText('Happiest Birthday', w / 2, h * 0.36)
      ctx.font = `${size2}px "Great Vibes", "Segoe Script", cursive`
      ctx.fillText('Siva Mah', w / 2, h * 0.67)
      ctx.restore()
    }

    draw()
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true

    document.fonts?.ready?.then(() => {
      draw()
      tex.needsUpdate = true
    })

    return tex
  }, [mobile])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(({ clock }) => {
    if (!matRef.current) return
    matRef.current.opacity = 0.94 + Math.sin(clock.elapsedTime * 2.2) * 0.05
  })

  return (
    <group position={[0, 4.35, ARCH_Z + 0.35]}>
      <mesh>
        <planeGeometry args={[5.2, 2.6]} />
        <meshBasicMaterial
          ref={matRef}
          map={texture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 0, 0.85]} color="#ffbe6b" intensity={8} distance={14} decay={1.6} />
    </group>
  )
}

function CustomBirthdayCake({ mobile, onCakeClick }) {
  const { scene } = useGLTF(CAKE_MODEL_URL)
  const flamesRef = useRef([])
  const flameLightRef = useRef(null)
  const wrapRef = useRef(null)
  const hoveredRef = useRef(false)

  const { cakeObj, offset, scale } = useMemo(() => {
    const cloned = scene.clone(true)
    const flames = []

    cloned.traverse((node) => {
      if (!node.isMesh) return
      node.castShadow = !mobile
      node.receiveShadow = !mobile

      const name = node.name || ''
      if (/Candle_Flame/i.test(name)) {
        flames.push({
          mesh: node,
          baseScale: node.scale.clone(),
        })
        if (node.material) {
          const mat = node.material.clone()
          mat.toneMapped = false
          if ('emissive' in mat) {
            mat.emissive.set(/Inner|Core/i.test(name) ? '#fff1b0' : '#ffaa33')
            mat.emissiveIntensity = /Inner|Core/i.test(name) ? 2.2 : 1.4
          }
          node.material = mat
        }
      } else if (node.material && !Array.isArray(node.material)) {
        // Clone non-flame materials slightly so gentle night readability looks soft & natural
        const mat = node.material.clone()
        if (mat.name === 'Fondant_Ivory') {
          mat.roughness = Math.max(mat.roughness ?? 0.4, 0.55)
        }
        node.material = mat
      }
    })

    flamesRef.current = flames
    cloned.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(cloned)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    // Fit nicely onto the 1.44m-wide pedestal plate with clear rim margin
    const targetHeight = 2.02
    const s = size.y > 0 ? targetHeight / size.y : 0.46

    return {
      cakeObj: cloned,
      scale: s,
      offset: [-center.x * s, -box.min.y * s, -center.z * s],
    }
  }, [scene, mobile])

  useEffect(() => () => {
    cakeObj.traverse((node) => {
      if (node.isMesh && node.material) {
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
          mat.dispose?.()
        }
      }
    })
  }, [cakeObj])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flamesRef.current.forEach(({ mesh, baseScale }, i) => {
      const f = 1 + Math.sin(t * 16 + i * 2.1) * 0.08 + Math.sin(t * 25 + i) * 0.04
      mesh.scale.set(
        baseScale.x * f,
        baseScale.y * (1 + Math.sin(t * 13 + i) * 0.12),
        baseScale.z * f,
      )
    })
    if (flameLightRef.current) {
      flameLightRef.current.intensity = 2.4 + Math.sin(t * 14) * 0.25
    }
    if (wrapRef.current) {
      const targetS = hoveredRef.current ? 1.05 : 1
      wrapRef.current.scale.setScalar(THREE.MathUtils.lerp(wrapRef.current.scale.x, targetS, 0.14))
    }
  })

  const handleCakeClick = (event) => {
    event.stopPropagation()
    if (performance.now() < scrollState.suppressFrameClickUntil) return
    document.body.style.cursor = ''
    onCakeClick?.()
  }

  return (
    <group
      ref={wrapRef}
      position={[0, 0.205, 0]}
      onClick={handleCakeClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        hoveredRef.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hoveredRef.current = false
        document.body.style.cursor = ''
      }}
    >
      <primitive object={cakeObj} position={offset} scale={scale} />
      <pointLight
        ref={flameLightRef}
        position={[0, 2.15, 0.12]}
        color="#ffbe60"
        intensity={2.4}
        distance={6}
        decay={2}
      />
    </group>
  )
}

function MiniCupcake({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[0.09, 0.07, 0.14, 12]} />
        <meshStandardMaterial color="#f0c3c9" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.165, 0]} scale={[0.088, 0.078, 0.088]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#fff6ef" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.24, 0]} scale={0.025}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#e07b96" roughness={0.4} />
      </mesh>
    </group>
  )
}

function DessertStand({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.08, 0.11, 0.1, 14]} />
        <meshStandardMaterial color="#d9b974" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.03, 24]} />
        <meshStandardMaterial color="#f7f2e9" roughness={0.35} />
      </mesh>
      <MiniCupcake position={[-0.16, 0.14, 0.1]} />
      <MiniCupcake position={[0.16, 0.14, 0.1]} />
      <MiniCupcake position={[0, 0.14, -0.16]} />
    </group>
  )
}

function TaperCandle({ position, index, flameRefs }) {
  return (
    <group position={position}>
      {/* Golden candlestick */}
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 0.05, 10]} />
        <meshStandardMaterial color="#d9b66b" metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.016, 0.022, 0.34, 8]} />
        <meshStandardMaterial color="#e0bf78" metalness={0.78} roughness={0.28} />
      </mesh>
      {/* Cream wax taper */}
      <mesh position={[0, 0.56, 0]}>
        <cylinderGeometry args={[0.02, 0.022, 0.38, 8]} />
        <meshStandardMaterial color="#fff8ee" roughness={0.5} />
      </mesh>
      {/* Glowing flickering flame */}
      <mesh
        ref={(el) => { flameRefs.current[index] = el }}
        position={[0, 0.79, 0]}
        scale={[0.032, 0.075, 0.032]}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#ffd77a" toneMapped={false} />
      </mesh>
    </group>
  )
}

function DrapedCakeTable({ mobile, onCakeClick }) {
  const flameRefs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    flameRefs.current.forEach((flame, i) => {
      if (!flame) return
      const s = 1 + Math.sin(t * 14 + i * 2.1) * 0.12
      flame.scale.set(0.032 * s, 0.075 * (1 + Math.sin(t * 19 + i) * 0.15), 0.032 * s)
    })
  })

  return (
    <group position={[0, 0, TABLE_Z]} name="celebration-cake-table">
      {/* Main white draped cloth table */}
      <mesh position={[0, TABLE_TOP_Y / 2 - 0.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.6, TABLE_TOP_Y + 0.14, 1.55]} />
        <meshStandardMaterial color="#f5f1ea" roughness={0.86} />
      </mesh>
      {/* Subtle vertical drapery folds along front cloth */}
      {Array.from({ length: 13 }, (_, i) => (
        <mesh key={i} position={[-2.4 + i * 0.4, TABLE_TOP_Y / 2 - 0.07, 0.785]}>
          <cylinderGeometry args={[0.075, 0.095, TABLE_TOP_Y + 0.14, 8]} />
          <meshStandardMaterial color={i % 2 ? '#ede8df' : '#f8f5ef'} roughness={0.9} />
        </mesh>
      ))}
      {/* Tabletop crisp linen edge */}
      <mesh position={[0, TABLE_TOP_Y, 0]} receiveShadow>
        <boxGeometry args={[5.72, 0.045, 1.66]} />
        <meshStandardMaterial color="#fffaf2" roughness={0.82} />
      </mesh>

      {/* Center custom uploaded 3D cake (Birthday_Cake_Siva_Mah.glb) on pedestal */}
      <group position={[0, TABLE_TOP_Y + 0.02, 0]}>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.16, 0.24, 0.16, 20]} />
          <meshStandardMaterial color="#fffbf4" roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.78, 0.78, 0.045, 36]} />
          <meshStandardMaterial color="#fffbf4" roughness={0.32} />
        </mesh>
        <Suspense fallback={null}>
          <CustomBirthdayCake mobile={mobile} onCakeClick={onCakeClick} />
        </Suspense>
      </group>

      {/* Symmetrical glowing taper candles */}
      {[-1.5, -1.18, -0.88, 0.88, 1.18, 1.5].map((cx, i) => (
        <TaperCandle key={i} position={[cx, TABLE_TOP_Y + 0.02, -0.18 + (i % 2) * 0.16]} index={i} flameRefs={flameRefs} />
      ))}

      {/* Symmetrical dessert stands */}
      <DessertStand position={[-2.15, TABLE_TOP_Y + 0.02, 0.1]} />
      <DessertStand position={[2.15, TABLE_TOP_Y + 0.02, 0.1]} />

      <pointLight position={[0, 2.8, 2.1]} color="#ffd89c" intensity={3.2} distance={12} decay={1.8} />
    </group>
  )
}

const POP_VERTEX = `
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(240.0 / max(-mv.z, 1.0), 3.0, 18.0);
  }
`
const POP_FRAGMENT = `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor * 1.25, (1.0 - d * d) * vAlpha);
  }
`

function RisingRedBlackBalloons({ mobile, windUniforms, onBalloonKiss }) {
  // Exact 4x5 = 20 balloons per side (40 total!), mostly Red with Red & Black pairs
  const count = 40
  const maxPopParticles = mobile ? 90 : 180
  const bodyRef = useRef(null)
  const stringRef = useRef(null)
  const poppedAtRef = useRef(new Float32Array(count).fill(-999))
  const livePositionsRef = useRef(Array.from({ length: count }, () => new THREE.Vector3()))
  const popCursorRef = useRef(0)

  const data = useMemo(() => {
    const items = []
    const redPalette = ['#d1112e', '#b30d24', '#e81f3d', '#c7122f']

    for (const side of [-1, 1]) {
      const centerX = side * 6.55
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 4; col++) {
          const idx = row * 4 + col
          // Make ~30% sleek black paired alongside reds (6 black + 14 red per side)
          const isBlack = (row === 1 && col === 1)
            || (row === 2 && col === 2)
            || (row === 3 && col === 0)
            || (row === 3 && col === 3)
            || (row === 4 && col === 1)
            || (row === 0 && col === 2)

          const baseX = centerX + (col - 1.5) * 0.78 + (row % 2 ? 0.18 : -0.18)
          const baseZ = -73.8 + (col % 2 ? 0.45 : -0.45) + (row - 2) * 0.14
          const phase = (row * 0.2 + col * 0.11 + (side > 0 ? 0.35 : 0)) % 1
          items.push({
            baseX,
            baseZ,
            side,
            phase,
            speed: 0.048 + (idx % 5) * 0.007,
            swayPhase: idx * 1.13 + (side > 0 ? 1.5 : 0),
            color: isBlack ? '#15151a' : redPalette[idx % redPalette.length],
            isKiss: idx % 2 === 0, // half the balloons send a flying kiss blast!
            radius: 0.34 + (idx % 3) * 0.045,
          })
        }
      }
    }
    return items
  }, [])

  const assets = useMemo(() => {
    const bodyGeo = new THREE.SphereGeometry(1, 16, 12)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.18,
      metalness: 0.15,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      emissive: '#140507',
      emissiveIntensity: 0.2,
    })
    const stringGeo = new THREE.CylinderGeometry(0.008, 0.008, 1.35, 4)
    const stringMat = new THREE.MeshBasicMaterial({ color: '#d7cfc4', transparent: true, opacity: 0.65 })

    // Pre-allocated pop burst particle pool (1 single draw call!)
    const popPos = new Float32Array(maxPopParticles * 3)
    const popCol = new Float32Array(maxPopParticles * 3)
    const popAlp = new Float32Array(maxPopParticles)
    const popGeo = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(popPos, 3)
    const colAttr = new THREE.BufferAttribute(popCol, 3)
    const alpAttr = new THREE.BufferAttribute(popAlp, 1)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    alpAttr.setUsage(THREE.DynamicDrawUsage)
    popGeo.setAttribute('position', posAttr)
    popGeo.setAttribute('aColor', colAttr)
    popGeo.setAttribute('aAlpha', alpAttr)
    const popMat = new THREE.ShaderMaterial({
      vertexShader: POP_VERTEX,
      fragmentShader: POP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const popPool = Array.from({ length: maxPopParticles }, () => ({
      active: false, age: 0, life: 0.7, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 0.2, b: 0.3,
    }))

    return {
      bodyGeo, bodyMat, stringGeo, stringMat,
      popGeo, popMat, posAttr, colAttr, alpAttr, popPos, popCol, popAlp, popPool,
    }
  }, [maxPopParticles])

  useEffect(() => {
    if (!bodyRef.current) return
    const c = new THREE.Color()
    data.forEach((b, i) => bodyRef.current.setColorAt(i, c.set(b.color)))
    if (bodyRef.current.instanceColor) bodyRef.current.instanceColor.needsUpdate = true
    return () => {
      assets.bodyGeo.dispose()
      assets.bodyMat.dispose()
      assets.stringGeo.dispose()
      assets.stringMat.dispose()
      assets.popGeo.dispose()
      assets.popMat.dispose()
    }
  }, [assets, data])

  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])
  const euler = useMemo(() => new THREE.Euler(), [])
  const scl = useMemo(() => new THREE.Vector3(), [])
  const tmpColor = useMemo(() => new THREE.Color(), [])

  const spawnPopBurst = (x, y, z, colorHex, isKiss) => {
    const burst = mobile ? 18 : 28
    for (let i = 0; i < burst; i++) {
      const idx = popCursorRef.current
      popCursorRef.current = (idx + 1) % maxPopParticles
      const p = assets.popPool[idx]
      const a = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const spd = 2.2 + Math.random() * 3.8
      p.active = true
      p.age = 0
      p.life = 0.55 + Math.random() * 0.4
      p.x = x
      p.y = y
      p.z = z
      p.vx = Math.sin(phi) * Math.cos(a) * spd
      p.vy = Math.cos(phi) * spd + 0.8
      p.vz = Math.sin(phi) * Math.sin(a) * spd
      tmpColor.set(isKiss ? (i % 2 ? '#ff6ea4' : '#ffe29c') : (i % 3 === 0 ? '#ffd77d' : colorHex))
      p.r = tmpColor.r
      p.g = tmpColor.g
      p.b = tmpColor.b
    }
  }

  const handleBalloonClick = (event) => {
    event.stopPropagation()
    if (performance.now() < scrollState.suppressFrameClickUntil) return
    const id = event.instanceId
    if (id === undefined || id < 0 || id >= count) return
    const now = performance.now() / 1000
    if (now - poppedAtRef.current[id] < 3.6) return // already popped & respawning

    poppedAtRef.current[id] = now
    const b = data[id]
    const p = livePositionsRef.current[id]
    spawnPopBurst(p.x, p.y, p.z, b.color, b.isKiss)
    playBalloonPop()
    if (b.isKiss) {
      onBalloonKiss?.({ id: `${id}-${now}`, color: b.color })
    }
  }

  useFrame(({ clock }, delta) => {
    if (!bodyRef.current || !stringRef.current) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const nowSec = performance.now() / 1000
    const windX = windUniforms?.uTulipWindDirection?.value?.x ?? 1
    const windZ = windUniforms?.uTulipWindDirection?.value?.y ?? 0

    data.forEach((b, i) => {
      const cycle = (b.phase + t * b.speed) % 1
      const y = 2.4 + cycle * 9.4
      const fade = Math.sin(cycle * Math.PI)
      const isPopped = (nowSec - poppedAtRef.current[i]) < 3.6
      const scale = isPopped ? 0.0001 : b.radius * (0.28 + Math.min(1, fade * 2.4) * 0.72)

      const driftX = cycle * windX * 2.1 + Math.sin(t * 1.1 + b.swayPhase) * 0.22
      const driftZ = cycle * windZ * 1.4 + Math.cos(t * 0.85 + b.swayPhase) * 0.16

      livePositionsRef.current[i].set(b.baseX + driftX, y, b.baseZ + driftZ)
      pos.set(b.baseX + driftX, isPopped ? -50 : y, b.baseZ + driftZ)
      euler.set(Math.sin(t * 1.1 + b.swayPhase) * 0.08, 0, Math.cos(t * 0.9 + b.swayPhase) * 0.09)
      quat.setFromEuler(euler)
      scl.set(scale * 0.92, scale * 1.14, scale * 0.92)
      matrix.compose(pos, quat, scl)
      bodyRef.current.setMatrixAt(i, matrix)

      pos.set(b.baseX + driftX, isPopped ? -50 : (y - scale * 1.14 - 0.65), b.baseZ + driftZ)
      quat.identity()
      scl.set(isPopped ? 0.0001 : 1, isPopped ? 0.0001 : Math.max(0.01, fade), isPopped ? 0.0001 : 1)
      matrix.compose(pos, quat, scl)
      stringRef.current.setMatrixAt(i, matrix)
    })

    bodyRef.current.instanceMatrix.needsUpdate = true
    stringRef.current.instanceMatrix.needsUpdate = true

    // Update pop burst shards
    const { popPool, popPos, popCol, popAlp } = assets
    for (let i = 0; i < maxPopParticles; i++) {
      const p = popPool[i]
      const i3 = i * 3
      if (!p.active) {
        popAlp[i] = 0
        popPos[i3 + 1] = -999
        continue
      }
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        popAlp[i] = 0
        popPos[i3 + 1] = -999
        continue
      }
      p.vy -= 6.5 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      popPos[i3] = p.x
      popPos[i3 + 1] = p.y
      popPos[i3 + 2] = p.z
      popCol[i3] = p.r
      popCol[i3 + 1] = p.g
      popCol[i3 + 2] = p.b
      popAlp[i] = 1 - (p.age / p.life)
    }
    assets.posAttr.needsUpdate = true
    assets.colAttr.needsUpdate = true
    assets.alpAttr.needsUpdate = true
  })

  return (
    <group name="red-black-balloons">
      <instancedMesh
        ref={bodyRef}
        args={[assets.bodyGeo, assets.bodyMat, count]}
        frustumCulled={false}
        onClick={handleBalloonClick}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      />
      <instancedMesh ref={stringRef} args={[assets.stringGeo, assets.stringMat, count]} frustumCulled={false} />
      <points geometry={assets.popGeo} material={assets.popMat} frustumCulled={false} />
    </group>
  )
}

function OverheadFairyCanopy({ mobile }) {
  const canopy = useMemo(() => {
    const strings = mobile ? 5 : 7
    const bulbsPerString = mobile ? 20 : 30
    const positions = []

    for (let s = 0; s < strings; s++) {
      const z = -69.5 - (s / (strings - 1)) * 7.8
      const baseY = 6.2 + (s % 2) * 0.35 + s * 0.16
      for (let b = 0; b < bulbsPerString; b++) {
        const u = b / (bulbsPerString - 1)
        const x = THREE.MathUtils.lerp(-10.5, 10.5, u)
        const sag = Math.sin(u * Math.PI) * 0.42
        positions.push([x, baseY - sag, z])
      }
    }

    const geo = new THREE.SphereGeometry(0.055, 6, 5)
    const mat = new THREE.MeshBasicMaterial({ color: '#ffe2a3', toneMapped: false })
    const mesh = new THREE.InstancedMesh(geo, mat, positions.length)
    const m = new THREE.Matrix4()
    const p = new THREE.Vector3()
    const q = new THREE.Quaternion()
    const sc = new THREE.Vector3(1, 1, 1)
    positions.forEach((pt, i) => {
      p.set(...pt)
      m.compose(p, q, sc)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.frustumCulled = false
    return { mesh, geo, mat }
  }, [mobile])

  useEffect(() => () => {
    canopy.mesh.dispose()
    canopy.geo.dispose()
    canopy.mat.dispose()
  }, [canopy])

  return <primitive object={canopy.mesh} />
}

function LuxuryGiftBox({ gift, mobile, onSelect }) {
  const { scene } = useGLTF(GIFT_MODEL_URL)
  const groupRef = useRef(null)
  const hoveredRef = useRef(false)

  const { obj, offset, scale } = useMemo(() => {
    const cloned = scene.clone(true)
    cloned.traverse((node) => {
      if (!node.isMesh || !node.material) return
      node.castShadow = !mobile
      node.receiveShadow = !mobile
      const mat = node.material.clone()
      const name = mat.name || ''

      if (/Mat_Gold_Satin_Ribbon|Mat_Gold_Trim/i.test(name)) {
        mat.color?.set(gift.ribbonColor)
        if ('metalness' in mat) mat.metalness = 0.72
        if ('roughness' in mat) mat.roughness = 0.28
      } else {
        // Tint main box body, panels, band, and lid to the gift's signature color
        mat.map = null
        mat.color?.set(gift.color)
        if ('metalness' in mat) mat.metalness = gift.metalness
        if ('roughness' in mat) mat.roughness = gift.roughness
        if ('emissive' in mat) {
          mat.emissive.set(gift.color)
          mat.emissiveIntensity = gift.emissiveIntensity ?? 0.22
        }
      }
      mat.needsUpdate = true
      node.material = mat
    })

    cloned.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(cloned)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const maxDim = Math.max(size.x, size.y, size.z)
    const s = maxDim > 0 ? 1.08 / maxDim : 0.48

    return {
      obj: cloned,
      scale: s,
      offset: [-center.x * s, -box.min.y * s, -center.z * s],
    }
  }, [scene, gift, mobile])

  useEffect(() => () => {
    obj.traverse((node) => {
      if (node.isMesh && node.material) {
        node.material.dispose?.()
      }
    })
  }, [obj])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    const t = clock.elapsedTime
    const targetScale = hoveredRef.current ? 1.07 : 1 + Math.sin(t * 2.1 + gift.position[0]) * 0.015
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.12)
    groupRef.current.scale.setScalar(s)
  })

  const handleClick = (event) => {
    event.stopPropagation()
    if (performance.now() < scrollState.suppressFrameClickUntil) return
    onSelect?.(gift)
  }

  return (
    <group
      ref={groupRef}
      position={[gift.position[0], -0.12, gift.position[2]]}
      rotation={[0, gift.rotationY, 0]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        hoveredRef.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hoveredRef.current = false
        document.body.style.cursor = ''
      }}
    >
      <primitive object={obj} position={offset} scale={scale} />
      {/* Subtle golden touch-hint ring flush on the grass beneath each luxury gift */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.49, 28]} />
        <meshBasicMaterial color={gift.id === 'gold' ? '#ffe599' : '#f7d89a'} transparent opacity={0.38} toneMapped={false} />
      </mesh>
    </group>
  )
}

function GiftBoxes({ mobile, onGiftSelect }) {
  return (
    <Suspense fallback={null}>
      {LUXURY_GIFTS.map((gift) => (
        <LuxuryGiftBox key={gift.id} gift={gift} mobile={mobile} onSelect={onGiftSelect} />
      ))}
    </Suspense>
  )
}

export default function CelebrationArea({ mobile, welcomeStarted, windUniforms, onGiftSelect, onBalloonKiss, onCakeClick }) {
  return (
    <group>
      <FloralArch mobile={mobile} />
      <NeonHappyBirthdaySign mobile={mobile} />
      <DrapedCakeTable mobile={mobile} onCakeClick={onCakeClick} />
      <OverheadFairyCanopy mobile={mobile} />
      <RisingRedBlackBalloons mobile={mobile} windUniforms={windUniforms} onBalloonKiss={onBalloonKiss} />
      <GiftBoxes mobile={mobile} onGiftSelect={onGiftSelect} />
      <OutdoorBillboard mobile={mobile} welcomeStarted={welcomeStarted} />
      <SkyshotFireworks mobile={mobile} welcomeStarted={welcomeStarted} />
      <mesh position={[0, -0.12, -77]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 20]} />
        <meshStandardMaterial color="#27422a" roughness={0.96} />
      </mesh>
      {welcomeStarted && (
        <Sparkles
          count={mobile ? 55 : 140}
          scale={[18, 9, 18]}
          position={[0, 4, -76]}
          size={mobile ? 2.4 : 3.2}
          speed={0.28}
          opacity={0.85}
          color="#ffe09e"
        />
      )}
      <pointLight position={[0, 5.2, -71.5]} color="#ffd59d" intensity={10} distance={24} decay={1.6} />
    </group>
  )
}

useGLTF.preload(CAKE_MODEL_URL)
useGLTF.preload(GIFT_MODEL_URL)
