export const WORLD_PATH_LENGTH = 68
export const BRIDGE_START_DISTANCE = 12
export const BRIDGE_LENGTH = 27
export const CAKE_DISTANCE = 75
export const BACKDROP_DISTANCE = 82
export const CELEBRATION_TRIGGER = 0.84

// Set to a vertical (9:16) video path later (e.g. '/videos/birthday.mp4') to play video on the billboard.
export const BILLBOARD_VIDEO_URL = ''

export const BILLBOARD_PLACEMENT = {
  position: [-12.6, 0, -72.2],
  rotationY: (72 * Math.PI) / 180, // faces straight toward the celebration stop camera (x=0, z=-68)
  screenWidth: 8.64, // exact 16:9 widescreen ratio (8.64 / 4.86 = 1.7778)
  screenHeight: 4.86,
  poleHeight: 3.2,
}

export const WORLD_EXCLUSIONS = {
  pathHalfWidth: 1.92,
  bridgeMinZ: -39.3,
  bridgeMaxZ: -11.7,
  bridgeHalfWidth: 4.05,
  riverCenterZ: -25.5,
  riverHalfWidth: 5.55,
  celebrationHalfWidth: 11.1,
  celebrationMinZ: -87.1,
  celebrationMaxZ: -66.9,
  billboardPad: {
    x: BILLBOARD_PLACEMENT.position[0],
    z: BILLBOARD_PLACEMENT.position[2],
    halfSize: 1.25,
  },
}

// Keep meadow tulips/grass strictly inside the visible park corridor (excluding hills & behind backdrop)
export function isOutsideVision(x, z, mobile = false) {
  const maxX = mobile ? 24 : 28
  if (Math.abs(x) > maxX || z > 2 || z < -87) return true
  // Skip area hidden behind the solid gold celebration stage backdrop
  if (z < -81.5 && Math.abs(x) < 11.5) return true
  // Skip inside the two solid decorative hillside domes
  const leftHill = ((x + 38) / 26.5) ** 2 + ((z + 45) / 13) ** 2
  const rightHill = ((x - 39) / 30.5) ** 2 + ((z + 57) / 15) ** 2
  return leftHill < 1 || rightHill < 1
}

export function isInsideWalkingPath(x, z) {
  return Math.abs(x) < WORLD_EXCLUSIONS.pathHalfWidth
}

export function isOnBridge(x, z) {
  return z > WORLD_EXCLUSIONS.bridgeMinZ && z < WORLD_EXCLUSIONS.bridgeMaxZ && Math.abs(x) < WORLD_EXCLUSIONS.bridgeHalfWidth
}

export function isOverRiver(z) {
  return Math.abs(z - WORLD_EXCLUSIONS.riverCenterZ) < WORLD_EXCLUSIONS.riverHalfWidth
}

export function isInCelebrationArea(x, z) {
  return z > WORLD_EXCLUSIONS.celebrationMinZ && z < WORLD_EXCLUSIONS.celebrationMaxZ && Math.abs(x) < WORLD_EXCLUSIONS.celebrationHalfWidth
}

export function isOnBillboardPad(x, z, padding = 0) {
  const { x: bx, z: bz, halfSize } = WORLD_EXCLUSIONS.billboardPad
  return Math.abs(x - bx) < halfSize + padding && Math.abs(z - bz) < halfSize + padding
}

export function isExcludedFromMeadow(x, z, extraBillboardPad = 0) {
  return (
    isInsideWalkingPath(x, z)
    || isOnBridge(x, z)
    || isOverRiver(z)
    || isInCelebrationArea(x, z)
    || isOnBillboardPad(x, z, extraBillboardPad)
  )
}

export const BIRTHDAY_NICKNAMES = [
  'Thangooo',
  'My Safe Place',
  'En Vennilave',
  'Ammmuuuuu',
  'My Princess',
  'En Idhayamee',
  'Siva Mah',
  'Thoongu Munchi',
  'En Kanmani',
  'My Moon',
  'Chellooo',
  'En Azhagiiiii',
  'My Heartbeat',
  'Thangakuttyyy',
  'En Devathaiyee',
  'Vairooo',
  'My Forever',
  'Siva',
  'En Chellam',
  'My Angel',
  'En Uyire',
  'Thangam',
  'My Everything',
  'En Nilave',
]

