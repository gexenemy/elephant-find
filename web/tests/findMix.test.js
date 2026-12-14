import test from 'node:test'
import assert from 'node:assert/strict'
import { softenTail } from '../src/findMix.js'

// Inspect the envelopes in dB relative to each recording's actual playback level.
function envelope(elapsedMs, level = 0.45) {
  const points = []
  const record = (value, at) => points.push([
    Math.round(1000 * (at - 8)),
    Math.round(20 * Math.log10(value / level) * 100) / 100,
  ])
  softenTail({ value: level, setValueAtTime: record, exponentialRampToValueAtTime: record }, 8, elapsedMs / 1000)
  return points
}

test('a second find fades the previous cue and landing relative to their own levels', () => {
  for (const volume of [0.45, 0.40]) {
    assert.deepEqual(envelope(0, volume), [[0, 0], [64, -11], [270, -17]])
  }
})

test('late decoding joins the fade already in progress without a loud first frame', () => {
  assert.deepEqual(envelope(32), [[0, -5.5], [32, -11], [238, -17]])
  assert.deepEqual(envelope(64), [[0, -11], [206, -17]])
  assert.deepEqual(envelope(167), [[0, -14], [103, -17]])
  assert.deepEqual(envelope(510), [[0, -17]])
})
