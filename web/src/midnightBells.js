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
    if (i < 700) data[i] += .39 * (1 - i / 700) * (Math.random() - .5)
    data[i] *= Math.min(1, i / (RATE * .0035), (data.length - i) / (RATE * .16))
  }
}

function* render(ctx) {
  const buffer = ctx.createBuffer(1, DURATION * RATE, RATE)
  const out = buffer.getChannelData(0)
  const bronze = yield* bell(2.55, [
    [98.1, .72, .8], [98.6, .49, .85], [195.7, .55, .56], [197.2, .21, .5],
    [244.7, .31, .39], [291.6, .18, .41], [390.2, .6, .66], [394.4, .33, .53],
    [520.6, .35, .39], [578, .41, .32], [661, .25, .42], [778, .28, .31],
    [884.3, .21, .4], [1084, .16, .3], [1301, .17, .22], [1677, .18, .26],
    [1886, .13, .12], [2157, .19, .12], [2550, .18, .12], [2966, .14, .06],
    [3678, .14, .14], [4288, .08, .08],
  ])
  const treble = yield* bell(1.5, [
    [196, .36, .56], [392, .7, .5], [394, .38, .48], [588, .48, .33],
    [787, .55, .4], [786, .23, .36], [1029, .24, .24], [1158, .27, .29],
    [1633, .13, .15], [1999, .07, .13], [2341, .09, .05],
  ])

  function mix(sample, time, level, speed) {
    let i = Math.round(time * RATE)
    for (let p = 0; p < sample.length - 1 && i < out.length; p += speed) {
      const j = Math.floor(p)
      out[i++] += level * (sample[j] + (p - j) * (sample[j + 1] - sample[j]))
    }
  }

  // The hands wind up to midnight, then the smaller bell answers in the gaps.
  const notes = [1.5, 2, 2.5, 3] // D, G, B, D over G
  for (let j = 0; j < notes.length; j++) {
    mix(treble, .06 + j * FIRST / 4, .018, notes[j])
    yield
  }
  for (let i = 0; i < 12; i++) {
    const at = FIRST + i * STEP
    mix(bronze, at, i === 11 ? .042 : i % 3 ? .031 : .036, 1 + .0013 * Math.sin(i * 2))
    // Two faint reflections soften the edges of each strike.
    mix(bronze, at + .072, .009, .997)
    mix(bronze, at + .139, .005, 1.003)
    if (i % 3 === 1) mix(treble, at + STEP / 2, .014, notes[(i - 1) / 3])
    yield
  }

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
