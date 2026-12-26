/**
 * Centralized Graphics Profiles & Adaptive Performance Configuration
 *
 * Two clear tiers:
 *  - DESKTOP_ULTRA: preserves full visual fidelity (max DPR 2.0, shadows 2048, clearcoat, Bloom)
 *  - MOBILE_OPTIMIZED: keeps photographs, text & important models razor-sharp
 *    (starting DPR 1.5, adaptive 1.0..1.75) while cutting GPU overdraw & light cost.
 */

export const GRAPHICS_PROFILES = {
  desktop: {
    id: 'desktop-ultra',
    startDpr: 1.5,
    minDpr: 1.0,
    maxDpr: 2.0,
    antialias: true,
    powerPreference: 'high-performance',
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    anisotropy: 8,
    photoAnisotropy: 8,
    textAnisotropy: 8,
    useClearcoat: true,
    corridorLights: [-5, -13, -21, -29, -37, -45, -52],
    corridorLightIntensity: 28,
    corridorSparkles: 160,
    entranceSparkles: 60,
    stars: 2800,
    miniCardTileW: 256,
    miniCardTileH: 320,
    dprStep: 0.25,
  },
  mobile: {
    id: 'mobile-optimized',
    // Start crisp HD Retina (1.5 DPR = 44% fewer pixels than 2.0, adaptive 1.25..2.0) with MSAA on
    startDpr: 1.5,
    minDpr: 1.25,
    maxDpr: 2.0,
    antialias: true,
    powerPreference: 'high-performance',
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    anisotropy: 4,
    photoAnisotropy: 8,
    textAnisotropy: 8,
    useClearcoat: false,
    corridorLights: [-12, -30, -48],
    corridorLightIntensity: 48,
    corridorSparkles: 36,
    entranceSparkles: 18,
    stars: 650,
    miniCardTileW: 256,
    miniCardTileH: 320,
    dprStep: 0.25,
  },
}

export function getGraphicsProfile(mobile) {
  return mobile ? GRAPHICS_PROFILES.mobile : GRAPHICS_PROFILES.desktop
}

export function clampInitialDpr(profile) {
  if (typeof window === 'undefined') return profile.startDpr
  const native = window.devicePixelRatio || 1
  return Math.max(profile.minDpr, Math.min(profile.maxDpr, Math.min(native, profile.startDpr)))
}

export function getSafeAnisotropy(gl, desired) {
  const max = gl?.capabilities?.getMaxAnisotropy?.() ?? 1
  return Math.max(1, Math.min(desired, max))
}
