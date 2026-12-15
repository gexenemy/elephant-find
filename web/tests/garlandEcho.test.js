import test from 'node:test'
import assert from 'node:assert/strict'
import { createGarlandEcho, ECHO_KEYS, GOLD_SECONDS, pickBulb } from '../src/garlandEcho.js'

function room() {
  const notes = [], playing = [], chords = []
  const bells = {
    ring: n => notes.push(n),
    answer: chord => chords.push(chord),
    stop() { notes.push('stop') },
  }
  const game = createGarlandEcho(bells, value => playing.push(value), () => 0)
  let t = 0
  const tick = seconds => game.update(t += seconds)
  const tap = (i, delay = .3) => game.press(ECHO_KEYS[i], t += delay)
  function watch(count) {
    const calls = []
    for (let i = 0; i < count; i++) {
      tick(i === 0 ? 1.1 : .7)
      assert.equal(game.phase, 'show')
      calls.push(game.lit)
    }
    tick(.7)
    assert.equal(game.phase, 'listen')
    return calls
  }
  game.press(33, t)
  return { game, tick, tap, watch, notes, playing, chords }
}

test('three growing phrases, then one golden finale and a fresh game', () => {
  const { game, tap, watch, tick, notes, playing, chords } = room()
  let calls = []
  for (let n = 2; n <= 4; n++) {
    const previous = calls
    calls = watch(n)
    assert.deepEqual(calls.slice(0, previous.length), previous)
    assert.ok(calls.every((v, i) => v !== calls[i - 1]))
    const start = notes.length
    for (const key of calls) tap(ECHO_KEYS.indexOf(key))
    assert.deepEqual(notes.slice(start), notes.slice(start - n, start))
    assert.equal(game.phase, n === 4 ? 'gold' : 'correct')
  }
  assert.equal(new Set(calls).size, 3)
  tap(1)
  assert.equal(chords.length, 3)
  tick(GOLD_SECONDS - .4)
  assert.equal(game.phase, 'gold')
  tick(.2)
  assert.equal(game.active, false)
  assert.deepEqual(playing, [true, false])
  assert.equal(notes.at(-1), 'stop')
  tap(3)
  assert.equal(game.phase, 'prepare')
  watch(2)
})

test('early taps and an accidental double click do not advance the sequence', () => {
  const { game, tap, tick, notes } = room()
  tap(0)
  tick(.5)
  tap(1)
  tick(.7)
  tick(.7)
  assert.equal(game.phase, 'listen')
  tap(0)
  tap(0, .05)
  tap(1, .06)
  assert.deepEqual(notes, [4, 9, 12, 9, 12])
  assert.equal(game.phase, 'correct')
})

test('a wrong answer replays the same round, including its first light', () => {
  const { game, tap, watch, notes } = room()
  watch(2)
  tap(0)
  tap(1)
  const original = watch(3)
  tap(0)
  tap(2)
  assert.equal(game.phase, 'retry')
  tap(3)
  assert.equal(notes.at(-1), -5)
  assert.deepEqual(watch(3), original)
  tap(0)
  tap(1)
  tap(0)
  watch(4)
})

test('a late frame shows just one note, a long pause ends the turn', () => {
  const { game, tick, tap, notes } = room()
  tick(4)
  tick(.1)
  assert.deepEqual(notes, [4, 9])
  tick(.7)
  tick(.7)
  tap(0, 10)
  tick(8)
  assert.equal(game.phase, 'listen')
  tick(5)
  assert.equal(game.active, false)
  assert.deepEqual(notes, [4, 9, 12, 9, 'stop'])
})

test('cancel is idempotent and does not silence unrelated bells while idle', () => {
  const { game, tick, notes, playing } = room()
  tick(.8)
  game.cancel()
  game.cancel()
  tick(15)
  assert.deepEqual(notes, [4, 9, 'stop'])
  assert.deepEqual(playing, [true, false])
})

test('only the lowest strand starts the game and only its four enlarged bulbs accept answers', () => {
  const bulbs = Array.from({ length: 44 }, (_, i) => [40 * i, 500])
  const pick = (i, dy, playing = false, touch = false) => pickBulb(bulbs, 40 * i, 500 + dy, 2 / 3, touch, playing)
  assert.equal(pick(26, 0), null)
  assert.equal(pick(33, 6), 33)
  assert.equal(pick(33, 6, true), null)
  assert.equal(pick(28, 17), null)
  assert.equal(pick(28, 17, false, true), 28)
  for (const k of ECHO_KEYS) assert.equal(pick(k, 30, true, true), k)
  assert.equal(pick(28, 36, true, true), null)
})
