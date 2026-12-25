import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const vertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  precision highp float;

  varying vec2 vUv;
  uniform float uProgress;
  uniform float uFade;
  uniform float uTime;
  uniform float uAspect;
  uniform float uScale;
  uniform float uOpacity;
  uniform float uFinalOpacity;
  uniform float uStartDelay;
  uniform float uTimeScale;
  uniform float uTint;
  uniform float uOctaves;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uOctaves) break;
      value += noise(p) * amplitude;
      p = p * 2.02 + 13.7;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
    float time = uTime * uTimeScale;

    if (uProgress >= 0.999) {
      float shape = noise(p * 2.0 + vec2(3.7, 1.4));
      float tint = noise(p * 1.3 + vec2(8.2, 4.6));
      vec3 color = mix(vec3(0.97, 0.96, 1.0), vec3(1.0, 0.88, 0.93), smoothstep(0.38, 0.72, tint) * 0.64);
      color = mix(color, vec3(0.90, 0.88, 0.99), smoothstep(0.22, 0.6, shape) * 0.28);
      color *= 0.94 + shape * 0.08;
      gl_FragColor = vec4(color, uFinalOpacity * (1.0 - uFade));
      return;
    }

    float layerProgress = clamp((uProgress - uStartDelay) / (1.0 - uStartDelay), 0.0, 1.0);
    float broad = fbm(p * 2.0 + vec2(time * 0.025, -time * 0.018));
    float billows = fbm(p * 4.1 + vec2(-time * 0.032, time * 0.024) + vec2(broad * 0.8));
    float edgeLift = smoothstep(0.12, 0.95, length(p)) * 0.16;
    float cloudField = broad * 0.56 + billows * 0.44 + edgeLift;

    float threshold = mix(1.04, -0.22, layerProgress);
    float coverage = smoothstep(threshold - 0.16, threshold + 0.16, cloudField);
    float alpha = coverage * smoothstep(0.02, 0.24, layerProgress) * uOpacity;
    alpha = mix(alpha, uFinalOpacity, smoothstep(0.82, 1.0, layerProgress));
    alpha *= 1.0 - uFade;

    vec3 pearl = vec3(0.97, 0.96, 1.0);
    vec3 blush = vec3(1.0, 0.88, 0.93);
    vec3 lavender = vec3(0.90, 0.88, 0.99);
    float tint = mix(broad, billows, 0.52);
    vec3 color = mix(pearl, blush, smoothstep(0.42, 0.78, tint) * (0.42 + uTint * 0.32));
    color = mix(color, lavender, smoothstep(0.18, 0.52, tint) * (0.18 + (1.0 - uTint) * 0.36));
    color *= 0.97 + broad * 0.06;

    gl_FragColor = vec4(color, alpha);
  }
`

const forward = new THREE.Vector3()
const cloudLayers = [
  { distance: 0.43, size: 1.28, scale: 0.82, opacity: 0.52, finalOpacity: 0.48, startDelay: 0.0, timeScale: 0.72, tint: 0.85 },
  { distance: 0.47, size: 1.13, scale: 1.0, opacity: 0.62, finalOpacity: 0.58, startDelay: 0.08, timeScale: 1.0, tint: 0.48 },
  { distance: 0.51, size: 1.04, scale: 1.28, opacity: 0.88, finalOpacity: 1.0, startDelay: 0.16, timeScale: 0.82, tint: 0.18 },
]

export default function CloudTransition({ active, progressRef, fadeRef, mobile }) {
  const meshes = useRef([])
  const elapsed = useRef(0)
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), [])
  const materials = useMemo(() => cloudLayers.map((layer) => new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uFade: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uScale: { value: layer.scale },
      uOpacity: { value: layer.opacity },
      uFinalOpacity: { value: layer.finalOpacity },
      uStartDelay: { value: layer.startDelay },
      uTimeScale: { value: layer.timeScale },
      uTint: { value: layer.tint },
      uOctaves: { value: mobile ? 2 : 3 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })), [mobile])

  useEffect(() => () => {
    geometry.dispose()
    materials.forEach((material) => material.dispose())
  }, [geometry, materials])

  useFrame((state, delta) => {
    const progress = progressRef.current.value
    if (active && progress < 1) elapsed.current += Math.min(delta, 0.05)
    const camera = state.camera
    if (!(camera instanceof THREE.PerspectiveCamera)) return

    const aspect = state.size.width / state.size.height
    const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.getWorldDirection(forward)

    cloudLayers.forEach((layer, index) => {
      const mesh = meshes.current[index]
      const material = materials[index]
      if (!mesh) return
      material.uniforms.uProgress.value = progress
      material.uniforms.uFade.value = fadeRef.current.value
      material.uniforms.uTime.value = elapsed.current
      material.uniforms.uAspect.value = aspect
      const height = viewHeight * layer.distance
      mesh.position.copy(camera.position).addScaledVector(forward, layer.distance)
      mesh.quaternion.copy(camera.quaternion)
      mesh.scale.set(height * aspect * layer.size / 2, height * layer.size / 2, 1)
      mesh.visible = progress > 0.001 && fadeRef.current.value < 1 && !(progress >= 1 && index < cloudLayers.length - 1)
    })
  })

  return (
    <>
      {materials.map((material, index) => (
        <mesh
          key={index}
          ref={(mesh) => { meshes.current[index] = mesh }}
          geometry={geometry}
          material={material}
          frustumCulled={false}
          renderOrder={1000 + index}
        />
      ))}
    </>
  )
}
