// Fully synthesised audio (no files): a soft chord pad with bell arpeggios, a low room tone, and a chime.
// Nothing starts until the visitor presses the music button.
let ctx, master, bus, timer, amb, popNoiseBuffer
let on = false
let bar = 0
let lastTickMs = 0
const CHORDS = [
  [261.63, 329.63, 392.0],
  [220.0, 261.63, 329.63],
  [174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66],
]

function cleanupNodes(...nodes) {
  for (const n of nodes) {
    try { n.disconnect() } catch { /* already disconnected */ }
  }
}

function note(freq, t, dur, type, vol, dest, attack) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(dest)
  o.onended = () => cleanupNodes(o, g)
  o.start(t)
  o.stop(t + dur + 0.1)
}

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  bus = ctx.createBiquadFilter()
  bus.type = 'lowpass'
  bus.frequency.value = 2400
  const delay = ctx.createDelay(1)
  delay.delayTime.value = 0.38
  const fb = ctx.createGain()
  fb.gain.value = 0.38
  bus.connect(master)
  bus.connect(delay)
  delay.connect(fb).connect(delay)
  delay.connect(master)
  // room tone: filtered noise
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  amb = ctx.createBufferSource()
  amb.buffer = buf
  amb.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420
  const ag = ctx.createGain()
  ag.gain.value = 0.35
  amb.connect(lp).connect(ag).connect(master)
  amb.start()
}

function schedule() {
  const t = ctx.currentTime + 0.05
  const c = CHORDS[bar % CHORDS.length]
  c.forEach((f) => {
    note(f / 2, t, 5, 'sine', 0.07, bus, 1.5)
    note(f, t, 5, 'triangle', 0.025, bus, 1.5)
  })
  const arp = [c[0], c[1], c[2], c[1] * 2, c[2] * 2, c[1] * 2, c[0] * 2]
  arp.forEach((f, i) => note(f * 2, t + 0.2 + i * 0.5, 2.2, 'sine', 0.03, bus, 0.02))
  bar++
}

export async function setMusic(enable) {
  if (enable) {
    if (!ctx) build()
    await ctx.resume()
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2)
    schedule()
    timer = setInterval(schedule, 4000)
  } else if (ctx) {
    clearInterval(timer)
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8)
  }
  on = enable
}

export async function unlockAudio() {
  if (!ctx) build()
  if (ctx.state !== 'running') await ctx.resume()
}

export function playPartyHorn() {
  if (!on || !ctx || ctx.state !== 'running') return
  const start = ctx.currentTime + 0.04
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((frequency, index) => {
    const time = start + index * 0.2
    note(frequency, time, 0.42, 'sawtooth', 0.04, bus, 0.025)
    note(frequency * 0.5, time, 0.42, 'triangle', 0.025, bus, 0.035)
  })
  note(783.99, start + 0.88, 0.72, 'sawtooth', 0.035, bus, 0.04)
  note(1046.5, start + 0.88, 0.72, 'triangle', 0.025, bus, 0.04)
}

export function chime() {
  if (!on || !ctx) return
  const t = ctx.currentTime + 0.05
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, t + i * 0.14, 2.8, 'sine', 0.08, bus, 0.01))
}

export function playBalloonPop() {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  // Snappy downward pitch pop
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(340, t)
  osc.frequency.exponentialRampToValueAtTime(75, t + 0.09)
  gain.gain.setValueAtTime(0.22, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1)
  osc.connect(gain).connect(ctx.destination)
  osc.onended = () => cleanupNodes(osc, gain)
  osc.start(t)
  osc.stop(t + 0.11)
  // Tiny crisp rubber crack noise burst using a single cached buffer
  if (!popNoiseBuffer) {
    const len = Math.floor(ctx.sampleRate * 0.045)
    popNoiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = popNoiseBuffer.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  }
  const src = ctx.createBufferSource()
  src.buffer = popNoiseBuffer
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 1100
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.18, t)
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045)
  src.connect(hp).connect(ng).connect(ctx.destination)
  src.onended = () => cleanupNodes(src, hp, ng)
  src.start(t)
}

function playTone(freq, delay, dur, type = 'sine', vol = 0.09, attack = 0.015) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(ctx.destination)
  osc.onended = () => cleanupNodes(osc, g)
  osc.start(t)
  osc.stop(t + dur + 0.04)
}

export function playGameIntro() {
  ;[392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => playTone(f, i * 0.09, 1.3, 'sine', 0.06, 0.04))
}

export function playButtonSoft() {
  playTone(620, 0, 0.14, 'triangle', 0.065, 0.01)
  playTone(880, 0.03, 0.12, 'sine', 0.04, 0.01)
}

export function playBoxOpen() {
  ;[329.63, 440, 554.37, 659.25, 880].forEach((f, i) => playTone(f, i * 0.08, 0.9, 'sine', 0.075, 0.03))
}

export function playKeyReveal() {
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => playTone(f, i * 0.095, 1.5, 'sine', 0.075, 0.025))
}

export function playDoorUnlock() {
  playTone(920, 0, 0.08, 'triangle', 0.08, 0.005)
  playTone(620, 0.05, 0.12, 'square', 0.03, 0.005)
  ;[392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.18 + i * 0.11, 1.4, 'sine', 0.08, 0.03))
}

export function playWheelTick() {
  const now = performance.now()
  if (now - lastTickMs < 38) return
  lastTickMs = now
  playTone(1050, 0, 0.032, 'triangle', 0.045, 0.002)
}

export function playWheelWin() {
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone(f, i * 0.075, 0.85, 'sine', 0.08, 0.015))
}

export function playWheelCelebration() {
  ;[392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => playTone(f, i * 0.095, 1.6, 'sine', 0.085, 0.02))
}

export function playMatchStrike() {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const len = Math.floor(ctx.sampleRate * 0.24)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    const p = i / len
    const env = Math.sin(p * Math.PI) * (p < 0.7 ? 1 : 1.4 - p)
    d[i] = (Math.random() * 2 - 1) * env * 0.72
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.setValueAtTime(2400, t)
  bp.frequency.exponentialRampToValueAtTime(4200, t + 0.16)
  bp.Q.value = 1.6
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.22, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
  src.connect(bp).connect(g).connect(ctx.destination)
  src.onended = () => cleanupNodes(src, bp, g)
  src.start(t)
}

export function playMatchLight() {
  if (!ctx || ctx.state !== 'running') return
  playTone(580, 0, 0.14, 'triangle', 0.06, 0.01)
  playTone(980, 0.05, 0.22, 'sine', 0.07, 0.02)
  playTone(1320, 0.1, 0.35, 'sine', 0.045, 0.03)
}

export function playCandleBlow() {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const len = Math.floor(ctx.sampleRate * 0.38)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    const env = Math.sin((i / len) * Math.PI)
    d[i] = (Math.random() * 2 - 1) * env * 0.65
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(900, t)
  lp.frequency.exponentialRampToValueAtTime(240, t + 0.36)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.24, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38)
  src.connect(lp).connect(g).connect(ctx.destination)
  src.onended = () => cleanupNodes(src, lp, g)
  src.start(t)
}

export function playCakeCut() {
  playTone(720, 0, 0.18, 'triangle', 0.05, 0.01)
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.14 + i * 0.08, 0.75, 'sine', 0.065, 0.02))
}

export function playCakeFinale() {
  ;[392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => playTone(f, i * 0.14, 1.9, 'sine', 0.07, 0.04))
}
