import test from 'node:test'
import assert from 'node:assert/strict'
import { createTreeSong } from '../src/treeSong.js'
import { createTreeBells } from '../src/treeBells.js'

const heart = 'Tree_Heart_Hang'
const star = 'Tree_Star22_Hang'
const deer = 'Tree_Deer_Hang'
const tune = [heart, star, star, deer, star]

function room() {
  const keys = [], answers = [], lights = [], playing = []
  const bells = {
    ring: n => keys.push(n),
    answer: (notes, bass, step) => answers.push({ notes, bass, step }),
    stop() { this.stopped = true },
  }
  const effects = {
    strike: (name, at, final) => lights.push({ name, at, final }),
    update() {},
    clear() { lights.length = 0 },
  }
  const song = createTreeSong(bells, effects, value => playing.push(value))
  function play(pattern = tune, start = 0, gap = 0.3) {
    pattern.forEach((key, i) => song.press(key, start + gap * i))
  }
  return { song, play, bells, keys, answers, lights, playing }
}

test('the first five strikes include a repeated E, the other ornaments finish the verse once', () => {
  const r = room()
  r.play()
  assert.deepEqual(r.keys, [7, 16, 16, 14, 16])
  assert.deepEqual(r.playing, [true])
  const { step, notes } = r.answers[0]
  assert.ok(Math.abs(step - 0.3) < 1e-8)
  assert.deepEqual(notes.slice(0, 11), [12, 7, 7, 7, 16, 16, 17, 14, 19, null, null])
  r.play(tune, 1.5)
  assert.equal(r.answers.length, 1)
  for (let ms = 1200; ms < 11000; ms += 16) r.song.update(ms / 1000)
  assert.deepEqual(r.playing, [true, false])
  const answer = r.lights.slice(5)
  assert.equal(answer.length, 23)
  assert.equal(new Set(answer.map(x => x.name)).size, 7)
  assert.ok(answer.every(x => !tune.includes(x.name)))
  assert.equal(answer.at(-1).name, 'Tree_Star20_Hang')
  assert.equal(answer.filter(x => x.final).length, 1)
  assert.ok(r.bells.stopped)
  r.play(tune, 12)
  assert.equal(r.answers.length, 2)
})

test('painted buttons clear a partial tune but let the tree finish its reply', () => {
  const r = room()
  r.play(tune.slice(0, 4))
  r.song.resetInput()
  r.song.press(star, 1.2)
  assert.equal(r.answers.length, 0)
  r.play(tune, 1.5)
  assert.equal(r.answers.length, 1)
  r.song.resetInput()
  assert.equal(r.bells.stopped, undefined)
  assert.deepEqual(r.playing, [true])
  for (let ms = 2700; ms < 12500; ms += 16) r.song.update(ms / 1000)
  assert.equal(r.lights.at(-1)?.final, true)
  assert.deepEqual(r.playing, [true, false])
})

test('wrong ornament, long pause or lost focus clears the prefix, a fresh heart starts again', () => {
  for (const [reset, resume] of [
    [r => r.song.press('Tree_Cane24_Hang', 0.77), 1],
    [r => r.song.press(deer, 0.8), 1],
    [r => r.song.cancel(), 1],
    [() => {}, 4],
  ]) {
    const r = room()
    r.play([heart, star])
    reset(r)
    r.play([star, deer, star], resume)
    assert.equal(r.answers.length, 0)
    r.play([heart, star, ...tune], 7)
    assert.equal(r.answers.length, 1)
    r.song.cancel()
    r.song.update(30)
    assert.equal(r.lights.length, 0)
    assert.deepEqual(r.playing, [true, false])
  }
})

test('tempo follows ordinary taps but remains playable at both extremes', () => {
  for (const [gap, step] of [[0.08, 0.255], [0.82, 0.36]]) {
    const r = room()
    r.play(tune, 0, gap)
    assert.equal(r.answers[0].step, step)
    r.song.update(4 * gap + step * 6.1)
    assert.equal(r.lights.length, 6, 'a dropped frame must not flash all missed notes at once')
  }
})

test('bell sample is lazy and reused, rapid taps are bounded and cancel stops scheduled notes', () => {
  const sources = new Set()
  let samples = 0
  const ctx = {
    currentTime: 9,
    createBuffer(channels, frames) {
      samples++
      return { getChannelData: () => new Float32Array(frames) }
    },
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      playbackRate: {}, connect: node => node, disconnect() {},
      start(at) { this.at = at; sources.add(this) },
      stop() { sources.delete(this); this.onended() },
    }),
  }
  const bells = createTreeBells(() => ctx)
  assert.equal(samples, 0)
  for (let i = 0; i < 12; i++) bells.ring(16)
  assert.equal(sources.size, 4)
  bells.answer([12, null, 16], { 0: 0 }, 0.3)
  assert.equal(samples, 1)
  assert.equal(sources.size, 7)
  assert.ok(Math.abs([...sources].at(-1).at - 9.9) < 1e-8)
  bells.stop()
  assert.equal(sources.size, 0)
})
