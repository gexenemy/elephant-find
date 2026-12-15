const RATE = 16000

// A damped resonator. Keep the attack soft on the glass notes, short on the latch.
function ring(pcm, at, hz, level, decay, attack = .003) {
  if (hz >= RATE / 2) return
  const w = 2 * Math.PI * hz / RATE
  const r = Math.exp(-1 / (RATE * decay))
  const a = 2 * r * Math.cos(w), b = r * r
  const offset = Math.round(at * RATE)
  const length = Math.min(pcm.length - offset, Math.ceil(5 * RATE * decay))
  const ramp = RATE * attack
  let prev = -level * Math.sin(w) / r, value = 0
  for (let i = 0; i < length; i++) {
    pcm[offset + i] += i < ramp ? value * i / ramp : value
    const next = a * value - b * prev
    prev = value
    value = next
  }
}

function bell(pcm, at, hz, level, decay) {
  ring(pcm, at, hz / 2, level * .56, decay * .74)
  ring(pcm, at, hz, level * .75, decay)
  ring(pcm, at, hz + 3, level * .25, decay * .92)
  ring(pcm, at, hz * 2.013, level * .23, decay * .38)
  ring(pcm, at, hz * 4.12, level * .12, .047)
}

// Short bright scratches for the brass catch, a much lower rustle for wood.
function rub(pcm, at, length, level, cutoff) {
  const offset = Math.round(at * RATE)
  const count = Math.round(length * RATE)
  let seed = offset, body = 0, bass = 0
  for (let i = 0; i < count; i++) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    body += cutoff * (seed / 2147483648 - body)
    bass += .08 * (body - bass)
    const shape = Math.min(1, i / (count * .19)) * (1 - i / count)
    pcm[offset + i] += (body - bass) * shape * level
  }
}

function* unlock(pcm) {
  // Echo the fox's chime as the key moves to the lock.
  bell(pcm, 0, 988, .038, .145)
  yield
  bell(pcm, .104, 1175, .033, .16)
  bell(pcm, .229, 1568, .018, .2)
  yield

  // Two brass pins and the bolt sliding home.
  rub(pcm, .61, .19, .019, .79)
  for (const [at, hz, level] of [[.725, 1893, .023], [.8, 1632, .041], [.832, 2255, .015]]) {
    rub(pcm, at, .024, level * 1.55, .91)
    ring(pcm, at, hz, level * .5, .006, .0005)
    ring(pcm, at, hz * 2.46, level * .33, .009, .0005)
    ring(pcm, at, 286, level * .8, .013, .001)
  }
  yield

  // The door rubs against the frame, eases open, then settles.
  rub(pcm, .922, .58, .058, .17)
  rub(pcm, 1.21, .29, .034, .15)
  for (const at of [.96, .987, 1.01, 1.023, 1.04, 1.17, 1.21, 1.37, 1.436]) {
    ring(pcm, at, 214, .012, .008, .001)
    ring(pcm, at, 561, .006, .004, .0004)
  }
  rub(pcm, 1.509, .06, .074, .26)
  ring(pcm, 1.513, 172, .039, .028)
  ring(pcm, 1.516, 486, .021, .014)
  yield

  // Flecks of light catch the figurine as the door stops.
  bell(pcm, 1.65, 587, .036, .31)
  bell(pcm, 1.72, 784, .031, .3)
  bell(pcm, 1.81, 1175, .022, .25)
  bell(pcm, 1.93, 1976, .013, .24)
}

function* finale(pcm) {
  // Resolve the key's G major into a rolled C chord, with a warm low octave.
  bell(pcm, 0, 784, .037, .21)
  bell(pcm, .088, 988, .031, .17)
  bell(pcm, .179, 1175, .027, .15)
  yield
  bell(pcm, .285, 262, .044, .44)
  bell(pcm, .305, 523, .024, .41)
  yield
  bell(pcm, .337, 659, .026, .38)
  bell(pcm, .365, 1047, .03, .44)
  bell(pcm, .511, 1568, .013, .28)
  bell(pcm, .648, 2093, .009, .32)
}

function* render(ctx, cue) {
  const buffer = ctx.createBuffer(1, RATE * (cue === unlock ? 3.2 : 2.4), RATE)
  const pcm = buffer.getChannelData(0)
  yield* cue(pcm)
  yield
  for (let i = 1090; i < pcm.length; i++) pcm[i] += pcm[i - 1090] * .18
  for (let i = 1; i <= 1280; i++) pcm[pcm.length - i] *= (i - 1) / 1280
  return buffer
}

// One cached mono buffer per cue. The card can interrupt the last shimmer.
export function createGoldChimes(getContext) {
  const sounds = new Map()
  const pending = new Map()
  let current, idle
  function advance(ctx, cue) {
    if (!pending.has(cue)) pending.set(cue, render(ctx, cue))
    const part = pending.get(cue).next()
    if (!part.done) return
    sounds.set(cue, part.value)
    pending.delete(cue)
  }
  // Only after the key is usable. Spread synthesis across idle frames,
  // letting an early click finish the requested cue immediately.
  function prepare() {
    if (idle != null || !globalThis.requestIdleCallback || sounds.size === 2) return
    idle = requestIdleCallback(() => {
      idle = null
      const ctx = getContext()
      if (!ctx || sounds.size === 2) return
      advance(ctx, sounds.has(unlock) ? finale : unlock)
      prepare()
    })
  }
  function play(cue) {
    if (current?.cue === cue) return
    const ctx = getContext()
    if (!ctx) return
    fade()
    while (!sounds.has(cue)) advance(ctx, cue)
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = sounds.get(cue)
    source.connect(gain).connect(ctx.destination)
    current = { source, gain, cue }
    source.onended = () => {
      if (current?.source === source) current = null
      source.disconnect()
      gain.disconnect()
    }
    source.start()
  }
  function fade() {
    if (!current) return
    const { source, gain } = current
    current = null
    const now = source.context.currentTime
    gain.gain.setTargetAtTime(0, now, .008)
    source.stop(now + .04)
  }
  function stop() {
    if (idle != null) cancelIdleCallback(idle)
    idle = null
    fade()
  }
  return { prepare, open: () => play(unlock), card: () => play(finale), stop }
}
