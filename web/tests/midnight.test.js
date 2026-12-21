import test from 'node:test'
import assert from 'node:assert/strict'
import { canMeetMidnight, createMidnight, midnightTurns, lightHours, FIRST, STEP, DURATION, SALVOS } from '../src/midnight.js'
import { drawMidnightSky } from '../src/midnightSky.js'
import { createMidnightBells } from '../src/midnightBells.js'

function room(onFinale) {
  const events = []
  const clock = createMidnight(
    { play() { events.push('bells') }, stop() { events.push('quiet') } },
    { fireworks(t) { events.push(['sky', t]) }, clearFireworks() { events.push('night') } },
    { update(t) { events.push(t) }, clear() { events.push('rest') } },
    playing => events.push(playing), onFinale,
  )
  return { clock, events }
}

test('the clock needs both wins and both visible postcards, not previews or just the last pair', () => {
  const both = { first: true, second: true }
  assert.equal(canMeetMidnight(false, true, both), false)
  assert.equal(canMeetMidnight(true, false, both), false)
  assert.equal(canMeetMidnight(true, true, { ...both, second: false }), false)
  assert.equal(canMeetMidnight(true, true, { ...both, first: false }), false)
  assert.equal(canMeetMidnight(true, true, both), true)
})

test('only the final strike shows the greeting, even after cancellation and replay', () => {
  const phases = []
  const { clock } = room(phase => phases.push(phase))
  const last = FIRST + 11 * STEP
  clock.update(0)
  assert.deepEqual(phases, [])
  clock.play(0)
  clock.update(last - .01)
  clock.cancel()
  clock.update(DURATION)
  assert.deepEqual(phases, ['playing', 'cancelled'])
  clock.play(20)
  clock.update(20 + last + .01)
  clock.update(20 + last + .2)
  clock.update(20 + DURATION)
  assert.deepEqual(phases.slice(2), ['playing', 'greeting'])
  clock.play(40)
  clock.update(40 + DURATION)
  assert.deepEqual(phases.slice(4), ['playing', 'greeting'])
})

test('one click runs the show once, even with repeated taps and a dropped frame', () => {
  const { clock, events } = room()
  assert.equal(clock.update(3), null)
  assert.ok(clock.play(5))
  assert.equal(clock.play(6), false)
  assert.equal(clock.update(15), 10)
  assert.equal(clock.update(5 + DURATION), null)
  assert.deepEqual(events, ['bells', ['sky', 5], true, 10, 'quiet', 'night', 'rest', false])
  assert.equal(clock.active, false)
})

test('leaving the room stops all layers once and allows a new performance', () => {
  const { clock, events } = room()
  clock.play(0)
  clock.cancel()
  clock.cancel()
  assert.equal(clock.update(7), null)
  assert.deepEqual(events.slice(3), ['quiet', 'night', 'rest', false])
  assert.ok(clock.play(8))
  assert.equal(clock.update(9.5), 1.5)
})

test('the three hands stop exactly at twelve and return to the live reading', () => {
  for (const kind of ['hour', 'minute', 'second']) {
    const start = .93, live = .14
    assert.equal(midnightTurns(kind, start, live, 0), start)
    for (let i = 0; i < 12; i++) {
      const position = midnightTurns(kind, start, live, FIRST + i * STEP)
      assert.equal(position, Math.round(position))
    }
    const end = midnightTurns(kind, start, live, DURATION)
    assert.ok(Math.abs(end - live - 1) < 1e-8)
  }
})

test('a live hand passing twelve during the return never takes an extra lap', () => {
  const before = midnightTurns('second', .8, .99999, 12.4)
  const after = midnightTurns('second', .8, .00001, 12.4)
  assert.ok(Math.abs(before - after) < .001)
})

test('one more mark on each bell, closing at XII, then the gold fades', () => {
  const marks = new Float32Array(12)
  for (let i = 0; i < 12; i++) {
    lightHours(marks, FIRST + i * STEP + .2)
    assert.equal(marks.filter(v => v > 0).length, i + 1)
    assert.equal(marks.indexOf(Math.max(...marks)), (i + 1) % 12)
  }
  lightHours(marks, DURATION)
  assert.ok(marks.every(x => !x))
})

test('each salvo preserves the window mask and the pristine night sky', () => {
  const width = 304, height = 496
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 3; i < data.length; i += 4) data[i] = i % 256
  const background = data.slice()
  const art = { frame: { data, width, height }, background }
  const ctx = { putImageData() {} }
  for (const beat of SALVOS) {
    drawMidnightSky(ctx, art, FIRST + beat * STEP + .45, false)
    assert.notDeepEqual(data, background)
    for (let i = 3; i < data.length; i += 4) assert.equal(data[i], background[i])
  }
  drawMidnightSky(ctx, art, DURATION, false)
  assert.deepEqual(data, background)
})

test('reduced motion keeps the hands and sky still through the chimes', () => {
  const frame = { width: 304, height: 496, data: new Uint8ClampedArray(304 * 496 * 4) }
  const art = { frame, background: frame.data.slice().fill(42) }
  const ctx = { putImageData() {} }
  drawMidnightSky(ctx, art, 0, true)
  const picture = frame.data.slice()
  drawMidnightSky(ctx, art, 8, true)
  assert.deepEqual(frame.data, picture)
  assert.notDeepEqual(picture, art.background)
  for (const t of [.5, 6, 12.5]) assert.equal(midnightTurns('second', .45, .6, t, true), 0)
})

test('a late score skips a cancelled voice, synchronises the next and is reused', async () => {
  const starts = [], stops = []
  let samples = 0, ready
  const started = new Promise(resolve => { ready = resolve })
  const ctx = {
    currentTime: 1,
    createBuffer(channels, frames, rate) {
      samples++
      assert.equal(frames, DURATION * rate)
      const data = new Float32Array(frames)
      return { getChannelData: () => data, rate }
    },
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      context: ctx, connect: gain => gain, disconnect() {},
      start(when, offset) { starts.push(offset); ready(this.buffer) },
      stop(at) { stops.push(at); this.onended() },
    }),
  }
  const bells = createMidnightBells(() => ctx)
  assert.equal(samples, 0)
  bells.prepare()
  bells.play()
  bells.stop()
  bells.play()
  bells.play()
  ctx.currentTime += .25
  const buffer = await started
  assert.deepEqual(starts, [.25])
  const pcm = buffer.getChannelData(0)
  assert.ok(pcm.every(x => Math.abs(x) < 1))
  for (let i = 0; i < 12; i++) {
    const at = Math.round((FIRST + STEP * i) * buffer.rate)
    assert.ok(pcm.subarray(at, at + buffer.rate / 10).some(x => Math.abs(x) > .04))
  }
  bells.stop()
  assert.equal(stops.length, 1)
  bells.play()
  await Promise.resolve()
  assert.deepEqual(starts, [.25, 0])
  assert.equal(samples, 1)
  bells.stop()
})
