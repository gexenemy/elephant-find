import { FIRST, STEP, DURATION, SALVOS } from './midnight.js'

const RATE = 16000

// Each partial rings down at its own rate. Close pairs give the bronze a slow beat.
function* bell(length, partials) {
  const data = new Float32Array(length * RATE)
  for (const [hz, level, seconds] of partials) {
    addPartial(data, hz, level, seconds)
    yield
  }
  envelope(data)
  yield
  return data
}

function addPartial(data, hz, level, seconds) {
  // Damped sine recurrence avoids evaluating sin and exp for every sample.
  const w = 2 * Math.PI * hz / RATE
  const r = Math.exp(-1 / (RATE * seconds))
  const a = 2 * r * Math.cos(w), b = r * r
  let prev = -level * Math.sin(w) / r, value = 0
  for (let i = 0; i < data.length; i++) {
    const next = a * value - b * prev
    prev = value
    value = next
    data[i] += value
  }
}

function envelope(data) {
  for (let i = 0; i < data.length; i++) {
    if (i < 500) data[i] += .19 * (1 - i / 500) * (Math.random() - .5)
    data[i] *= Math.min(1, i / (RATE * .0035), (data.length - i) / (RATE * .16))
  }
}

function* render(ctx) {
  const buffer = ctx.createBuffer(1, DURATION * RATE, RATE)
  const out = buffer.getChannelData(0)
  // D major, like the postcard fanfare. A quiet octave below the strike
  // gives the tower bell some body without a long bass drone.
  const tower = yield* bell(2.55, [
    [146.85, .18, .54], [293.66, .90, .64], [294.63, .34, .58],
    [439.52, .25, .48], [587.12, .57, .57], [589.02, .25, .52],
    [883.31, .35, .43], [1171, .19, .29], [1486, .14, .26],
    [1718, .14, .14], [2156, .09, .12], [2748, .08, .11], [3421, .06, .09],
  ])
  const high = yield* bell(1.75, [
    [293.93, .12, .35], [587.33, .85, .50], [588.72, .4, .44],
    [1176, .42, .38], [1765, .26, .24], [2324, .20, .17],
    [2747, .07, .19], [3270, .13, .14], [3651, .08, .08],
  ])

  function mix(sample, time, level, speed) {
    let i = Math.round(time * RATE)
    for (let p = 0; p < sample.length - 1 && i < out.length; p += speed) {
      const j = Math.floor(p)
      out[i++] += level * (sample[j] + (p - j) * (sample[j + 1] - sample[j]))
    }
  }

  const pitch = semitones => 2 ** (semitones / 12)
  // Wind up on A, D, F#, A. Each lit mark then gets one full strike.
  for (const [j, note] of [-5, 0, 4, 7].entries()) {
    mix(high, .06 + j * FIRST / 4, .021 + j * .002, pitch(note))
    yield
  }
  // The upper melody and the tower move together. Quieter offbeats
  // answer the melody without adding another clock stroke.
  const bass = [0, 0, 0, -5, -5, -5, -7, -7, -7, 0, -5, 0]
  const melody = [-5, 0, 4, 2, -1, -5, -3, 0, 5, 4, 2, 0]
  const reply = [4, 7, 7, 7, 2, 2, 5, 9, 9, 7, 7]
  for (let i = 0; i < melody.length; i++) {
    const at = FIRST + i * STEP
    const base = pitch(bass[i])
    const top = pitch(melody[i])
    mix(tower, at, i === 11 ? .063 : i % 3 ? .044 : .053, base)
    mix(tower, at + .082, .009, base * .998)
    mix(high, at + .014, .042, top)
    mix(high, at + .103, .009, top * 1.002)
    if (i < reply.length) mix(high, at + STEP / 2, .013, pitch(reply[i]))
    yield
  }
  // Open the final chord out with the fireworks.
  const last = FIRST + (melody.length - 1) * STEP
  mix(high, last + .09, .023, pitch(4))
  mix(high, last + .18, .021, pitch(7))
  mix(high, last + .30, .016, pitch(12))
  yield

  // Muffled, slightly delayed bursts behind the glass.
  for (const beat of SALVOS) {
    burst(out, Math.round((FIRST + beat * STEP + .17) * RATE))
    yield
  }
  const fade = Math.round(.05 * RATE)
  for (let i = 1; i <= fade; i++) out[out.length - i] *= (i - 1) / fade
  return buffer
}

function burst(out, start) {
  let low = 0, body = 0, level = .112
  for (let i = 0; i < .8 * RATE; i++) {
    low += .09 * (Math.random() * 2 - 1 - low)
    body += .07 * (low - body)
    out[start + i] += level * body * Math.min(1, i / 145)
    level *= .99947
  }
}

// Spread synthesis over spare time while the first postcard is open.
async function prepareScore(ctx) {
  const score = render(ctx)
  for (;;) {
    const idle = await new Promise(resolve => {
      if (globalThis.requestIdleCallback) globalThis.requestIdleCallback(resolve, { timeout: 50 })
      else setTimeout(resolve, 0)
    })
    const until = performance.now() + Math.min(3, idle?.timeRemaining() ?? 3)
    do {
      const part = score.next()
      if (part.done) return part.value
    } while (performance.now() < until)
  }
}

// A single voice keeps the whole cue in sync even if a frame runs late.
export function createMidnightBells(getContext) {
  let score, current
  function prepare() {
    const ctx = getContext()
    if (ctx) score ??= prepareScore(ctx)
  }
  function play() {
    const ctx = getContext()
    if (!ctx || current) return
    const at = ctx.currentTime
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    current = { source, gain }
    prepare()
    score.then(buffer => {
      if (current?.source !== source) return
      source.buffer = buffer
      source.connect(gain).connect(ctx.destination)
      source.onended = () => {
        if (current?.source === source) current = null
        source.disconnect()
        gain.disconnect()
      }
      source.start(0, ctx.currentTime - at)
    })
  }
  function stop() {
    if (!current) return
    const { source, gain } = current
    current = null
    if (!source.buffer) return
    const t = source.context.currentTime
    gain.gain.setTargetAtTime(0, t, .008)
    source.stop(t + .04)
  }
  return { prepare, play, stop }
}
