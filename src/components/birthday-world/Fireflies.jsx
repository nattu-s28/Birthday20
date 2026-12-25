import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../../lib/utils'

const vertexShader = `
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRadius;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vGlow;

  void main() {
    float t = uTime * aSpeed + aPhase;
    vec3 pos = position;
    pos.x += sin(t * 0.8 + aPhase) * aRadius;
    pos.y += sin(t * 1.15 + aPhase * 1.7) * (aRadius * 0.45);
    pos.z += cos(t * 0.65 + aPhase * 1.3) * aRadius;

    float blink = 0.25 + 0.75 * pow(max(0.0, sin(t * 2.1 + aPhase * 3.1)), 3.0);
    vGlow = blink;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(-mvPosition.z, 1.0)), 2.5, 28.0);
  }
`

const fragmentShader = `
  varying float vGlow;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float core = pow(max(0.0, 1.0 - d), 2.4);
    float halo = pow(max(0.0, 1.0 - d), 1.15) * 0.45;
    vec3 color = mix(vec3(0.95, 0.72, 0.22), vec3(1.0, 0.96, 0.65), core);
    float alpha = (core + halo) * vGlow;
    gl_FragColor = vec4(color * (1.25 + core * 0.9), alpha);
  }
`

export default function Fireflies({ mobile }) {
  const count = mobile ? 95 : 220
  const materialRef = useRef(null)

  const { geometry, material } = useMemo(() => {
    const random = rng(77412)
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const speeds = new Float32Array(count)
    const radii = new Float32Array(count)
    const sizes = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      // Keep fireflies completely clear of the walking tunnel corridor (|x| < 6.5 for z in [-67, 2])
      const band = random()
      if (band < 0.25) {
        // High & outer celebration stage glow (never blocking the center path/tunnel)
        const side = random() < 0.5 ? -1 : 1
        positions[i * 3] = side * (6.2 + random() * 9.5)
        positions[i * 3 + 1] = 1.0 + random() * 6.5
        positions[i * 3 + 2] = -68 - random() * 14
      } else if (band < 0.48) {
        // Over the outer river & lotuses (left and right of the bridge)
        const side = random() < 0.5 ? -1 : 1
        positions[i * 3] = side * (7.2 + random() * 18)
        positions[i * 3 + 1] = 0.45 + random() * 3.8
        positions[i * 3 + 2] = -18 - random() * 16
      } else {
        // Across the outer tulip meadow on both sides of the walking tunnel
        const side = random() < 0.5 ? -1 : 1
        positions[i * 3] = side * (6.8 + random() * 18)
        positions[i * 3 + 1] = 0.35 + random() * 3.6
        positions[i * 3 + 2] = -2 - random() * 78
      }

      phases[i] = random() * Math.PI * 2
      speeds[i] = 0.45 + random() * 0.85
      radii[i] = 0.45 + random() * 1.15
      sizes[i] = mobile ? (1.8 + random() * 1.6) : (2.2 + random() * 2.1)
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })

    return { geometry: geo, material: mat }
  }, [count, mobile])

  useEffect(() => {
    materialRef.current = material
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  useFrame(({ clock }) => {
    if (materialRef.current) materialRef.current.uniforms.uTime.value = clock.elapsedTime
  })

  return <points geometry={geometry} material={material} frustumCulled={false} name="garden-fireflies" />
}
