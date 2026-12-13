import test from 'node:test'
import assert from 'node:assert/strict'
import { coverMiss, deal, turn } from '../src/pairs.js'

const ids = Array.from({ length: 12 }, (_, i) => String(i + 1))
const ordered = () => deal(ids, () => .999)

test('a deal has two copies of each card and a fresh score', () => {
  const round = deal(ids, () => .4)
  assert.notDeepEqual(round.deck, ordered().deck)
  assert.deepEqual([...round.deck].sort(), ids.flatMap(id => [id, id]).sort())
  assert.equal(round.moves, 0)
  assert.deepEqual(round.open, [])
  assert.deepEqual(round.matched, [])
})

test('a repeated click cannot match the same position or count as a move', () => {
  const first = turn(ordered(), 0)
  assert.equal(turn(first, 0), first)
  assert.equal(coverMiss(first), first)
  assert.equal(first.moves, 0)
})

test('a miss initially locks all cards and leaves earlier matches in place', () => {
  const hit = turn(turn(ordered(), 0), 12)
  assert.equal(turn(hit, 0), hit)
  assert.equal(turn(hit, 12), hit)
  const miss = turn(turn(hit, 1), 2)
  assert.equal(turn(miss, 13), miss)
  assert.deepEqual(miss.open, [1, 2])
  const resumed = coverMiss(miss)
  assert.deepEqual(resumed, { ...hit, moves: 2 })
  const next = turn(turn(resumed, 13), 1)
  assert.deepEqual(next.matched, ['1', '2'])
  assert.equal(next.moves, 3)
})

test('only a new face-down card can cover an unlocked miss and begin the next turn', () => {
  const hit = turn(turn(ordered(), 0), 12)
  const miss = turn(turn(hit, 1), 2)
  for (const index of [0, 12, 1, 2, -1, 24]) {
    assert.equal(turn(miss, index, true), miss)
  }
  const first = turn(miss, 13, true)
  assert.deepEqual(first, { ...hit, open: [13], moves: 2 })
  assert.equal(coverMiss(first), first)
  assert.equal(turn(first, 13), first)
  assert.deepEqual(turn(first, 1), { ...hit, matched: ['1', '2'], moves: 3 })
  const secondMiss = turn(first, 14)
  assert.deepEqual(secondMiss.open, [13, 14])
  assert.equal(turn(secondMiss, 3), secondMiss)
})

test('all twelve pairs can be solved once, in either order, without changing the layout', () => {
  let round = deal(ids, () => .18)
  const layout = [...round.deck]
  for (const id of ids) {
    round = turn(turn(round, layout.lastIndexOf(id)), layout.indexOf(id))
  }
  assert.deepEqual(round, { deck: layout, matched: ids, open: [], moves: 12 })
  layout.forEach((_, i) => assert.equal(turn(round, i), round))
})
