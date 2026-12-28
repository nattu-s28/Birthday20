import { BIRTHDAY_NICKNAMES } from '../birthday-world/worldConfig'

export const KEY_GUARANTEE_INTERVAL = 20

export const TRY_AGAIN_MESSAGES = [
  'Try Again, Thangameee! 🤭',
  'Oops! Not Here — Try Again! 💗',
  'So Close! Try Again! ✨',
  'Almost There! Try Again, Chellam! 🌸',
  'Not This One — Try Again! 💫',
  'Keep Trying, My Princess! 🌷',
  'Empty Box! Try Again! 🥹',
  'One More Try, Ammuuuuu! 🩷',
  'Nope! Try Again, Thangakutty! 🎀',
  'Better Luck Next Box — Try Again! 💫',
]

const TRY_AGAIN_SLICE_ICONS = ['🔄', '🤭', '✨', '💗', '🌸', '🥹', '💫', '🌷', '🎀', '🩷', '🍀', '🌟', '🎈', '🧁', '🦋', '💖']

export const SPIN_WHEEL_REWARDS = [
  ...TRY_AGAIN_SLICE_ICONS.map((icon, idx) => ({
    id: `try-again-${idx + 1}`,
    name: 'Try Again',
    shortLabel: 'Try Again',
    icon,
    color: idx % 4 === 0 ? '#f8bdd0' : idx % 4 === 1 ? '#fff6ec' : idx % 4 === 2 ? '#f49bb7' : '#fde7ef',
    textColor: idx % 2 === 0 ? '#5c1f35' : '#5c3322',
    isExtraSpin: false,
    isKey: false,
  })),
  {
    id: 'key-to-door',
    name: 'Door Key',
    shortLabel: 'Door Key',
    icon: '🔑',
    color: '#f0c24b',
    textColor: '#452405',
    isExtraSpin: false,
    isKey: true,
  },
]

export const SLICE_COUNT = SPIN_WHEEL_REWARDS.length
export const SLICE_ANGLE = (Math.PI * 2) / SLICE_COUNT
export const KEY_SLICE_INDEX = SPIN_WHEEL_REWARDS.findIndex((r) => r.isKey)

const randomPick = (arr) => arr[Math.floor(Math.random() * arr.length)]

/**
 * Generates a fresh dynamic popup payload pulled from BIRTHDAY_NICKNAMES.
 * Shows only Try Again prompts or the Door Key.
 */
export function buildDynamicReward(reward) {
  const nickname = randomPick(BIRTHDAY_NICKNAMES)

  if (reward.isKey) {
    return {
      ...reward,
      highlightText: 'Celebration Door Unlocked!',
      message: `Yayyyyy, ${nickname}! You landed on the Door Key! Now our Celebration World opens for you! 🔑💗`,
    }
  }

  return {
    ...reward,
    highlightText: nickname,
    message: `Oops, ${nickname}! No key this time — spin again to find the Door Key! 💗`,
  }
}

export const MIN_SPINS_BEFORE_KEY = 10

/**
 * Picks the next slice index:
 * - Spins 1..10: ONLY Try Again slices (NO Door Key yet)
 * - Spins 11..19: random across all 17 slices (Door Key has 1/17 chance)
 * - Spin 20 (and every 20th spin): GUARANTEED to land on Door Key
 */
export function pickNextRewardIndex(nextSpinNumber) {
  if (nextSpinNumber > 0 && nextSpinNumber % KEY_GUARANTEE_INTERVAL === 0) {
    return KEY_SLICE_INDEX
  }
  if (nextSpinNumber <= MIN_SPINS_BEFORE_KEY) {
    const regularIndices = SPIN_WHEEL_REWARDS
      .map((r, i) => (r.isKey ? -1 : i))
      .filter((i) => i >= 0)
    return regularIndices[Math.floor(Math.random() * regularIndices.length)]
  }
  return Math.floor(Math.random() * SLICE_COUNT)
}

/**
 * Given the wheel's current rotation.z and target slice index, computes the exact
 * target rotation.z so the fixed 12-o'clock top pointer lands dead-center on sliceIndex.
 */
export function computeTargetRotationZ(currentRotZ, sliceIndex, extraFullTurns = 6) {
  const tau = Math.PI * 2
  const desiredMod = ((sliceIndex + 0.5) * SLICE_ANGLE) % tau
  const currentMod = ((currentRotZ % tau) + tau) % tau
  let delta = desiredMod - currentMod
  if (delta <= 0.05) delta += tau
  return currentRotZ + extraFullTurns * tau + delta
}

/**
 * Exact slice index currently directly under the fixed 12-o'clock pointer.
 */
export function getSliceIndexAtPointer(rotationZ) {
  const tau = Math.PI * 2
  const normalized = ((rotationZ % tau) + tau) % tau
  return Math.floor(normalized / SLICE_ANGLE) % SLICE_COUNT
}
