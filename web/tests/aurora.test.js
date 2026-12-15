import assert from 'node:assert/strict'
import test from 'node:test'
import { AURORA_SOUND, DURATION, createWave, intensity } from '../src/aurora.js'
import { sceneSoundIds } from '../src/sceneSounds.js'
import { windowPaneAt } from '../src/windowGlass.js'

const down = u => [102 + 48 * Math.sin(4 * Math.PI * u), 133 + 261 * u]
const across = u => [44 + u * 127, 278 + 31 * Math.sin(2 * Math.PI * u)]

// As in WindowFrost, only actual glass contributes to the stroke.
function trace(curve, count = 54, gap = 28) {
  const wave = createWave()
  let hits = 0
  for (let n = 0; n <= count; n++) {
    const [x, y] = curve(n / count)
    if (windowPaneAt(x, y) >= 0 && wave.point(x, y, n * gap)) hits++
  }
  return hits
}

test('a long wave crosses dividers in either direction and triggers once', () => {
  for (const curve of [down, across]) {
    for (const n of [16, 54, 100]) {
      assert.equal(trace(curve, n), 1)
      assert.equal(trace(u => curve(1 - u), n), 1)
    }
  }
})

test('casual sweeps, a single arc, small tremors and rubbing one spot stay ordinary frost', () => {
  assert.equal(trace(u => [72, 113 + 284 * u]), 0)
  assert.equal(trace(u => [43 + 120 * u, 157 + 225 * u]), 0)
  assert.equal(trace(u => [84 + 52 * Math.sin(u * Math.PI), 150 + 205 * u]), 0)
  assert.equal(trace(u => [74 + 6 * Math.sin(37 * u), 140 + 244 * u]), 0)
  assert.equal(trace(u => [75 + 24 * Math.sin(48 * u), 275 + 22 * Math.cos(48 * u)]), 0)
})

test('lifting a finger, pausing and moving the window break a wave', () => {
  const wave = createWave()
  for (let n = 0; n < 60; n++) {
    if (n % 15 === 0) wave.reset()
    assert.equal(wave.point(...down(n / 60), n * 25), false)
  }
  assert.equal(trace(across, 25, 800), 0)
  wave.reset()
  assert.equal(Array.from({ length: 60 }, (_, i) => wave.point(...down(i / 60), i * 25)).filter(Boolean).length, 1)
})

test('reflections and sky share the same soft fade and the cue loads on demand', () => {
  assert.equal(intensity(0), 0)
  assert.equal(intensity(DURATION), 0)
  assert.equal(intensity(DURATION + 1), 0)
  assert(intensity(.6) > 0 && intensity(.6) < 1)
  assert(intensity(DURATION - 1) > 0 && intensity(DURATION - 1) < 1)
  assert.equal(intensity(5), 1)
  assert(!sceneSoundIds.includes(AURORA_SOUND))
})
