import test from 'node:test'
import assert from 'node:assert/strict'
import { discover, secrets, startJournal } from '../src/secretJournal.js'
import { acceptsKey } from '../src/secretShelf.js'

test('each medal is awarded once in discovery order', () => {
  let journal = startJournal()
  assert.equal(secrets.length, 10)
  const ids = secrets.map(secret => secret.id).reverse()
  for (const id of ids) {
    journal = discover(journal, id)
    assert.equal(discover(journal, id), journal)
  }
  assert.equal(discover(journal, 'not-a-secret'), journal)
  assert.deepEqual(journal.ids, ids)
  assert.equal(journal.shelf.length, 2)
})

test('a new game resets both the collection and cabinet progress after all ten discoveries', () => {
  const full = secrets.reduce((journal, { id }) => discover(journal, id), startJournal())
  assert.equal(full.ids.length, 10)
  assert.equal(acceptsKey(true, true, full.shelf), true)
  const fresh = startJournal()
  assert.deepEqual(fresh.ids, [])
  assert.deepEqual(fresh.shelf, [])
  assert.equal(acceptsKey(true, true, fresh.shelf), false)
})

test('the same secret can be earned again in a new game', () => {
  const first = discover(startJournal(), 'bullfinch')
  const second = discover(startJournal(), 'bullfinch')
  assert.deepEqual(second.ids, ['bullfinch'])
  assert.notEqual(first.ids, second.ids)
  assert.equal(discover(second, 'bullfinch'), second)
})

test('the fox, the prize and duplicate secrets do not unlock the cabinet', () => {
  let journal = startJournal()
  for (const id of ['fox', 'gold', 'echo', 'echo']) {
    journal = discover(journal, id)
    assert.equal(acceptsKey(true, true, journal.shelf), false)
  }
  journal = discover(journal, 'train')
  assert.equal(acceptsKey(true, true, journal.shelf), true)
  assert.equal(acceptsKey(true, false, journal.shelf), false)
  assert.deepEqual(journal.ids, ['fox', 'gold', 'echo', 'train'])
})
