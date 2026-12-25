import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../lib/scrollState'

const POINTER_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.65)

const VERTEX_WIND = `
uniform float uTulipTime;
uniform vec2 uTulipWindDirection;
uniform float uTulipWindStrength;
uniform float uTulipScrollWind;
uniform vec2 uTulipPointer;
uniform float uTulipInteraction;
uniform float uTulipRole;
uniform float uTulipPlantMinY;
uniform float uTulipPlantHeight;
uniform float uTulipPartMinY;
uniform float uTulipPartHeight;
uniform vec3 uTulipPartCenter;
uniform float uTulipPartRadius;
uniform float uTulipPartPhase;
uniform float uTulipBendScale;
varying float vTulipPetalHeight;
varying vec2 vTulipUv;

vec2 tulipWindAt(vec3 p, mat4 objectMatrix) {
  vec3 localX = normalize(objectMatrix[0].xyz);
  vec3 localZ = normalize(objectMatrix[2].xyz);
  vec2 worldWind = uTulipWindDirection;
  worldWind.y += uTulipScrollWind;
  vec2 root = objectMatrix[3].xz;
  float phase = dot(root, vec2(0.37, 0.23)) + uTulipPartPhase;
  float plantHeight = clamp((p.y - uTulipPlantMinY) / max(uTulipPlantHeight, 0.001), 0.0, 1.0);
  float gust = 0.78 + 0.22 * sin(uTulipTime * 0.41 + phase * 0.63);
  float turbulence = 1.0 + 0.08 * sin(uTulipTime * 1.73 + phase * 1.31 + p.y * 0.67);
  float heightGain = 0.78 + 0.22 * plantHeight;
  vec2 wind = vec2(dot(worldWind, localX.xz), dot(worldWind, localZ.xz));
  wind *= uTulipWindStrength * gust * turbulence * heightGain;
  float hanging = 1.0 - step(0.0, objectMatrix[1].y);
  float pendulum = sin(uTulipTime * 0.72 + phase) * (0.08 * uTulipWindStrength * hanging);
  wind += vec2(pendulum, -pendulum * 0.38);

  vec2 pointerDelta = objectMatrix[3].xy - uTulipPointer;
  float nearPointer = (1.0 - smoothstep(0.25, 2.15, length(pointerDelta))) * uTulipInteraction;
  float pushSide = sign(pointerDelta.x);
  vec2 pushWorld = vec2(pushSide * 0.24, 0.0);
  wind += vec2(dot(pushWorld, localX.xz), dot(pushWorld, localZ.xz)) * nearPointer;
  return wind;
}

vec3 tulipBendPosition(vec3 p, mat4 objectMatrix, vec2 wind) {
  if (uTulipRole < 0.5) return p;

  float plantT = clamp((p.y - uTulipPlantMinY) / max(uTulipPlantHeight, 0.001), 0.0, 1.0);
  float plantCurve = plantT * plantT;
  vec2 bend = wind * (2.05 * plantCurve * uTulipBendScale);
  float phase = dot(objectMatrix[3].xz, vec2(0.37, 0.23)) + uTulipPartPhase;

  if (uTulipRole > 1.5 && uTulipRole < 2.5) {
    float leafT = clamp((p.y - uTulipPartMinY) / max(uTulipPartHeight, 0.001), 0.0, 1.0);
    float leafCurve = leafT * leafT;
    vec2 flutterAxis = vec2(-wind.y, wind.x);
    bend += wind * (0.82 * leafCurve * uTulipBendScale);
    bend += flutterAxis * sin(uTulipTime * 2.35 + phase + p.x * 1.7 + p.y * 0.43) * (0.22 * leafT * uTulipBendScale);
  } else if (uTulipRole > 2.5) {
    float petalEdge = clamp(length(p.xz - uTulipPartCenter.xz) / max(uTulipPartRadius, 0.001), 0.0, 1.0);
    bend += wind * sin(uTulipTime * 1.65 + phase + p.y * 1.8) * (0.18 * petalEdge * uTulipBendScale);
  } else {
    vec2 flutterAxis = vec2(-wind.y, wind.x);
    bend += flutterAxis * sin(uTulipTime * 1.05 + phase + p.y * 0.28) * (0.035 * plantCurve * uTulipBendScale);
  }

  p.xz += bend;
  return p;
}

vec3 tulipBendNormal(vec3 n, vec3 p, vec2 wind) {
  if (uTulipRole < 0.5) return n;

  float plantT = clamp((p.y - uTulipPlantMinY) / max(uTulipPlantHeight, 0.001), 0.0, 1.0);
  vec2 slope = wind * (3.3 * plantT * uTulipBendScale / max(uTulipPlantHeight, 0.001));

  if (uTulipRole > 1.5 && uTulipRole < 2.5) {
    float leafT = clamp((p.y - uTulipPartMinY) / max(uTulipPartHeight, 0.001), 0.0, 1.0);
    slope += wind * (1.64 * leafT * uTulipBendScale / max(uTulipPartHeight, 0.001));
  }

  n.x -= slope.x * n.y;
  n.z -= slope.y * n.y;
  return normalize(n);
}
`

export function createWindUniforms() {
  return {
    uTulipTime: { value: 0 },
    uTulipWindDirection: { value: new THREE.Vector2(1, 0) },
    uTulipWindStrength: { value: 0.24 },
    uTulipScrollWind: { value: 0 },
    uTulipPointer: { value: new THREE.Vector2() },
    uTulipInteraction: { value: 0 },
  }
}

export function attachWindShader(material, part, plantBounds, windUniforms, depthOnly = false, bendScale = 1) {
  const roles = { other: 0, stem: 1, leaf: 2, petal: 3 }
  const partSize = part.bounds.getSize(new THREE.Vector3())
  const partCenter = part.bounds.getCenter(new THREE.Vector3())
  const partRadius = Math.max(partSize.x, partSize.z) * 0.5
  const plantSize = plantBounds.getSize(new THREE.Vector3())
  const phase = [...part.name].reduce((sum, char) => sum + char.charCodeAt(0) * 0.017, 0)

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, windUniforms, {
      uTulipRole: { value: roles[part.role] },
      uTulipPlantMinY: { value: plantBounds.min.y },
      uTulipPlantHeight: { value: plantSize.y },
      uTulipPartMinY: { value: part.bounds.min.y },
      uTulipPartHeight: { value: partSize.y },
      uTulipPartCenter: { value: partCenter },
      uTulipPartRadius: { value: partRadius },
      uTulipPartPhase: { value: phase },
      uTulipBendScale: { value: bendScale },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_WIND}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${depthOnly ? 'vec2 tulipWind = tulipWindAt(position, instanceMatrix);\n' : ''}transformed = tulipBendPosition(transformed, instanceMatrix, tulipWind);\nvTulipPetalHeight = clamp((position.y - uTulipPartMinY) / max(uTulipPartHeight, 0.001), 0.0, 1.0);\nvTulipUv = uv;`,
      )

    if (!depthOnly) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\nvec2 tulipWind = tulipWindAt(position, instanceMatrix);\nobjectNormal = tulipBendNormal(objectNormal, position, tulipWind);`,
      )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uTulipRole;\nvarying float vTulipPetalHeight;\nvarying vec2 vTulipUv;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\nif (uTulipRole > 2.5) {\n  diffuseColor.rgb *= mix(0.94, 1.035, smoothstep(0.08, 0.92, vTulipPetalHeight));\n} else if (uTulipRole > 1.5) {\n  float centerVein = 1.0 - smoothstep(0.0, 0.018, abs(vTulipUv.x - 0.5));\n  float ribLines = pow(max(0.0, sin(vTulipUv.y * 60.0 + abs(vTulipUv.x - 0.5) * 16.0)), 18.0);\n  float ribFade = smoothstep(0.035, 0.2, abs(vTulipUv.x - 0.5)) * (1.0 - smoothstep(0.35, 0.5, abs(vTulipUv.x - 0.5)));\n  diffuseColor.rgb *= 1.0 + centerVein * 0.11 + ribLines * ribFade * 0.025;\n}`,
        )
    }
  }
  material.customProgramCacheKey = () => `tulip-wind-v1-${depthOnly ? 'depth' : 'surface'}`
  material.needsUpdate = true
}

export function useWindField(uniforms) {
  const { gl } = useThree()
  const pointerActive = useRef(false)
  const pointerTarget = useRef(new THREE.Vector3())
  const pointerWorld = useRef(new THREE.Vector3())
  const motion = useRef({ angle: 0.18, angleVelocity: 0, strength: 0.24, strengthVelocity: 0 })
  const previousProgress = useRef(scrollState.progress)
  const scrollMotion = useRef({ value: 0, velocity: 0 })

  useEffect(() => {
    const canvas = gl.domElement
    const activate = () => { pointerActive.current = true }
    const deactivate = () => { pointerActive.current = false }
    canvas.addEventListener('pointermove', activate, { passive: true })
    canvas.addEventListener('pointerleave', deactivate, { passive: true })
    return () => {
      canvas.removeEventListener('pointermove', activate)
      canvas.removeEventListener('pointerleave', deactivate)
    }
  }, [gl])

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const targetAngle = 0.22 * Math.sin(time * 0.071) + 0.13 * Math.sin(time * 0.029 + 1.7)
    const targetStrength = 0.22 + 0.12 * Math.sin(time * 0.17) + 0.045 * Math.sin(time * 0.053 + 1.2)
    const stateMotion = motion.current
    const progress = scrollState.progress
    const scrollVelocity = (progress - previousProgress.current) / Math.max(dt, 1 / 120)
    previousProgress.current = progress
    const targetScrollWind = THREE.MathUtils.clamp(-scrollVelocity * 1.2, -0.48, 0.48)
    const scrollStateMotion = scrollMotion.current

    stateMotion.angleVelocity += ((targetAngle - stateMotion.angle) * 1.8 - stateMotion.angleVelocity * 1.7) * dt
    stateMotion.angle += stateMotion.angleVelocity * dt
    stateMotion.strengthVelocity += ((targetStrength - stateMotion.strength) * 3.4 - stateMotion.strengthVelocity * 2.2) * dt
    stateMotion.strength += stateMotion.strengthVelocity * dt
    scrollStateMotion.velocity += ((targetScrollWind - scrollStateMotion.value) * 18 - scrollStateMotion.velocity * 8) * dt
    scrollStateMotion.value += scrollStateMotion.velocity * dt

    uniforms.uTulipTime.value = time
    uniforms.uTulipWindStrength.value = stateMotion.strength
    uniforms.uTulipWindDirection.value.set(Math.cos(stateMotion.angle), Math.sin(stateMotion.angle))
    uniforms.uTulipScrollWind.value = scrollStateMotion.value

    let targetInteraction = 0
    if (pointerActive.current) {
      state.raycaster.setFromCamera(state.pointer, state.camera)
      if (state.raycaster.ray.intersectPlane(POINTER_PLANE, pointerTarget.current)) {
        pointerWorld.current.lerp(pointerTarget.current, 1 - Math.exp(-dt * 12))
        uniforms.uTulipPointer.value.set(pointerWorld.current.x, pointerWorld.current.y)
        targetInteraction = 1
      }
    }
    uniforms.uTulipInteraction.value = THREE.MathUtils.damp(uniforms.uTulipInteraction.value, targetInteraction, 3.5, dt)
  })
}
