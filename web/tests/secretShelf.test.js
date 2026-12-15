import test from 'node:test'
import assert from 'node:assert/strict'
import { acceptsKey, onShelf, recordSecret } from '../src/secretShelf.js'
import { createPawTrail, LAST_AT, PRINTS } from '../src/highFive.js'
import { createGarlandEcho } from '../src/garlandEcho.js'
import { createTreeSong } from '../src/treeSong.js'

test('both wins and two distinct secrets enable the key in either order', () => {
  for (const [a, b] of [['midnight', 'train'], ['train', 'midnight']]) {
    const first = recordSecret([], a)
    assert.equal(recordSecret(first, a), first)
    assert.equal(acceptsKey(true, true, first), false)
    const both = recordSecret(first, b)
    assert.equal(acceptsKey(false, true, both), false)
    assert.equal(acceptsKey(true, false, both), false)
    assert.equal(acceptsKey(true, true, both), true)
    assert.equal(recordSecret(both, 'feed'), both)
  }
})

test('the clock and the spines on either side keep their own clicks', () => {
  assert.ok(onShelf(1834, 321))
  for (const xy of [[1690, 324], [1780, 328], [1895, 328], [1834, 234], [1847, 453]]) {
    assert.equal(onShelf(...xy), false)
  }
})

test('high five and the melody require the actual response, including in still mode', () => {
  const events = []
  const report = name => events.push(name)
  const paw = createPawTrail(true, report)
  paw.begin(0)
  const [x, y] = PRINTS.at(-1)
  paw.aim(x, y, .1, true)
  assert.deepEqual(events, [])
  paw.aim(x, y, LAST_AT, true)
  paw.aim(x, y, LAST_AT + .15, true)
  assert.deepEqual(events, ['highFive'])
  const song = createTreeSong({ ring() {}, answer() {} }, { strike() {} }, () => {}, report)
  ;['Heart', 'Star22', 'Star22', 'Deer'].forEach((name, i) => song.press('Tree_' + name + '_Hang', i * .3))
  assert.deepEqual(events, ['highFive'])
  song.press('Tree_Star22_Hang', 1.2)
  assert.deepEqual(events, ['highFive', 'song'])
})

test('only the final successful garland round counts as a secret', () => {
  const events = []
  const game = createGarlandEcho({ ring() {}, answer() {} }, () => {}, () => 0, name => events.push(name))
  let t = 0
  game.press(33, t)
  for (let length = 2; length <= 4; length++) {
    const notes = []
    for (let i = 0; i < length; i++) {
      game.update(t += i ? .7 : 1.1)
      notes.push(game.lit)
    }
    game.update(t += .7)
    assert.deepEqual(events, [])
    for (const note of notes) game.press(note, t += .3)
  }
  assert.deepEqual(events, ['echo'])
})
