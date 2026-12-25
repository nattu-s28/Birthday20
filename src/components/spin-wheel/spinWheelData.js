import { BIRTHDAY_NICKNAMES } from '../birthday-world/worldConfig'

export const KEY_GUARANTEE_INTERVAL = 20

export const ROMANTIC_DARES = [
  'Give Him Forehead Kiss',
  'Get Forehead Kiss by Him',
  'Give Him Neck Kiss',
  'Get Neck Kiss by Him',
  'Give Him Hand Kiss',
  'Get Hand Kiss by Him',
  'Give Him Ear Kiss',
  'Get Ear Kiss by Him',
  'Give a Hug',
  'Get a Bite From Him',
  'Give a Bite to Him',
  'Tell to Lift you',
  'Give a Cheek Kiss',
  'Get a Cheek Kiss by Him',
  'Give Him a Lip Lock',
  'Get the Lip Lock by Him',
]

export const SPIN_WHEEL_REWARDS = [
  {
    id: 'give-forehead-kiss',
    name: 'Give Him Forehead Kiss',
    shortLabel: 'Give Forehead',
    icon: '😘',
    color: '#f8bdd0',
    textColor: '#5c1f35',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-forehead-kiss',
    name: 'Get Forehead Kiss by Him',
    shortLabel: 'Get Forehead',
    icon: '🥰',
    color: '#fff6ec',
    textColor: '#5c3322',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-neck-kiss',
    name: 'Give Him Neck Kiss',
    shortLabel: 'Give Neck',
    icon: '💋',
    color: '#f49bb7',
    textColor: '#501528',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-neck-kiss',
    name: 'Get Neck Kiss by Him',
    shortLabel: 'Get Neck',
    icon: '💓',
    color: '#fde7ef',
    textColor: '#5c2336',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-hand-kiss',
    name: 'Give Him Hand Kiss',
    shortLabel: 'Give Hand',
    icon: '🤝',
    color: '#f7c5d5',
    textColor: '#581c30',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-hand-kiss',
    name: 'Get Hand Kiss by Him',
    shortLabel: 'Get Hand',
    icon: '💖',
    color: '#fffaf3',
    textColor: '#5c3a1e',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-ear-kiss',
    name: 'Give Him Ear Kiss',
    shortLabel: 'Give Ear',
    icon: '😚',
    color: '#f5a9c2',
    textColor: '#501628',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-ear-kiss',
    name: 'Get Ear Kiss by Him',
    shortLabel: 'Get Ear',
    icon: '💕',
    color: '#fdeef3',
    textColor: '#5c2336',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-hug',
    name: 'Give a Hug',
    shortLabel: 'Give a Hug',
    icon: '🫂',
    color: '#f8bdd0',
    textColor: '#5c1f35',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-bite',
    name: 'Get a Bite From Him',
    shortLabel: 'Get a Bite',
    icon: '😏',
    color: '#fff4e8',
    textColor: '#5c3322',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-bite',
    name: 'Give a Bite to Him',
    shortLabel: 'Give a Bite',
    icon: '🤭',
    color: '#f49bb7',
    textColor: '#501528',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'tell-lift',
    name: 'Tell to Lift you',
    shortLabel: 'Lift You Up',
    icon: '🥹',
    color: '#fde7ef',
    textColor: '#5c2336',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-cheek-kiss',
    name: 'Give a Cheek Kiss',
    shortLabel: 'Give Cheek',
    icon: '😗',
    color: '#f7c2d4',
    textColor: '#581c30',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-cheek-kiss',
    name: 'Get a Cheek Kiss by Him',
    shortLabel: 'Get Cheek',
    icon: '😊',
    color: '#fff5ea',
    textColor: '#5c3322',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'give-lip-lock',
    name: 'Give Him a Lip Lock',
    shortLabel: 'Give Lip Lock',
    icon: '❤️‍🔥',
    color: '#f6a8c1',
    textColor: '#4e1326',
    isExtraSpin: false,
    isKey: false,
  },
  {
    id: 'get-lip-lock',
    name: 'Get the Lip Lock by Him',
    shortLabel: 'Get Lip Lock',
    icon: '❤️',
    color: '#fff5f8',
    textColor: '#5c1f35',
    isExtraSpin: false,
    isKey: false,
  },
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
 * Generates a fresh dynamic reward payload pulled from BIRTHDAY_NICKNAMES.
 * Shows emoji + message only (no memory photo previews).
 */
export function buildDynamicReward(reward) {
  const nickname = randomPick(BIRTHDAY_NICKNAMES)

  if (reward.id === 'key-to-door') {
    return {
      ...reward,
      highlightText: 'Celebration Door Unlocked!',
      message: `Yayyyyy, ${nickname}! You landed on the Door Key! Now our Celebration World opens for you! 🔑💗`,
    }
  }

  return {
    ...reward,
    highlightText: nickname,
    message: `Right now, my ${nickname} — ${reward.name}! 💗`,
  }
}

export const MIN_SPINS_BEFORE_KEY = 10
const isLipLockSlice = (r) => r.id === 'give-lip-lock' || r.id === 'get-lip-lock'

/**
 * Picks the next slice index:
 * - Spins 1..10: ONLY regular dares (NO Door Key and NO Lip Locks)
 * - Spins 11..19: random across all 17 slices (Door Key & both Lip Locks share equal 1/17 chance)
 * - Spin 20 (and every 20th spin): GUARANTEED to land on Door Key
 */
export function pickNextRewardIndex(nextSpinNumber) {
  if (nextSpinNumber > 0 && nextSpinNumber % KEY_GUARANTEE_INTERVAL === 0) {
    return KEY_SLICE_INDEX
  }
  if (nextSpinNumber <= MIN_SPINS_BEFORE_KEY) {
    const regularIndices = SPIN_WHEEL_REWARDS
      .map((r, i) => (r.isKey || isLipLockSlice(r) ? -1 : i))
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
