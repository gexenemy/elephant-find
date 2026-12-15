import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTACT, FIRST_AT, LAST_AT, HOLD, LAST, PRINTS, REPLY_DURATION, createPawTrail } from '../src/highFive.js'
import { PAW_SOUNDS } from '../src/sceneSounds.js'
import { windowPaneAt } from '../src/windowGlass.js'

const [x, y] = PRINTS[LAST]
const now = 120
const arrival = now + LAST_AT
const tap = (paws, t) => paws.aim(x, y, t, true)

test('each step is on glass and has a dedicated recording', () => {
  assert.equal(PRINTS.length, 6)
  assert.equal(PAW_SOUNDS.length, PRINTS.length)
  assert(PRINTS.every(([px, py]) => windowPaneAt(px, py) >= 0))
})

test('the last print alone accepts a tap while visible', () => {
  const paws = createPawTrail(false)
  assert.equal(tap(paws, now), false)
  paws.begin(now)
  assert.equal(tap(paws, arrival - .1), false)
  assert.equal(paws.aim(PRINTS[LAST - 1][0], PRINTS[LAST - 1][1], arrival + .3, true), false)
  assert.equal(tap(paws, arrival + HOLD + .01), false)
  assert.equal(paws.reply, null)
})

test('a waiting mitten gets one response after the last print appears', () => {
  const paws = createPawTrail(false)
  paws.begin(now)
  paws.aim(x, y, now + FIRST_AT + .1)
  assert.equal(paws.advance(arrival + .04), false)
  assert.equal(paws.reply, null)
  const t = arrival + .15
  paws.advance(t)
  assert.equal(paws.reply, t)
  assert.equal(paws.advance(t + CONTACT - .01), false)
  assert.equal(paws.advance(t + CONTACT + .01), true)
  assert.equal(tap(paws, t + .3), true)
  assert.equal(paws.reply, t)
  assert.equal(paws.advance(t + .32), false)
  assert.equal(tap(paws, t + REPLY_DURATION + .02), false)
})

test('leaving early does not count, and late frames never replay the sound', () => {
  const paws = createPawTrail(false)
  paws.begin(now)
  paws.aim(x, y, arrival - .2)
  paws.aim(155, 296, arrival - .1)
  paws.advance(arrival + .2)
  assert.equal(paws.reply, null)
  assert(tap(paws, arrival + .3))
  assert.equal(paws.advance(arrival + 1), false)
})

test('reduced motion gives immediate feedback, once per invitation', () => {
  const paws = createPawTrail(true)
  for (const t of [now, now + 10]) {
    paws.begin(t)
    const touch = t + LAST_AT + .3
    assert.equal(paws.reply, null)
    assert(tap(paws, touch))
    assert.equal(paws.advance(touch), true)
    assert.equal(paws.advance(touch + .02), false)
  }
})
