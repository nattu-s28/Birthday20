// Fully synthesised audio (no files): a soft chord pad with bell arpeggios, a low room tone, and a chime.
// Nothing starts until the visitor presses the music button.
let ctx, master, bus, timer, amb
let on = false
let bar = 0
const CHORDS = [
  [261.63, 329.63, 392.0],
  [220.0, 261.63, 329.63],
  [174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66],
]

function note(freq, t, dur, type, vol, dest, attack) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(dest)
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

export function chime() {
  if (!on || !ctx) return
  const t = ctx.currentTime + 0.05
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, t + i * 0.14, 2.8, 'sine', 0.08, bus, 0.01))
}
