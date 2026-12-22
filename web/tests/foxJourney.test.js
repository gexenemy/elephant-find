import test from 'node:test'
import assert from 'node:assert/strict'
import { createFoxJourney } from '../src/foxJourney.js'
import { createFoxChimes } from '../src/foxChimes.js'

test('the first visit waits for a book press and then stays catchable without a time limit', () => {
  const fox = createFoxJourney()
  assert.equal(fox.view(0), null)
  assert.equal(fox.hit(1864, 455, 20), false)
  fox.run(23)
  assert.equal(fox.view(21).wait, 2)
  assert.equal(fox.hit(1864, 455, 21), false)
  assert.equal(fox.hit(1864, 455, 1600), true)
  assert.equal(fox.hit(1811, 455, 1600, 20), false) // Even touch misses the old spot above the candle.
  assert.equal(fox.hit(1742, 455, 1600, 20), false)
  assert.equal(fox.meet(1600), 0)
})

test('either the little peek or the moving fox counts as the first encounter', () => {
  for (const running of [false, true]) {
    const fox = createFoxJourney()
    if (running) fox.run(3.12)
    assert.equal(fox.meet(1, 1855), 0)
    assert.equal(fox.view(1.2).spot.x, 1855)
    assert.equal(fox.meet(1.25, 1855), undefined)
    assert.equal(fox.meet(1.4), undefined)
    assert.equal(fox.hit(184, 614, 1.8), false)
    assert.equal(fox.hit(184, 614, 2.3), true)
    assert.equal(fox.step, 1)
  }
})

test('tapping the spines again calls the hidden fox without moving him back or skipping ahead', () => {
  const fox = createFoxJourney()
  fox.meet(0, 1844)
  fox.run(5)
  assert.equal(fox.rustle(.9), false)
  assert.equal(fox.rustle(2), true)
  assert.equal(fox.rustle(2.2), false)
  assert.equal(fox.view(2).call, 0)
  assert.equal(fox.hit(1864, 455, 7), false)
  assert.equal(fox.hit(1083, 612, 7), false)
  assert.equal(fox.hit(184, 614, 7), true)
  assert.equal(fox.hasKey, false)
})

test('each step commits immediately, even when a card opens during the farewell', () => {
  const fox = createFoxJourney()
  fox.run(0)
  const heads = [[1864, 455], [184, 614], [1083, 612], [726, 683]]
  for (const [step, point] of heads.entries()) {
    const now = step * 3 + 1
    assert.equal(fox.traveling, true)
    assert.equal(fox.hit(...point, now), true)
    assert.equal(fox.meet(now), step)
    assert.equal(fox.meet(now + .04), undefined)
    assert.equal(fox.hit(...point, now + .06), false)
    fox.settle(now + .09)
    assert.equal(fox.view(now + 1).farewell, null)
  }
  assert.equal(fox.traveling, false)
  assert.equal(fox.hasKey, true)
  assert.equal(fox.hit(739, 701, 13), true)
  assert.equal(fox.hit(835, 740, 13, 20), false)
  assert.equal(createFoxJourney().hasKey, false)
})

test('the key appears on the final chime and is unique across book replays', () => {
  const fox = createFoxJourney()
  fox.run(0)
  for (const t of [1, 3, 5, 7]) fox.meet(t)
  assert.equal(fox.view(7.39).key, null)
  assert.ok(fox.view(7.4).key)
  assert.equal(fox.view(8).spot, undefined)
  assert.equal(fox.rustle(9), true)
  fox.run(17)
  assert.equal(fox.meet(19), undefined)
  assert.equal(fox.meet(19, 1811), undefined)
  assert.equal(fox.step, 4)
  assert.equal(fox.hit(739, 701, 20), true)
})

test('chimes share samples, stop on interruption and cannot overlap on rapid taps', () => {
  const played = [], stopped = []
  let samples = 0
  const ctx = {
    currentTime: 1,
    createBuffer(channels, frames, rate) {
      samples++
      const data = new Float32Array(frames)
      return { getChannelData: () => data, rate }
    },
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      context: ctx, connect: gain => gain, disconnect() {},
      start() { played.push(this) }, stop() { stopped.push(this) },
    }),
  }
  const chimes = createFoxChimes(() => ctx)
  assert.equal(samples, 0)
  for (let i = 0; i < 4; i++) {
    chimes.meet(i)
    chimes.meet(i)
    if (i) played[i - 1].onended()
    assert.equal(played.length, i + 1)
    assert.equal(stopped.length, i)
  }
  const key = played[3].buffer
  assert.ok(key.getChannelData(0).subarray(.4 * key.rate).some(n => Math.abs(n) > .01))
  chimes.stop()
  chimes.stop()
  chimes.meet(3)
  assert.equal(stopped.length, 4)
  assert.equal(samples, 4)
  assert.equal(played.at(-1).buffer, key)
  chimes.stop()
  createFoxChimes(() => null).meet(0)
})
