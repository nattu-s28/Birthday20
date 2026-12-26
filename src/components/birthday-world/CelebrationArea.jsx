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
import { attachWindShader } from '../TulipWind'
import { getGraphicsProfile } from '../../lib/graphicsProfile'

const CAKE_MODEL_URL = '/models/Cake/Birthday_Cake_Siva_Mah.glb'
const GIFT_MODEL_URL = '/models/Gift/Luxury_Gift_Box.glb'
const TULIP_MODEL_URL = '/models/tulips/Tulips-optimized.glb'
const TULIP_PETAL_RE = /petal|corolla|blossom|bloom|flower[\s_-]*head/i
const ARCH_TULIP_COLORS = ['#ff85a8', '#ffd9e4', '#fff5ec', '#e94f7c', '#f7b28f', '#c99ce6', '#f4c678', '#d2779b']

const ARCH_Z = -76.2
const TABLE_Z = -74.8
const TABLE_TOP_Y = 1.04

function extractTulipParts(scene) {
  scene.updateMatrixWorld(true)
  const parts = []
  const bounds = new THREE.Box3()
  const meshBounds = new THREE.Box3()

  const pushPart = (mesh, geometry, material, ownsGeometry = false) => {
    geometry.computeBoundingBox()
    if (!geometry.attributes.uv) {
      const pos = geometry.attributes.position
      const box = geometry.boundingBox
      const size = box.getSize(new THREE.Vector3())
      const uv = new Float32Array(pos.count * 2)
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = size.x > 0 ? (pos.getX(i) - box.min.x) / size.x : 0.5
        uv[i * 2 + 1] = size.y > 0 ? (pos.getY(i) - box.min.y) / size.y : 0.5
      }
      geometry = geometry.clone()
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      ownsGeometry = true
    }
    const label = [mesh.name, material?.name].filter(Boolean).join(' ')
    const role = TULIP_PETAL_RE.test(label) ? 'petal' : /leaf/i.test(label) ? 'leaf' : /stem/i.test(label) ? 'stem' : 'other'
    parts.push({
      geometry,
      material,
      matrix: mesh.matrixWorld.clone(),
      bounds: geometry.boundingBox.clone(),
      petals: role === 'petal',
      role,
      name: mesh.name || material?.name || 'tulip-part',
      ownsGeometry,
    })
  }

  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return
    obj.geometry.computeBoundingBox()
    meshBounds.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld)
    bounds.union(meshBounds)
    if (Array.isArray(obj.material) && obj.geometry.groups.length) {
      obj.material.forEach((mat, matIdx) => {
        const groups = obj.geometry.groups.filter((g) => g.materialIndex === matIdx)
        if (!groups.length) return
        const srcIdx = obj.geometry.index?.array
        const idxCount = srcIdx?.length ?? obj.geometry.attributes.position.count
        const indices = []
        for (const g of groups) {
          const end = Math.min(g.start + g.count, idxCount)
          for (let i = g.start; i < end; i++) indices.push(srcIdx ? srcIdx[i] : i)
        }
        const geo = new THREE.BufferGeometry()
        for (const [k, attr] of Object.entries(obj.geometry.attributes)) geo.setAttribute(k, attr)
        geo.setIndex(indices)
        pushPart(obj, geo, mat, true)
      })
    } else if (!Array.isArray(obj.material)) {
      pushPart(obj, obj.geometry, obj.material)
    }
  })

  if (!parts.length || bounds.isEmpty()) return null
  const height = bounds.max.y - bounds.min.y
  return {
    parts,
    bounds,
    scale: height > 0 ? 0.78 / height : 1,
    center: new THREE.Vector3((bounds.min.x + bounds.max.x) / 2, bounds.min.y, (bounds.min.z + bounds.max.z) / 2),
  }
}

function TulipArchInstances({ mobile, windUniforms }) {
  const { scene } = useGLTF(TULIP_MODEL_URL)

  const arch = useMemo(() => {
    const model = extractTulipParts(scene)
    if (!model) return null
    const random = rng(5182)

    // Wider lush ring path (x = ±4.05, apex = 5.93) keeping H & y on the neon sign completely unobstructed
    const points = []
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(-4.05, -0.05 + (i / 10) * 2.2, 0))
    for (let i = 1; i < 36; i++) {
      const a = Math.PI - (i / 36) * Math.PI
      points.push(new THREE.Vector3(Math.cos(a) * 4.05, 2.15 + Math.sin(a) * 3.78, 0))
    }
    for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(4.05, 2.15 - (i / 10) * 2.2, 0))
    const curve = new THREE.CatmullRomCurve3(points)

    const frameGeo = new THREE.TubeGeometry(curve, mobile ? 36 : 56, 0.032, 6, false)
    frameGeo.translate(0, 0, -0.14)
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2b4f28', roughness: 0.9 })

    // Optimized two-layer GPU-instanced arch (still only 10 draw calls & fewer tris than before!):
    // 1. basePlacements: full tulips (stem + leaves + petals) wrapping outer, sideways & inner arch
    // 2. bloomPlacements: petal-head-only instances recessed along -Z so colorful tulip heads sit
    //    flush directly over the green centerline spine (red-marked gap) with zero green spaces!
    const baseTotal = mobile ? 140 : 400
    const bloomTotal = mobile ? 160 : 420
    const mobileBoost = mobile ? 1.14 : 1
    const upAxis = new THREE.Vector3(0, 1, 0)
    const normal = new THREE.Vector3()
    const binormal = new THREE.Vector3(0, 0, 1) // front (+Z)
    const dir = new THREE.Vector3()
    const tmpQuat = new THREE.Quaternion()
    const spinQuat = new THREE.Quaternion()
    const basePlacements = []
    const bloomPlacements = []

    // Distance along local +Y from model origin (stem bottom) to center of the tulip flower head
    // (Tulips-optimized.glb petals span y=5.52..7.24 out of total height 7.34 -> center ≈ 0.87)
    const headDist = 0.688

    for (let i = 0; i < baseTotal; i++) {
      const u = THREE.MathUtils.clamp((i + random() * 0.35) / baseTotal, 0.002, 0.998)
      const pt = curve.getPoint(u)
      const tangent = curve.getTangent(u)
      normal.set(-tangent.y, tangent.x, 0).normalize() // outward radial in XY plane

      // 5 directions fanning outer, inner, front-outer, front-inner & sideways leaves
      const slot = i % 5
      let outWeight = 0.9
      let frontWeight = 0.2
      let upBias = 0.25
      let scaleBase = 0.92
      if (slot === 0) {
        outWeight = 0.95
        frontWeight = 0.14
        upBias = 0.56
        scaleBase = 0.95
      } else if (slot === 1) {
        outWeight = -0.92
        frontWeight = 0.24
        upBias = 0.08
        scaleBase = 0.82
      } else if (slot === 2) {
        outWeight = 0.62
        frontWeight = 0.72
        upBias = -0.06
        scaleBase = 0.9
      } else if (slot === 3) {
        outWeight = -0.58
        frontWeight = 0.76
        upBias = -0.08
        scaleBase = 0.84
      } else {
        outWeight = i % 10 === 4 ? 1.0 : -0.78
        frontWeight = 0.18
        upBias = 0.16
        scaleBase = 0.86
      }

      dir.set(0, 0, 0)
        .addScaledVector(normal, outWeight + (random() - 0.5) * 0.24)
        .addScaledVector(binormal, frontWeight + (random() - 0.5) * 0.22)
      dir.y += upBias + (random() - 0.5) * 0.18
      if (dir.lengthSq() < 0.001) dir.set(0, 1, 0)
      dir.normalize()

      tmpQuat.setFromUnitVectors(upAxis, dir)
      spinQuat.setFromAxisAngle(upAxis, random() * Math.PI * 2)
      tmpQuat.multiply(spinQuat)

      const plScale = (scaleBase + random() * 0.26) * mobileBoost
      // Pull full tulips slightly back along -dir so green stems stay tucked behind the flower heads
      const pullBack = -0.18 * plScale
      basePlacements.push({
        p: [pt.x + dir.x * pullBack, pt.y + dir.y * pullBack, pt.z - 0.12 + dir.z * pullBack],
        q: tmpQuat.clone(),
        scale: plScale,
        color: Math.floor(random() * ARCH_TULIP_COLORS.length),
      })
    }

    // 3 tightly staggered rows directly over the centerline spine (red-marked green strip)
    // Only the 6 petals are instanced here -> zero hidden back-side stem/leaf geometry!
    const spineOffsets = [0.0, -0.15, 0.15]
    for (let i = 0; i < bloomTotal; i++) {
      const row = i % 3
      const u = THREE.MathUtils.clamp((i + random() * 0.42) / bloomTotal, 0.002, 0.998)
      const pt = curve.getPoint(u)
      const tangent = curve.getTangent(u)
      normal.set(-tangent.y, tangent.x, 0).normalize()

      const radialOff = spineOffsets[row] + (random() - 0.5) * 0.09
      const frontZ = (row === 0 ? 0.22 : 0.16) + random() * 0.1

      dir.set(
        normal.x * (radialOff * 1.45 + (random() - 0.5) * 0.26),
        normal.y * (radialOff * 1.45 + (random() - 0.5) * 0.26) + (random() - 0.5) * 0.2,
        1.0
      ).normalize()

      tmpQuat.setFromUnitVectors(upAxis, dir)
      spinQuat.setFromAxisAngle(upAxis, random() * Math.PI * 2)
      tmpQuat.multiply(spinQuat)

      const plScale = ((row === 0 ? 1.08 : 0.98) + random() * 0.28) * mobileBoost
      // Position instance origin behind the arch so the colorful flower head lands flush on the spine!
      const tx = pt.x + normal.x * radialOff
      const ty = pt.y + normal.y * radialOff
      const tz = pt.z + frontZ
      bloomPlacements.push({
        p: [tx - dir.x * headDist * plScale, ty - dir.y * headDist * plScale, tz - dir.z * headDist * plScale],
        q: tmpQuat.clone(),
        scale: plScale,
        color: Math.floor(random() * ARCH_TULIP_COLORS.length),
      })
    }

    const allPetalPlacements = [...basePlacements, ...bloomPlacements]
    const baseOffset = new THREE.Matrix4().makeTranslation(-model.center.x, -model.center.y, -model.center.z)
    const pos = new THREE.Vector3()
    const scl = new THREE.Vector3()
    const placeMat = new THREE.Matrix4()
    const finalMat = new THREE.Matrix4()
    const col = new THREE.Color()

    const meshes = model.parts.map((part) => {
      const mat = part.material.clone()
      if (!mat.map && mat.color?.getHex() === 0xffffff) {
        if (part.role === 'leaf') mat.color.set('#4c7c42')
        if (part.role === 'stem') mat.color.set('#3d683a')
      }
      if ('emissive' in mat) {
        if (part.role === 'petal') {
          mat.emissive.set('#2c121a')
          mat.emissiveIntensity = 0.34
        } else {
          mat.emissive.set('#0e2410')
          mat.emissiveIntensity = 0.24
        }
      }
      // Lively physical wind sway directly on the GPU vertex shader (leaves + petals + stems)
      attachWindShader(mat, part, model.bounds, windUniforms, false, 0.88)
      const list = part.petals ? allPetalPlacements : basePlacements
      const inst = new THREE.InstancedMesh(part.geometry, mat, list.length)
      inst.userData.ownsGeometry = part.ownsGeometry
      inst.frustumCulled = false
      const partMat = baseOffset.clone().multiply(part.matrix)
      list.forEach((pl, i) => {
        pos.set(...pl.p)
        scl.setScalar(pl.scale * model.scale)
        placeMat.compose(pos, pl.q, scl)
        finalMat.copy(placeMat).multiply(partMat)
        inst.setMatrixAt(i, finalMat)
        if (part.petals) {
          inst.setColorAt(i, col.set(ARCH_TULIP_COLORS[pl.color]))
        } else {
          inst.setColorAt(i, col.set(i % 2 ? '#4d7f42' : '#3a6635'))
        }
      })
      inst.instanceMatrix.needsUpdate = true
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true
      return inst
    })

    return { frameGeo, frameMat, meshes }
  }, [mobile, scene, windUniforms])

  useEffect(() => () => {
    if (!arch) return
    arch.frameGeo.dispose()
    arch.frameMat.dispose()
    arch.meshes.forEach((m) => {
      if (m.userData.ownsGeometry) m.geometry.dispose()
      m.material?.dispose?.()
      m.dispose?.()
    })
  }, [arch])

  if (!arch) return null
  return (
    <group position={[0, 0, ARCH_Z]} name="floral-arch">
      <mesh geometry={arch.frameGeo} material={arch.frameMat} />
      {arch.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  )
}

function FloralArch({ mobile, windUniforms }) {
  return (
    <Suspense fallback={null}>
      <TulipArchInstances mobile={mobile} windUniforms={windUniforms} />
    </Suspense>
  )
}

function NeonHappyBirthdaySign({ mobile }) {
  const matRef = useRef(null)

  const texture = useMemo(() => {
    const w = 1280
    const h = 640
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const fontStack = '"Quiska", "Emilys Candy", Georgia, serif'
      let size1 = Math.round(h * 0.175)
      ctx.font = `${size1}px ${fontStack}`
      const m1 = ctx.measureText('Happiest Birthday').width
      if (m1 > w * 0.78) size1 = Math.max(Math.round(h * 0.11), Math.floor(size1 * ((w * 0.78) / m1)))
      const size2 = Math.round(h * 0.22)

      // Deep outer warm gold neon bloom aura (extra radiant even without post-processing bloom!)
      ctx.shadowColor = '#ff8c1a'
      ctx.shadowBlur = h * 0.16
      ctx.fillStyle = '#ffb84d'
      ctx.font = `${size1}px ${fontStack}`
      ctx.fillText('Happiest Birthday', w / 2, h * 0.36)
      ctx.font = `${size2}px ${fontStack}`
      ctx.fillText('Siva Mah', w / 2, h * 0.67)

      // Mid warm amber neon halo
      ctx.shadowColor = '#ffaa33'
      ctx.shadowBlur = h * 0.085
      ctx.fillStyle = '#ffd982'
      ctx.font = `${size1}px ${fontStack}`
      ctx.fillText('Happiest Birthday', w / 2, h * 0.36)
      ctx.font = `${size2}px ${fontStack}`
      ctx.fillText('Siva Mah', w / 2, h * 0.67)

      // Bright crisp inner neon tube core
      ctx.shadowColor = '#ffcf66'
      ctx.shadowBlur = h * 0.032
      ctx.fillStyle = '#fffcf0'
      ctx.font = `${size1}px ${fontStack}`
      ctx.fillText('Happiest Birthday', w / 2, h * 0.36)
      ctx.font = `${size2}px ${fontStack}`
      ctx.fillText('Siva Mah', w / 2, h * 0.67)
      ctx.restore()
    }

    draw()
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = getGraphicsProfile(mobile).textAnisotropy
    tex.needsUpdate = true

    const repaint = () => {
      draw()
      tex.needsUpdate = true
    }
    document.fonts?.load?.('400 72px "Emilys Candy"').then(repaint).catch(() => {})
    document.fonts?.ready?.then(repaint)

    return tex
  }, [mobile])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(({ clock }) => {
    if (!matRef.current) return
    matRef.current.opacity = 0.94 + Math.sin(clock.elapsedTime * 2.2) * 0.05
  })

  return (
    <group position={[0, 4.08, ARCH_Z + 0.56]}>
      {/* Soft additive neon aura plane so the sign glows warmly on both mobile and desktop */}
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[5.45, 2.73]} />
        <meshBasicMaterial
          map={texture}
          color="#ffd080"
          transparent
          opacity={0.52}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <planeGeometry args={[5.45, 2.73]} />
        <meshBasicMaterial
          ref={matRef}
          map={texture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 0, 0.85]} color="#ffbe6b" intensity={11} distance={16} decay={1.6} />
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
        if (mobile) {
          // Disable heavy clearcoat/sheen shader paths on phones while keeping exact fondant color & shine
          if ('clearcoat' in mat) mat.clearcoat = 0
          if ('sheen' in mat) mat.sheen = 0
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
    const bodyGeo = new THREE.SphereGeometry(1, mobile ? 12 : 16, mobile ? 10 : 12)
    // Skip expensive clearcoat shader pass on mobile while keeping glossy balloons on Desktop Ultra
    const bodyMat = getGraphicsProfile(mobile).useClearcoat
      ? new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        emissive: '#140507',
        emissiveIntensity: 0.2,
      })
      : new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.22,
        metalness: 0.2,
        emissive: '#1a060a',
        emissiveIntensity: 0.24,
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
      if (mobile && 'sheen' in mat) mat.sheen = 0
      if (mobile && 'clearcoat' in mat) mat.clearcoat = 0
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
      {/* Subtle golden touch-hint ring cleanly above grass to eliminate Z-fighting flicker */}
      <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.49, 28]} />
        <meshBasicMaterial color={gift.id === 'gold' ? '#ffe599' : '#f7d89a'} transparent opacity={0.38} toneMapped={false} polygonOffset polygonOffsetFactor={-1} />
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

function paintLoveLetterTexture(canvas) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  ctx.clearRect(0, 0, w, h)

  // Warm vintage cream envelope body
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#fffdf7')
  bg.addColorStop(0.55, '#fbf0dc')
  bg.addColorStop(1, '#efd8b5')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Delicate double gold border
  ctx.strokeStyle = '#c8953e'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, w - 28, h - 28)
  ctx.strokeStyle = 'rgba(200,149,62,0.45)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, w - 48, h - 48)

  // Crisp subtle envelope fold lines
  ctx.strokeStyle = 'rgba(176,128,72,0.28)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(14, 14)
  ctx.lineTo(w / 2, h * 0.44)
  ctx.lineTo(w - 14, 14)
  ctx.stroke()

  // Initial cover title printed on the letter
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#9c234b'
  ctx.font = '700 46px "Quiska", "Emilys Candy", Georgia, serif'
  ctx.fillText('Happiest Birthday', w / 2, h * 0.61)
  ctx.fillStyle = '#b6315d'
  ctx.font = '700 54px "Quiska", "Emilys Candy", Georgia, serif'
  ctx.fillText('Ammuuuuuuu', w / 2, h * 0.78)
  ctx.restore()
}

function LoveLetterStand({ mobile, onSelect }) {
  const groupRef = useRef(null)
  const hoveredRef = useRef(false)
  const letterRef = useRef(null)

  const assets = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 360
    paintLoveLetterTexture(canvas)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = mobile ? 2 : 4
    tex.needsUpdate = true

    const sealShape = new THREE.Shape()
    sealShape.moveTo(0, -0.075)
    sealShape.bezierCurveTo(-0.11, 0.01, -0.1, 0.095, 0, 0.04)
    sealShape.bezierCurveTo(0.1, 0.095, 0.11, 0.01, 0, -0.075)
    const sealGeo = new THREE.ExtrudeGeometry(sealShape, { depth: 0.018, bevelEnabled: false })
    return { canvas, tex, sealGeo }
  }, [mobile])

  useEffect(() => {
    let alive = true
    document.fonts?.ready?.then(() => {
      if (!alive) return
      paintLoveLetterTexture(assets.canvas)
      assets.tex.needsUpdate = true
    })
    return () => {
      alive = false
      assets.tex.dispose()
      assets.sealGeo.dispose()
    }
  }, [assets])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (letterRef.current) {
      letterRef.current.position.y = 0.88 + Math.sin(t * 2.2) * 0.028
      letterRef.current.rotation.z = Math.sin(t * 1.4) * 0.025
    }
    if (groupRef.current) {
      const targetScale = hoveredRef.current ? 1.08 : 1.0
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.14))
    }
  })

  const handleClick = (e) => {
    e.stopPropagation()
    onSelect?.()
  }

  return (
    <group
      ref={groupRef}
      position={[3.55, -0.12, -72.85]}
      rotation={[0, -0.32, 0]}
      name="celebration-love-letter"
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
      {/* Slender brushed-gold stand base + column */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.24, 0.28, 0.08, 20]} />
        <meshStandardMaterial color="#d8ae52" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.032, 0.048, 0.72, 12]} />
        <meshStandardMaterial color="#e0b95f" metalness={0.85} roughness={0.24} />
      </mesh>

      {/* Tilted vintage ivory love letter envelope displaying "Happiest Birthday Ammuuuuuuu" */}
      <group ref={letterRef} position={[0, 0.88, 0]} rotation={[-0.42, 0, 0]}>
        <mesh castShadow={!mobile}>
          <boxGeometry args={[0.88, 0.62, 0.035]} />
          <meshStandardMaterial color="#f6e7cf" roughness={0.58} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[0.84, 0.58]} />
          <meshBasicMaterial map={assets.tex} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
        {/* Crimson wax heart seal centered on the envelope flap */}
        <mesh geometry={assets.sealGeo} position={[0, 0.055, 0.024]}>
          <meshStandardMaterial
            color="#c91f48"
            roughness={0.26}
            metalness={0.18}
            emissive="#ff4778"
            emissiveIntensity={0.35}
          />
        </mesh>
      </group>

      {/* Subtle golden touch-hint ring cleanly above the grass */}
      <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.36, 0.43, 28]} />
        <meshBasicMaterial color="#ffe29a" transparent opacity={0.44} toneMapped={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
    </group>
  )
}

export default function CelebrationArea({ mobile, welcomeStarted, windUniforms, onGiftSelect, onBalloonKiss, onCakeClick, onLetterClick }) {
  return (
    <group>
      <FloralArch mobile={mobile} windUniforms={windUniforms} />
      <NeonHappyBirthdaySign mobile={mobile} />
      <DrapedCakeTable mobile={mobile} onCakeClick={onCakeClick} />
      <OverheadFairyCanopy mobile={mobile} />
      <RisingRedBlackBalloons mobile={mobile} windUniforms={windUniforms} onBalloonKiss={onBalloonKiss} />
      <GiftBoxes mobile={mobile} onGiftSelect={onGiftSelect} />
      <LoveLetterStand mobile={mobile} onSelect={onLetterClick} />
      <OutdoorBillboard mobile={mobile} welcomeStarted={welcomeStarted} />
      <SkyshotFireworks mobile={mobile} welcomeStarted={welcomeStarted} />
      <mesh position={[0, -0.12, -77]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={!mobile}>
        <planeGeometry args={[22, 20]} />
        <meshStandardMaterial color="#27422a" roughness={0.96} polygonOffset polygonOffsetFactor={-1} />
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
useGLTF.preload(TULIP_MODEL_URL)
