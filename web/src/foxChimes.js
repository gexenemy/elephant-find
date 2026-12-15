// The fox answers a little higher at each hiding place. Offsets in seconds,
// pitches in semitones from G5, then peak level and decay time.
const calls = [
  [[0, -5, .054, .095], [.124, 0, .051, .132], [.184, 7, .011, .12]],
  [[0, -3, .051, .09], [.076, 0, .028, .075], [.162, 2, .049, .14], [.225, 9, .009, .11]],
  [[0, 0, .049, .085], [.084, 4, .041, .095], [.203, 7, .043, .14], [.262, 12, .009, .125]],
  [[0, -5, .045, .12], [.097, 0, .035, .105], [.188, 2, .029, .10], [.271, 4, .026, .085],
    // The key appears exactly 400 ms after the fourth touch.
    [.4, -12, .04, .31], [.4, 7, .037, .29], [.426, 0, .025, .32],
    [.502, 12, .015, .27], [.605, 16, .008, .22], [.725, 19, .004, .14]],
]

const RATE = 12000

// Each partial is a damped sine. A brief wooden attack gives way to the
// gently beating, almost unison pair at the centre of the chime.
function partial(out, offset, hz, level, decay) {
  if (hz >= RATE / 2) return
  const w = 2 * Math.PI * hz / RATE
  const r = Math.exp(-1 / (RATE * decay))
  const a = 2 * r * Math.cos(w), b = r * r
  const n = Math.min(out.length - offset, Math.ceil(5 * RATE * decay))
  let prev = -level * Math.sin(w) / r, value = 0, attack = 1
  for (let i = 0; i < n; i++) {
    out[offset + i] += value * (1 - attack)
    attack *= .984
    const next = a * value - b * prev
    prev = value
    value = next
  }
}

function render(ctx, index) {
  const buffer = ctx.createBuffer(1, (index === 3 ? 2.15 : 1) * RATE, RATE)
  const pcm = buffer.getChannelData(0)
  for (const [at, pitch, gain, decay] of calls[index]) {
    const level = index < 3 ? gain * 1.18 : gain
    const start = Math.round(at * RATE)
    const hz = 784 * 2 ** (pitch / 12)
    partial(pcm, start, hz / 2, level * .54, decay * .63)
    partial(pcm, start, hz, level * .73, decay)
    partial(pcm, start, hz + 4, level * .27, decay * .81)
    partial(pcm, start, hz * 2.01, level * .15, decay * .48)
    partial(pcm, start, hz * 3.08, level * .14, .029)
    partial(pcm, start, hz * 4.08, level * .118, decay * .66)
  }
  // A quiet reflection 68 ms later, then a short taper at the very end.
  for (let i = 823; i < pcm.length; i++) pcm[i] += pcm[i - 823] * .16
  for (let i = 1; i <= 700; i++) pcm[pcm.length - i] *= (i - 1) / 700
  return buffer
}

export function createFoxChimes(getContext) {
  const samples = []
  let voice
  function meet(index) {
    if (!calls[index] || voice?.index === index) return
    const ctx = getContext()
    if (!ctx) return
    stop()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = samples[index] ??= render(ctx, index)
    source.connect(gain).connect(ctx.destination)
    voice = { source, gain, index }
    source.onended = () => {
      if (voice?.source === source) voice = null
      source.disconnect()
      gain.disconnect()
    }
    source.start()
  }
  function stop() {
    if (!voice) return
    const { source, gain } = voice
    voice = null
    const now = source.context.currentTime
    gain.gain.setTargetAtTime(0, now, .008)
    source.stop(now + .04)
  }
  return { meet, stop }
}
