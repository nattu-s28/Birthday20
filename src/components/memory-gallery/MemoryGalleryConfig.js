export const CAMERA_START_Z = 14
export const FRAME_SIZE = 1.72
export const PHOTO_SIZE = 1.24
export const FRAME_CENTER_Y = 2.35
export const FRAME_ART_OFFSET = 0.07
export const PHOTO_SURFACE_OFFSET = 0.06
export const FRAME_ART_URL = '/images/references/tulip-gold-memory-frame.png'

const WALL_X = 2.5

function createSideFrames(side, count, firstZ, spacing) {
  const x = side === 'left' ? -WALL_X : WALL_X
  const rotationY = side === 'left' ? Math.PI / 2 : -Math.PI / 2
  const prefix = side === 'left' ? 'memory-left' : 'memory-right'

  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${String(index + 1).padStart(2, '0')}`,
    side,
    x,
    y: FRAME_CENTER_Y,
    z: firstZ - index * spacing,
    rotationY,
  }))
}

export const FRAME_LAYOUT = [
  ...createSideFrames('left', 15, -3.5, 3),
  ...createSideFrames('right', 16, -4, 2.8),
]
  .sort((a, b) => b.z - a.z || a.side.localeCompare(b.side))
  .map((frame, index) => ({ ...frame, order: index + 1 }))

export const CAMERA_CONTROL = {
  maxProgressSpeed: 0.035,
  acceleration: 0.1,
  lookSensitivity: 0.0032,
  minPitch: -1.32,
  maxPitch: 1.32,
}

export function getResponsiveCameraProfile(width, height) {
  const aspect = width / height
  const portrait = aspect < 1
  const narrowPortrait = portrait && width <= 430

  return {
    endZ: portrait ? -48.5 : -50.5,
    initialCameraY: narrowPortrait ? 1.95 : portrait ? 1.85 : 1.75,
    initialLookY: narrowPortrait ? 3 : portrait ? 2.5 : 1.7,
    fovStart: narrowPortrait ? 76 : portrait ? 70 : aspect < 1.35 ? 62 : 55,
    fovEnd: portrait ? 56 : 42,
  }
}

