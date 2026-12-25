import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { rng } from '../../lib/utils'
import { isExcludedFromMeadow, isOutsideVision } from './worldConfig'

const GROUND_Y = -0.225

function createGrassTuftGeometry() {
  const positions = []
  const heights = []
  const indices = []
  let offset = 0

  for (let blade = 0; blade < 3; blade++) {
    const angle = blade * (Math.PI * 2 / 3) + (blade === 2 ? 0.25 : 0)
    const cosA = Math.cos(angle)
    const sinA = Math.sin(angle)
    const bladeHeight = 0.24 + (blade % 2) * 0.08
    const lean = 0.075 + (blade % 2) * 0.025
    const baseHalf = 0.026
    const midHalf = 0.017

    // Base left / right
    positions.push(-sinA * baseHalf, 0, cosA * baseHalf)
    positions.push(sinA * baseHalf, 0, -cosA * baseHalf)
    heights.push(0, 0)

    // Mid left / right
    positions.push(
      cosA * lean * 0.45 - sinA * midHalf,
      bladeHeight * 0.56,
      sinA * lean * 0.45 + cosA * midHalf,
    )
    positions.push(
      cosA * lean * 0.45 + sinA * midHalf,
      bladeHeight * 0.56,
      sinA * lean * 0.45 - cosA * midHalf,
    )
    heights.push(0.56, 0.56)

    // Tip
    positions.push(cosA * lean, bladeHeight, sinA * lean)
    heights.push(1.0)

    indices.push(
      offset, offset + 1, offset + 2,
      offset + 1, offset + 3, offset + 2,
      offset + 2, offset + 3, offset + 4,
    )
    offset += 5
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('aBladeHeight', new THREE.Float32BufferAttribute(heights, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const grassVertexShader = `
  attribute float aBladeHeight;
  uniform float uTulipTime;
  uniform vec2 uTulipWindDirection;
  uniform float uTulipWindStrength;
  varying float vHeight;
  varying vec3 vTint;
  varying float vFogDepth;

  void main() {
    vHeight = aBladeHeight;
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #else
      vTint = vec3(1.0);
    #endif

    vec3 localPos = position;
    vec4 worldOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float phase = dot(worldOrigin.xz, vec2(0.45, 0.31));
    float sway = sin(uTulipTime * 1.65 + phase) * 0.65 + sin(uTulipTime * 2.9 + phase * 1.7) * 0.35;
    float bend = aBladeHeight * aBladeHeight * sway * (0.09 + uTulipWindStrength * 0.24);
    localPos.x += uTulipWindDirection.x * bend;
    localPos.z += uTulipWindDirection.y * bend;

    vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(localPos, 1.0);
    vFogDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const grassFragmentShader = `
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying float vHeight;
  varying vec3 vTint;
  varying float vFogDepth;

  void main() {
    vec3 rootColor = vec3(0.14, 0.28, 0.16);
    vec3 tipColor = vec3(0.42, 0.64, 0.34);
    vec3 color = mix(rootColor, tipColor, smoothstep(0.0, 0.95, vHeight)) * vTint;
    float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
    color = mix(color, uFogColor, fogFactor);
    gl_FragColor = vec4(color, 1.0);
  }
`

function createGrassPlacements(mobile) {
  const random = rng(99103)
  const placements = []
  const innerSpacing = mobile ? 0.52 : 0.36
  const innerHalfX = mobile ? 14 : 18
  const outerSpacing = mobile ? 0.95 : 0.68
  const outerHalfX = mobile ? 24 : 28

  for (let z = -86; z <= 2; z += innerSpacing) {
    for (let x = -innerHalfX; x <= innerHalfX; x += innerSpacing) {
      const px = x + (random() - 0.5) * innerSpacing * 0.82
      const pz = z + (random() - 0.5) * innerSpacing * 0.82
      if (isOutsideVision(px, pz, mobile) || isExcludedFromMeadow(px, pz)) continue
      placements.push({
        x: px,
        z: pz,
        rotY: random() * Math.PI * 2,
        scaleXZ: 0.65 + random() * 0.45,
        scaleY: 0.44 + random() * 0.34,
        tint: 0.82 + random() * 0.3,
      })
    }
  }

  for (let z = -86; z <= 2; z += outerSpacing) {
    for (let x = -outerHalfX; x <= outerHalfX; x += outerSpacing) {
      if (Math.abs(x) < innerHalfX) continue
      const px = x + (random() - 0.5) * outerSpacing * 0.84
      const pz = z + (random() - 0.5) * outerSpacing * 0.84
      if (isOutsideVision(px, pz, mobile) || isExcludedFromMeadow(px, pz)) continue
      placements.push({
        x: px,
        z: pz,
        rotY: random() * Math.PI * 2,
        scaleXZ: 0.72 + random() * 0.5,
        scaleY: 0.5 + random() * 0.38,
        tint: 0.8 + random() * 0.3,
      })
    }
  }

  return placements
}

export default function GardenGrass({ mobile, windUniforms }) {
  const placements = useMemo(() => createGrassPlacements(mobile), [mobile])

  const grass = useMemo(() => {
    const geometry = createGrassTuftGeometry()
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTulipTime: windUniforms?.uTulipTime ?? { value: 0 },
        uTulipWindDirection: windUniforms?.uTulipWindDirection ?? { value: new THREE.Vector2(1, 0) },
        uTulipWindStrength: windUniforms?.uTulipWindStrength ?? { value: 0.24 },
        uFogColor: { value: new THREE.Color('#0d1630') },
        uFogNear: { value: 46 },
        uFogFar: { value: 165 },
      },
      vertexShader: grassVertexShader,
      fragmentShader: grassFragmentShader,
      side: THREE.DoubleSide,
    })

    const mesh = new THREE.InstancedMesh(geometry, material, placements.length)
    mesh.name = 'garden-tiny-grass'
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.frustumCulled = false

    const matrix = new THREE.Matrix4()
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const scl = new THREE.Vector3()
    const color = new THREE.Color()

    placements.forEach((p, i) => {
      pos.set(p.x, GROUND_Y, p.z)
      euler.set(0, p.rotY, 0)
      quat.setFromEuler(euler)
      scl.set(p.scaleXZ, p.scaleY, p.scaleXZ)
      matrix.compose(pos, quat, scl)
      mesh.setMatrixAt(i, matrix)
      color.setRGB(p.tint * 0.96, p.tint, p.tint * 0.9)
      mesh.setColorAt(i, color)
    })

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return { mesh, geometry, material }
  }, [placements, windUniforms])

  useEffect(() => () => {
    grass.mesh.dispose()
    grass.geometry.dispose()
    grass.material.dispose()
  }, [grass])

  return <primitive object={grass.mesh} />
}
