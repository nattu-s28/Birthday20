import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Sparkles, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { playCakeCut, playMatchLight, playMatchStrike } from '../../lib/audio'

const CAKE_MODEL_URL = '/models/Cake/Birthday_Cake_Siva_Mah.glb'
const SMOKE_COUNT = 34
const SPARK_COUNT = 24
const SHOWCASE_DURATION = 10.0 // 10 full seconds slow spin showing cake piece

const SMOKE_VERTEX = `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * (220.0 / max(-mv.z, 1.0)), 0.0, 48.0);
  }
`
const SMOKE_FRAGMENT = `
  varying float vAlpha;
  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float soft = pow(max(0.0, 1.0 - d), 1.6);
    gl_FragColor = vec4(0.92, 0.9, 0.95, soft * vAlpha * 0.65);
  }
`

const SPARK_VERTEX = `
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(150.0 / max(-mv.z, 1.0), 3.0, 14.0);
  }
`
const SPARK_FRAGMENT = `
  varying float vAlpha;
  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(1.0, 0.78, 0.28, (1.0 - d * d) * vAlpha);
  }
`

function createWedgeGeometry(radius, height, angleRad) {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(radius, 0)
  const segs = 14
  for (let i = 1; i <= segs; i++) {
    const a = (i / segs) * angleRad
    shape.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  })
  geo.rotateX(-Math.PI / 2)
  geo.rotateY(Math.PI * 0.5 - angleRad * 0.5)
  geo.translate(0, -height / 2, -radius * 0.35)
  return geo
}

function createMatchboxLabelTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff3e1'
  ctx.fillRect(0, 0, 256, 160)
  ctx.fillStyle = '#b12a3b'
  ctx.fillRect(10, 10, 236, 140)
  ctx.strokeStyle = '#f2c872'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, 220, 124)
  ctx.fillStyle = '#ffe5a3'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 26px "Courier Prime", monospace'
  ctx.fillText('BIRTHDAY', 128, 62)
  ctx.font = '400 22px "Quiska", "Emilys Candy", Georgia, serif'
  ctx.fillText('Scratch Here', 128, 100)
  ctx.fillStyle = '#ffd1dc'
  ctx.font = '18px sans-serif'
  ctx.fillText('♥', 128, 126)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * 100% Manual Cursor/Touch Matchbox & Matchstick Lighting:
 * 1) User moves/drags the matchstick across the rough brown strike strip on the matchbox
 * 2) Once scratched enough -> golden sparks + flame lights the matchstick tip!
 * 3) User moves the flaming matchstick straight to the cake candle wick -> candle ignites!
 */
function ManualMatchLighting({
  active,
  mobile,
  pointerRef,
  matchProgressRef,
  onMatchLit,
  onCandleIgnited,
  onSequenceComplete,
}) {
  const boxRef = useRef(null)
  const stickRef = useRef(null)
  const flameRef = useRef(null)
  const flameLightRef = useRef(null)
  const stripGlowRef = useRef(null)

  const matchLitRef = useRef(false)
  const scratchDistRef = useRef(0)
  const lastStickXRef = useRef(null)
  const wickIgnitedRef = useRef(false)
  const exitTimerRef = useRef(0)
  const completedRef = useRef(false)
  const lastSparkRef = useRef(0)

  // Reusable raycasting scratch objects (zero per-frame allocations)
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const ndc = useMemo(() => new THREE.Vector2(), [])
  const hitPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.15), [])
  const hitPt = useMemo(() => new THREE.Vector3(), [])
  const stickTarget = useMemo(() => new THREE.Vector3(0.4, 1.8, 1.15), [])
  const wickWorld = useMemo(() => new THREE.Vector3(0, 2.32, 0.12), [])

  const assets = useMemo(() => {
    const labelTex = createMatchboxLabelTexture()
    const boxGeo = new THREE.BoxGeometry(0.86, 0.28, 0.44)
    const stripGeo = new THREE.BoxGeometry(0.88, 0.17, 0.025)
    const trayGeo = new THREE.BoxGeometry(0.82, 0.22, 0.4)
    const labelGeo = new THREE.PlaneGeometry(0.78, 0.39)

    const stickGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.78, 10)
    const headGeo = new THREE.SphereGeometry(0.048, 12, 10)
    const flameOuterGeo = new THREE.ConeGeometry(0.058, 0.2, 10)
    const flameInnerGeo = new THREE.ConeGeometry(0.03, 0.12, 8)

    const boxMat = new THREE.MeshStandardMaterial({ color: '#c43b4d', roughness: 0.65 })
    const trayMat = new THREE.MeshStandardMaterial({ color: '#d7a96f', roughness: 0.78 })
    const stripMat = new THREE.MeshStandardMaterial({ color: '#4a2e22', roughness: 0.96, emissive: '#ffab40', emissiveIntensity: 0 })
    const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 })
    const woodMat = new THREE.MeshStandardMaterial({ color: '#e1bc85', roughness: 0.72 })
    const headMat = new THREE.MeshStandardMaterial({ color: '#9c1c28', roughness: 0.55 })
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: '#ff9c2a', transparent: true, opacity: 0.94, toneMapped: false })
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: '#fff3b8', toneMapped: false })

    const sPos = new Float32Array(SPARK_COUNT * 3)
    const sAlp = new Float32Array(SPARK_COUNT)
    const sGeo = new THREE.BufferGeometry()
    const sPosAttr = new THREE.BufferAttribute(sPos, 3)
    const sAlpAttr = new THREE.BufferAttribute(sAlp, 1)
    sPosAttr.setUsage(THREE.DynamicDrawUsage)
    sAlpAttr.setUsage(THREE.DynamicDrawUsage)
    sGeo.setAttribute('position', sPosAttr)
    sGeo.setAttribute('aAlpha', sAlpAttr)
    const sMat = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERTEX,
      fragmentShader: SPARK_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const sPool = Array.from({ length: SPARK_COUNT }, () => ({
      active: false, age: 0, life: 0.4, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    }))

    return {
      labelTex, boxGeo, stripGeo, trayGeo, labelGeo, stickGeo, headGeo, flameOuterGeo, flameInnerGeo,
      boxMat, trayMat, stripMat, labelMat, woodMat, headMat, flameOuterMat, flameInnerMat,
      sGeo, sMat, sPosAttr, sAlpAttr, sPos, sAlp, sPool,
    }
  }, [])

  useEffect(() => () => {
    Object.values(assets).forEach((r) => r?.dispose?.())
  }, [assets])

  useEffect(() => {
    if (!active) {
      matchLitRef.current = false
      scratchDistRef.current = 0
      lastStickXRef.current = null
      wickIgnitedRef.current = false
      exitTimerRef.current = 0
      completedRef.current = false
      if (matchProgressRef) matchProgressRef.current = 0
    } else {
      stickTarget.set(mobile ? -0.5 : -0.68, 1.55, 1.15)
    }
  }, [active, matchProgressRef, mobile, stickTarget])

  const spawnSparks = (x, y, z, count = 6) => {
    let spawned = 0
    for (let i = 0; i < SPARK_COUNT && spawned < count; i++) {
      const sp = assets.sPool[i]
      if (sp.active) continue
      sp.active = true
      sp.age = 0
      sp.life = 0.28 + Math.random() * 0.22
      sp.x = x
      sp.y = y
      sp.z = z
      sp.vx = (Math.random() - 0.5) * 2.2
      sp.vy = 0.7 + Math.random() * 1.8
      sp.vz = (Math.random() - 0.2) * 1.1
      spawned++
    }
  }

  useFrame(({ camera, clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    if (!active) {
      if (boxRef.current) boxRef.current.visible = false
      if (stickRef.current) stickRef.current.visible = false
      return
    }

    const bx = mobile ? 0.45 : 0.78
    const by = 1.48
    const bz = 1.15

    // Show matchbox while unlit (fade out gracefully after matchstick catches fire)
    if (boxRef.current) {
      boxRef.current.visible = !wickIgnitedRef.current
      const boxTargetX = matchLitRef.current ? bx + 1.4 : bx
      boxRef.current.position.x = THREE.MathUtils.lerp(boxRef.current.position.x, boxTargetX, dt * 4.5)
      boxRef.current.position.y = by
      boxRef.current.position.z = bz
      boxRef.current.rotation.set(0.26, -0.16, 0.04)
    }

    // Pulse warm amber cue on the strike strip while waiting to scratch
    if (stripGlowRef.current) {
      stripGlowRef.current.emissiveIntensity = matchLitRef.current
        ? 0
        : 0.22 + Math.sin(t * 5) * 0.16
    }

    // Project user's live cursor/touch onto match interaction plane
    const ptr = pointerRef?.current
    const targetZ = matchLitRef.current ? 0.12 : bz + 0.24
    hitPlane.constant = -targetZ
    if (ptr?.hasMoved) {
      ndc.set(ptr.x, ptr.y)
      raycaster.setFromCamera(ndc, camera)
      if (raycaster.ray.intersectPlane(hitPlane, hitPt)) {
        stickTarget.set(
          THREE.MathUtils.clamp(hitPt.x, -2.1, 2.1),
          THREE.MathUtils.clamp(hitPt.y, 0.45, 3.15),
          targetZ,
        )
      }
    }

    if (stickRef.current && flameRef.current) {
      stickRef.current.visible = !completedRef.current
      if (wickIgnitedRef.current) {
        // Pull away cleanly after user successfully lit the candle!
        exitTimerRef.current += dt
        stickRef.current.position.x += dt * 2.1
        stickRef.current.position.y += dt * 0.8
        if (exitTimerRef.current >= 0.65 && !completedRef.current) {
          completedRef.current = true
          onSequenceComplete?.()
        }
      } else {
        stickRef.current.position.lerp(stickTarget, Math.min(1, dt * 22))
      }
      stickRef.current.rotation.set(0, 0, matchLitRef.current ? 0.82 : 1.05)

      const sx = stickRef.current.position.x
      const sy = stickRef.current.position.y
      const sz = stickRef.current.position.z

      // 1) Check real manual scratch across the matchbox strike strip!
      if (!matchLitRef.current && ptr?.hasMoved) {
        const onStrip = Math.abs(sx - bx) <= 0.56 && Math.abs(sy - by) <= 0.3
        if (onStrip) {
          if (lastStickXRef.current !== null) {
            const dx = Math.abs(sx - lastStickXRef.current)
            if (dx > 0.008) {
              scratchDistRef.current += dx
              const pct = Math.min(1, scratchDistRef.current / 0.55)
              if (matchProgressRef) matchProgressRef.current = pct
              if (t - lastSparkRef.current > 0.06) {
                lastSparkRef.current = t
                spawnSparks(sx, sy, sz + 0.02, 4)
                playMatchStrike()
              }
              if (scratchDistRef.current >= 0.55) {
                matchLitRef.current = true
                spawnSparks(sx, sy, sz + 0.04, 16)
                onMatchLit?.()
              }
            }
          }
          lastStickXRef.current = sx
        } else {
          lastStickXRef.current = null
        }
      }

      // 2) Check real manual touch of flaming matchstick tip to the candle wick!
      if (matchLitRef.current && !wickIgnitedRef.current) {
        const dist = stickRef.current.position.distanceTo(wickWorld)
        if (dist < 0.36) {
          wickIgnitedRef.current = true
          playMatchLight()
          spawnSparks(wickWorld.x, wickWorld.y, wickWorld.z + 0.08, 12)
          onCandleIgnited?.()
        }
      }

      // Matchstick tip flame
      const showFlame = matchLitRef.current && exitTimerRef.current < 0.65
      flameRef.current.visible = showFlame
      if (showFlame) {
        const flick = 1 + Math.sin(t * 24) * 0.12 + Math.cos(t * 37) * 0.06
        flameRef.current.scale.set(flick, 1 + Math.sin(t * 19) * 0.16, flick)
        flameRef.current.rotation.z = -(matchLitRef.current ? 0.82 : 1.05)
      }
      if (flameLightRef.current) flameLightRef.current.intensity = showFlame ? 3.5 : 0
    }

    // Update strike sparks
    const { sPool, sPos, sAlp } = assets
    for (let i = 0; i < SPARK_COUNT; i++) {
      const sp = sPool[i]
      const i3 = i * 3
      if (!sp.active) {
        sAlp[i] = 0
        sPos[i3 + 1] = -99
        continue
      }
      sp.age += dt
      if (sp.age >= sp.life) {
        sp.active = false
        sAlp[i] = 0
        sPos[i3 + 1] = -99
        continue
      }
      sp.vy -= 5.2 * dt
      sp.x += sp.vx * dt
      sp.y += sp.vy * dt
      sp.z += sp.vz * dt
      sPos[i3] = sp.x
      sPos[i3 + 1] = sp.y
      sPos[i3 + 2] = sp.z
      sAlp[i] = 1 - sp.age / sp.life
    }
    assets.sPosAttr.needsUpdate = true
    assets.sAlpAttr.needsUpdate = true
  })

  return (
    <>
      <group ref={boxRef} visible={false} position={[mobile ? 0.45 : 0.78, 1.48, 1.15]} name="birthday-matchbox">
        <mesh geometry={assets.boxGeo} material={assets.boxMat} />
        <mesh geometry={assets.trayGeo} material={assets.trayMat} position={[-0.08, 0, 0]} />
        <mesh geometry={assets.stripGeo} material={assets.stripMat} ref={(m) => { stripGlowRef.current = m?.material || null }} position={[0, 0, 0.22]} />
        <mesh geometry={assets.labelGeo} material={assets.labelMat} position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>

      <group ref={stickRef} visible={false} name="birthday-matchstick">
        <mesh geometry={assets.stickGeo} material={assets.woodMat} position={[0, 0.39, 0]} />
        <mesh geometry={assets.headGeo} material={assets.headMat} position={[0, 0, 0]} scale={[1, 1.35, 1]} />
        <group ref={flameRef} position={[0, 0.04, 0]} visible={false}>
          <mesh geometry={assets.flameOuterGeo} material={assets.flameOuterMat} position={[0, 0.08, 0]} />
          <mesh geometry={assets.flameInnerGeo} material={assets.flameInnerMat} position={[0, 0.05, 0]} />
          <pointLight ref={flameLightRef} color="#ffbe52" intensity={0} distance={4.5} decay={2} />
        </group>
      </group>

      <points geometry={assets.sGeo} material={assets.sMat} frustumCulled={false} />
    </>
  )
}

/**
 * Pure, minimal birthday cake wedge ONLY (no top cream swirl, no cherry, no pearls!).
 */
function CakeSlicePrize({ sliceRef, mobile }) {
  const assets = useMemo(() => {
    const spongeGeo = createWedgeGeometry(0.68, 0.38, 0.72)
    const fillingGeo = createWedgeGeometry(0.675, 0.045, 0.71)
    const spongeMat = new THREE.MeshStandardMaterial({ color: '#f7d9d0', roughness: 0.68 })
    const fillingMat = new THREE.MeshStandardMaterial({ color: '#e66c8d', roughness: 0.45 })
    return { spongeGeo, fillingGeo, spongeMat, fillingMat }
  }, [])

  useEffect(() => () => {
    Object.values(assets).forEach((r) => r?.dispose?.())
  }, [assets])

  return (
    <group ref={sliceRef} visible={false} name="birthday-cake-slice">
      <mesh geometry={assets.spongeGeo} material={assets.spongeMat} castShadow={!mobile} />
      <mesh geometry={assets.fillingGeo} material={assets.fillingMat} position={[0, -0.07, 0]} />
      <mesh geometry={assets.fillingGeo} material={assets.fillingMat} position={[0, 0.07, 0]} />
    </group>
  )
}

function CakeKnife({ knifeRef, mobile }) {
  const assets = useMemo(() => {
    const bladeGeo = new THREE.BoxGeometry(0.028, 0.18, 1.65)
    const bolsterGeo = new THREE.BoxGeometry(0.075, 0.14, 0.1)
    const handleGeo = new THREE.CylinderGeometry(0.048, 0.058, 0.85, 14)
    const bladeMat = mobile
      ? new THREE.MeshStandardMaterial({ color: '#eef1f6', metalness: 0.92, roughness: 0.18 })
      : new THREE.MeshPhysicalMaterial({ color: '#eef1f6', metalness: 0.94, roughness: 0.16, clearcoat: 0.8 })
    const goldMat = mobile
      ? new THREE.MeshStandardMaterial({ color: '#ecc262', metalness: 0.88, roughness: 0.22 })
      : new THREE.MeshPhysicalMaterial({ color: '#ecc262', metalness: 0.9, roughness: 0.22, clearcoat: 0.65 })
    const handleMat = mobile
      ? new THREE.MeshStandardMaterial({ color: '#fff3f6', roughness: 0.26, metalness: 0.08 })
      : new THREE.MeshPhysicalMaterial({ color: '#fff3f6', roughness: 0.26, clearcoat: 0.7 })
    return { bladeGeo, bolsterGeo, handleGeo, bladeMat, goldMat, handleMat }
  }, [mobile])

  useEffect(() => () => {
    Object.values(assets).forEach((r) => r?.dispose?.())
  }, [assets])

  return (
    <group ref={knifeRef} visible={false} name="cake-cutting-knife">
      <mesh geometry={assets.bladeGeo} material={assets.bladeMat} position={[0, 0, -0.25]} />
      <mesh geometry={assets.bolsterGeo} material={assets.goldMat} position={[0, 0, 0.6]} />
      <mesh geometry={assets.handleGeo} material={assets.handleMat} position={[0, 0, 1.05]} rotation={[Math.PI / 2, 0, 0]} />
    </group>
  )
}

function SmokePuff({ activeRef }) {
  const assets = useMemo(() => {
    const pos = new Float32Array(SMOKE_COUNT * 3)
    const sizes = new Float32Array(SMOKE_COUNT)
    const alphas = new Float32Array(SMOKE_COUNT)
    const geo = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    const sizeAttr = new THREE.BufferAttribute(sizes, 1)
    const alphaAttr = new THREE.BufferAttribute(alphas, 1)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    sizeAttr.setUsage(THREE.DynamicDrawUsage)
    alphaAttr.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', posAttr)
    geo.setAttribute('aSize', sizeAttr)
    geo.setAttribute('aAlpha', alphaAttr)
    const mat = new THREE.ShaderMaterial({
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    })
    const pool = Array.from({ length: SMOKE_COUNT }, () => ({
      active: false, age: 0, life: 2.0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1,
    }))
    return { geo, mat, posAttr, sizeAttr, alphaAttr, pos, sizes, alphas, pool }
  }, [])

  useEffect(() => () => {
    assets.geo.dispose()
    assets.mat.dispose()
  }, [assets])

  const spawnedRef = useRef(false)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (activeRef.current && !spawnedRef.current) {
      spawnedRef.current = true
      assets.pool.forEach((p, i) => {
        p.active = true
        p.age = -i * 0.025
        p.life = 1.6 + Math.random() * 1.1
        p.x = (Math.random() - 0.5) * 0.06
        p.y = 2.26
        p.z = (Math.random() - 0.5) * 0.06
        p.vx = (Math.random() - 0.5) * 0.28
        p.vy = 0.55 + Math.random() * 0.45
        p.vz = (Math.random() - 0.5) * 0.28
        p.size = 4.2 + Math.random() * 3.8
      })
    } else if (!activeRef.current) {
      spawnedRef.current = false
    }

    const { pool, pos, sizes, alphas } = assets
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = pool[i]
      const i3 = i * 3
      if (!p.active) {
        alphas[i] = 0
        pos[i3 + 1] = -99
        continue
      }
      p.age += dt
      if (p.age < 0) {
        alphas[i] = 0
        continue
      }
      if (p.age >= p.life) {
        p.active = false
        alphas[i] = 0
        pos[i3 + 1] = -99
        continue
      }
      const lt = p.age / p.life
      p.x += (p.vx + Math.sin(p.age * 3.2 + i) * 0.14) * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      pos[i3] = p.x
      pos[i3 + 1] = p.y
      pos[i3 + 2] = p.z
      sizes[i] = p.size * (0.65 + lt * 1.55)
      alphas[i] = Math.sin(lt * Math.PI) * (1 - lt * 0.4)
    }
    assets.posAttr.needsUpdate = true
    assets.sizeAttr.needsUpdate = true
    assets.alphaAttr.needsUpdate = true
  })

  return <points geometry={assets.geo} material={assets.mat} frustumCulled={false} />
}

function CloseUpBirthdayCake({ cakeGroupRef, mobile, cakeStage, candleLitRef, blowLevelRef, smokeActiveRef }) {
  const { scene } = useGLTF(CAKE_MODEL_URL)
  const flamesRef = useRef([])
  const flameLightRef = useRef(null)
  const flameScaleRef = useRef(0)

  const { cakeObj, offset, scale } = useMemo(() => {
    const cloned = scene.clone(true)
    const flames = []

    cloned.traverse((node) => {
      if (!node.isMesh) return
      node.castShadow = !mobile
      node.receiveShadow = !mobile
      const name = node.name || ''
      if (/Candle_Flame/i.test(name)) {
        flames.push({ mesh: node, baseScale: node.scale.clone() })
        if (node.material) {
          const mat = node.material.clone()
          mat.toneMapped = false
          if ('emissive' in mat) {
            mat.emissive.set(/Inner|Core/i.test(name) ? '#fff1b0' : '#ffaa33')
            mat.emissiveIntensity = /Inner|Core/i.test(name) ? 2.4 : 1.5
          }
          node.material = mat
        }
        node.visible = false
      } else if (node.material && !Array.isArray(node.material)) {
        const mat = node.material.clone()
        if (mat.name === 'Fondant_Ivory') {
          mat.roughness = Math.max(mat.roughness ?? 0.4, 0.52)
        }
        node.material = mat
      }
    })

    flamesRef.current = flames
    cloned.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(cloned)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const targetHeight = 2.08
    const s = size.y > 0 ? targetHeight / size.y : 0.48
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

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const isLit = cakeStage === 'lit' || cakeStage === 'listening' || (cakeStage === 'lighting' && candleLitRef.current)
    const blow = cakeStage === 'listening' ? (blowLevelRef?.current ?? 0) : 0

    smokeActiveRef.current = cakeStage === 'blown'
    flameScaleRef.current = THREE.MathUtils.damp(flameScaleRef.current, isLit ? 1 : 0, isLit ? 6.2 : 14, dt)
    const k = flameScaleRef.current

    flamesRef.current.forEach(({ mesh, baseScale }, i) => {
      mesh.visible = k > 0.03
      if (!mesh.visible) return
      const flicker = 1 + Math.sin(t * (16 + blow * 28) + i * 2.1) * (0.08 + blow * 0.34)
      const heightF = (1 + Math.sin(t * (13 + blow * 24) + i) * (0.1 + blow * 0.28)) * (1 - blow * 0.32)
      mesh.scale.set(baseScale.x * k * flicker, baseScale.y * k * Math.max(0.25, heightF), baseScale.z * k * flicker)
      mesh.rotation.z = blow * Math.sin(t * 26) * 0.55
    })

    if (flameLightRef.current) {
      flameLightRef.current.intensity = k * (4.2 + Math.sin(t * 14) * 0.35) * (1 - blow * 0.45)
    }
  })

  return (
    <group ref={cakeGroupRef}>
      <mesh position={[0, 0.09, 0]} receiveShadow={!mobile}>
        <cylinderGeometry args={[0.3, 0.48, 0.18, 32]} />
        <meshStandardMaterial color="#f8f2ea" roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.2, 0]} receiveShadow={!mobile}>
        <cylinderGeometry args={[0.92, 0.92, 0.05, 42]} />
        <meshStandardMaterial color="#fffbf4" roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.225, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.91, 0.018, 8, 42]} />
        <meshStandardMaterial color="#e8bf60" metalness={0.88} roughness={0.22} />
      </mesh>
      <group position={[0, 0.225, 0]}>
        <primitive object={cakeObj} position={offset} scale={scale} />
      </group>
      <pointLight
        ref={flameLightRef}
        position={[0, 2.38, 0.18]}
        color="#ffbe60"
        intensity={0}
        distance={8}
        decay={1.8}
      />
    </group>
  )
}

export default function CakeCuttingScene({
  mobile,
  cakeStage, // 'entering'|'off'|'lighting'|'lit'|'listening'|'blown'|'ready-cut'|'cutting'|'slice-showcase'|'message'
  blowLevelRef,
  pointerRef,
  matchProgressRef,
  cutDragProgressRef,
  onMatchLit,
  onLightingComplete,
  onPerformCut,
  onSliceShowcaseStart,
  onCutComplete,
}) {
  const camera = useThree((s) => s.camera)
  const cakeGroupRef = useRef(null)
  const knifeRef = useRef(null)
  const sliceRef = useRef(null)
  const stageRef = useRef(null)
  const smokeActiveRef = useRef(false)
  const candleLitRef = useRef(false)
  const cutProgressRef = useRef(0)
  const showcaseElapsedRef = useRef(0)
  const showcaseStartedRef = useRef(false)
  const cutDoneRef = useRef(false)
  const cutSoundPlayedRef = useRef(false)
  const cutTopYRef = useRef(null)
  const cutTriggeredRef = useRef(false)

  const camTarget = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(0, 1.18, 0), [])
  const knifeRaycaster = useMemo(() => new THREE.Raycaster(), [])
  const knifeNdc = useMemo(() => new THREE.Vector2(), [])
  const knifePlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.26), [])
  const knifeHit = useMemo(() => new THREE.Vector3(), [])
  const knifeTarget = useMemo(() => new THREE.Vector3(0, 2.55, 0.26), [])

  useEffect(() => {
    if (cakeStage === 'off' || cakeStage === 'entering') {
      candleLitRef.current = false
    }
    if (cakeStage !== 'ready-cut') {
      cutTopYRef.current = null
      cutTriggeredRef.current = false
    }
    if (cakeStage !== 'cutting' && cakeStage !== 'slice-showcase' && cakeStage !== 'message') {
      cutProgressRef.current = 0
      showcaseElapsedRef.current = 0
      showcaseStartedRef.current = false
      cutDoneRef.current = false
      cutSoundPlayedRef.current = false
      if (sliceRef.current) sliceRef.current.visible = false
      if (cakeGroupRef.current) {
        cakeGroupRef.current.scale.setScalar(1)
        cakeGroupRef.current.position.set(0, 0, 0)
        cakeGroupRef.current.visible = true
      }
      if (stageRef.current) {
        stageRef.current.scale.setScalar(1)
        stageRef.current.visible = true
      }
    }
  }, [cakeStage])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime

    if (cakeStage === 'slice-showcase') {
      camTarget.set(0, mobile ? 1.48 : 1.44, mobile ? 4.1 : 3.5)
    } else if (cakeStage === 'lighting') {
      camTarget.set(mobile ? 0.15 : 0.2, mobile ? 1.8 : 1.66, mobile ? 4.7 : 4.0)
    } else if (cakeStage === 'lit' || cakeStage === 'listening') {
      camTarget.set(0, mobile ? 1.78 : 1.62, mobile ? 4.25 : 3.65)
    } else if (cakeStage === 'ready-cut' || cakeStage === 'cutting') {
      camTarget.set(0, mobile ? 1.62 : 1.54, mobile ? 4.5 : 3.9)
    } else {
      camTarget.set(Math.sin(t * 0.25) * 0.16, mobile ? 1.68 : 1.52, mobile ? 4.5 : 3.9)
    }
    camera.position.lerp(camTarget, dt * 3.4)
    lookTarget.set(0, cakeStage === 'slice-showcase' ? 1.38 : 1.24, 0)
    camera.lookAt(lookTarget)

    // 100% Manual cursor/touch-controlled knife during 'ready-cut'
    if (knifeRef.current && cakeStage === 'ready-cut') {
      knifeRef.current.visible = true
      const ptr = pointerRef?.current
      if (ptr?.hasMoved) {
        knifeNdc.set(ptr.x, ptr.y)
        knifeRaycaster.setFromCamera(knifeNdc, camera)
        if (knifeRaycaster.ray.intersectPlane(knifePlane, knifeHit)) {
          knifeTarget.set(
            THREE.MathUtils.clamp(knifeHit.x, -1.8, 1.8),
            THREE.MathUtils.clamp(knifeHit.y, 0.35, 3.0),
            0.26,
          )
        }
      }
      knifeRef.current.position.lerp(knifeTarget, Math.min(1, dt * 22))
      knifeRef.current.rotation.set(ptr?.down ? 0.08 : -0.18, 0, 0)

      // Detect genuine manual downward cut straight through the cake!
      const kx = knifeRef.current.position.x
      const ky = knifeRef.current.position.y
      const overCake = Math.abs(kx) < 0.92
      if (ptr?.down && overCake) {
        if (cutTopYRef.current === null || ky > cutTopYRef.current) {
          cutTopYRef.current = ky
        }
        const sliceDrop = Math.max(0, cutTopYRef.current - ky)
        const pct = Math.min(1, sliceDrop / 0.95)
        if (cutDragProgressRef) cutDragProgressRef.current = pct
        if (sliceDrop >= 0.95 && !cutTriggeredRef.current) {
          cutTriggeredRef.current = true
          playCakeCut()
          cutSoundPlayedRef.current = true
          onPerformCut?.()
        }
      } else {
        cutTopYRef.current = null
        if (cutDragProgressRef) cutDragProgressRef.current = Math.max(0, (cutDragProgressRef.current || 0) - dt * 2)
      }
    } else if (knifeRef.current && cakeStage !== 'cutting') {
      knifeRef.current.visible = false
    }

    // Smooth transition after manual cut -> reveal plain cake piece
    if (cakeStage === 'cutting') {
      cutProgressRef.current = Math.min(1, cutProgressRef.current + dt * 0.5)
      const p = cutProgressRef.current

      if (knifeRef.current) {
        if (p < 0.32) {
          const lt = p / 0.32
          knifeRef.current.position.x += dt * 4.2
          knifeRef.current.position.y += dt * (1.8 + lt)
          knifeRef.current.rotation.set(0.1, 0, 0)
        } else {
          knifeRef.current.visible = false
        }
      }

      if (cakeGroupRef.current && p >= 0.12) {
        const ft = Math.min(1, (p - 0.12) / 0.38)
        const ease = 1 - ft * ft
        cakeGroupRef.current.scale.setScalar(Math.max(0.001, ease))
        cakeGroupRef.current.position.y = -ft * 0.55
        cakeGroupRef.current.visible = ease > 0.02
      }
      if (stageRef.current && p >= 0.2) {
        const sFade = Math.max(0.001, 1 - (p - 0.2) / 0.36)
        stageRef.current.scale.setScalar(sFade)
        stageRef.current.visible = sFade > 0.02
      }

      if (sliceRef.current) {
        if (p < 0.22) {
          sliceRef.current.visible = false
        } else {
          sliceRef.current.visible = true
          const st = Math.min(1, (p - 0.22) / 0.78)
          const ease = 1 - (1 - st) ** 3
          const targetZ = mobile ? 2.4 : 2.15
          sliceRef.current.position.set(0, THREE.MathUtils.lerp(1.02, 1.38, ease), THREE.MathUtils.lerp(0.1, targetZ, ease))
          sliceRef.current.rotation.set(0.28, THREE.MathUtils.lerp(-0.85, 0.25, ease), 0)
          sliceRef.current.scale.setScalar(THREE.MathUtils.lerp(0.45, mobile ? 1.25 : 1.4, ease))
        }
      }

      if (p >= 1 && !showcaseStartedRef.current) {
        showcaseStartedRef.current = true
        onSliceShowcaseStart?.()
      }
    }

    // 10-second slow smooth spinning plain cake piece showcase -> vanish everything
    if (cakeStage === 'slice-showcase' && sliceRef.current) {
      showcaseElapsedRef.current += dt
      const el = showcaseElapsedRef.current
      const baseZ = mobile ? 2.4 : 2.15
      const baseScale = mobile ? 1.25 : 1.4

      sliceRef.current.visible = true
      if (cakeGroupRef.current) cakeGroupRef.current.visible = false
      if (stageRef.current) stageRef.current.visible = false

      sliceRef.current.rotation.y += dt * 0.65
      sliceRef.current.rotation.x = 0.28 + Math.sin(t * 0.9) * 0.05
      sliceRef.current.position.set(0, 1.38 + Math.sin(t * 1.4) * 0.04, baseZ)

      if (el < SHOWCASE_DURATION - 1.2) {
        sliceRef.current.scale.setScalar(baseScale)
      } else {
        const vt = Math.min(1, (el - (SHOWCASE_DURATION - 1.2)) / 1.2)
        const ease = 1 - vt * vt
        sliceRef.current.scale.setScalar(Math.max(0.001, baseScale * ease))
        sliceRef.current.visible = ease > 0.02
      }

      if (el >= SHOWCASE_DURATION && !cutDoneRef.current) {
        cutDoneRef.current = true
        onCutComplete?.()
      }
    }
  })

  const showRoom = cakeStage !== 'message'

  return (
    <group name="cake-cutting-scene" visible={showRoom}>
      <color attach="background" args={['#120816']} />
      <fog attach="fog" args={['#120816', 9, 26]} />

      <ambientLight intensity={cakeStage === 'lit' || cakeStage === 'listening' ? 0.52 : 0.74} color="#ffe3ec" />
      <hemisphereLight args={['#ffd7e8', '#261428', 0.82]} />
      <directionalLight position={[3, 6, 5]} color="#fff1dc" intensity={1.4} castShadow={!mobile} />
      <directionalLight position={[-3.5, 4, -3]} color="#f3b6d4" intensity={0.75} />

      <group ref={stageRef}>
        <mesh position={[0, -0.02, 0]} receiveShadow={!mobile}>
          <cylinderGeometry args={[3.4, 3.6, 0.05, 48]} />
          <meshStandardMaterial color="#2a1626" roughness={0.45} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.28, 1.36, 48]} />
          <meshBasicMaterial color="#ecc271" toneMapped={false} />
        </mesh>
        <Sparkles count={mobile ? 36 : 85} scale={[6.5, 4.2, 4.5]} position={[0, 1.8, -0.4]} size={mobile ? 2.4 : 3.2} speed={0.28} color="#ffe09e" />
      </group>

      <Suspense fallback={null}>
        <CloseUpBirthdayCake
          cakeGroupRef={cakeGroupRef}
          mobile={mobile}
          cakeStage={cakeStage}
          candleLitRef={candleLitRef}
          blowLevelRef={blowLevelRef}
          smokeActiveRef={smokeActiveRef}
        />
      </Suspense>

      <ManualMatchLighting
        active={cakeStage === 'lighting'}
        mobile={mobile}
        pointerRef={pointerRef}
        matchProgressRef={matchProgressRef}
        onMatchLit={onMatchLit}
        onCandleIgnited={() => { candleLitRef.current = true }}
        onSequenceComplete={onLightingComplete}
      />

      <SmokePuff activeRef={smokeActiveRef} />
      <CakeKnife knifeRef={knifeRef} mobile={mobile} />
      <CakeSlicePrize sliceRef={sliceRef} mobile={mobile} />
    </group>
  )
}
