// Shared mutable scroll value read inside the render loop (no React re-renders).
export const scrollState = {
  progress: 0,
  cameraPathProgress: 0,
  movementDirection: 0,
  movementVelocity: 0,
  lookYaw: 0,
  lookPitch: 0,
  isMemoryOpen: false,
  isGameActive: false,
  isEnding: false,
  worldMode: false,
  welcomeTriggered: false,
  suppressFrameClickUntil: 0,
}
