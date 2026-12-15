import test from 'node:test'
import assert from 'node:assert/strict'
import { createGoldChimes } from '../src/goldChimes.js'

function audio() {
  const played = [], stopped = [], buffers = []
  const ctx = {
    currentTime: 2,
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 1)
      const pcm = new Float32Array(frames)
      buffers.push(pcm)
      return { duration: frames / rate, getChannelData: () => pcm }
    },
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      context: ctx, connect: gain => gain, disconnect() {},
      start() { played.push(this) }, stop(at) { stopped.push(at) },
    }),
  }
  return { gold: createGoldChimes(() => ctx), played, stopped, buffers }
}

test('key, lock, hinges and figurine share one timed cue, interrupted once by the card', () => {
  const { gold, played, stopped, buffers } = audio()
  assert.equal(buffers.length, 0)
  gold.open()
  gold.open()
  assert.equal(played.length, 1)
  const [key] = buffers
  const rate = key.length / played[0].buffer.duration
  for (const t of [0, .8, 1.05, 1.65]) {
    assert.ok(key.subarray(t * rate, (t + .04) * rate).some(n => Math.abs(n) > .01))
  }
  gold.card()
  played[0].onended()
  gold.card()
  assert.equal(played.length, 2)
  assert.deepEqual(stopped, [2.04])
  for (const pcm of buffers) {
    assert.ok(pcm.every(n => Math.abs(n) < .13))
    assert.equal(Math.abs(pcm.at(-1)), 0)
  }
  gold.stop()
  gold.stop()
  assert.deepEqual(stopped, [2.04, 2.04])
  gold.card()
  assert.equal(played[1].buffer, played[2].buffer)
  assert.equal(buffers.length, 2)
})

test('idle preparation can be interrupted, resumed or overtaken by a click', t => {
  const { gold, played, buffers } = audio()
  let pending
  Object.defineProperties(globalThis, {
    requestIdleCallback: { configurable: true, value: fn => pending = fn },
    cancelIdleCallback: { configurable: true, value: () => { pending = null } },
  })
  t.after(() => {
    delete globalThis.requestIdleCallback
    delete globalThis.cancelIdleCallback
  })
  gold.prepare()
  gold.stop()
  assert.equal(pending, null)
  gold.prepare()
  pending()
  assert.equal(played.length, 0)
  assert.equal(buffers.length, 1)
  gold.open()
  for (let i = 0; i < 10 && pending; i++) {
    const callback = pending
    pending = null
    callback()
  }
  assert.equal(pending, null)
  assert.equal(played.length, 1)
  assert.equal(buffers.length, 2)
  gold.card()
  assert.equal(buffers.length, 2)
  const silent = createGoldChimes(() => null)
  silent.open()
  silent.card()
  silent.stop()
})
