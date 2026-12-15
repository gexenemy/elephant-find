import test from 'node:test'
import assert from 'node:assert/strict'
import { birdLook, createInvitations, END, HOME, LAND, LEAVE, shouldSing } from '../src/bullfinchVisit.js'

function threeCalls(calls, reduced = false) {
  assert.equal(calls.invite(0, reduced), null)
  assert.equal(calls.invite(240, reduced), null)
  return calls.invite(520, reduced)
}

test('three clicks invite one bird, with no queued visits from extra taps', () => {
  const calls = createInvitations()
  const visit = threeCalls(calls)
  assert.equal(visit.start, 520)
  for (let i = 0; i < 10; i++) assert.equal(calls.invite(800 + i * 120, false), null)
  assert.equal(calls.visit, visit)
  calls.clear()
  assert.equal(calls.visit, null)
  assert.notEqual(threeCalls(calls), visit)
})

test('leaving the room forgets both an incomplete invitation and an active visit', () => {
  const calls = createInvitations()
  calls.invite(0, false)
  calls.invite(2300, false)
  calls.clear()
  threeCalls(calls)
  calls.clear()
  assert.equal(birdLook(calls.visit, 3600), 0)
  assert.equal(calls.invite(9800, false), null)
})

test('the cat looks up at landing and settles again before the bird returns', () => {
  const visit = threeCalls(createInvitations())
  const look = t => birdLook(visit, visit.start + t * 1000)
  assert.equal(look(0), 0)
  assert.equal(look(LAND), 1)
  assert.equal(look(LEAVE), 1)
  assert(look(LEAVE + .9) < 1 && look(LEAVE + .9) > 0)
  assert.equal(look(HOME), 0)
  assert.equal(look(END), 0)
  for (let t = 0; t < END; t += 1 / 60) assert(look(t) >= 0 && look(t) <= 1)
})

test('only one softer call after landing and no stale audio on resume', () => {
  const visit = threeCalls(createInvitations())
  assert.equal(shouldSing(visit, LAND), false)
  assert(shouldSing(visit, LAND + .21))
  assert.equal(shouldSing(visit, LAND + .24), false)
  assert.equal(shouldSing(threeCalls(createInvitations()), LEAVE), false)
})

test('reduced motion keeps the answer without moving the cat', () => {
  const visit = threeCalls(createInvitations(), true)
  assert(shouldSing(visit, LAND + .21))
  for (let t = 0; t < END; t += .1) assert.equal(birdLook(visit, visit.start + t * 1000), 0)
})
