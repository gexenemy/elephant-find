import test from 'node:test'
import assert from 'node:assert/strict'
import { holdFish, overCat } from '../src/fishGesture.js'

// 1280 CSS pixels wide, centered with gutters and cropped below the sill.
function grab(t, pointerType = 'mouse') {
  const canvas = new EventTarget()
  canvas.dataset = {}
  const previous = globalThis.window
  globalThis.window = new EventTarget()
  t.after(() => {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  })
  const log = []
  const pos = (x, y, pointerId = 9) => ({ pointerId, clientX: 70 + x / 1.5, clientY: 28 + y / 1.5, pointerType })
  const send = (type, x, y, id) => canvas.dispatchEvent(Object.assign(new Event(type), pos(x, y, id)))
  canvas.getBoundingClientRect = () => ({ left: 70, top: 28, width: 1280, height: 610 })
  canvas.setPointerCapture = id => { canvas.captured = id }
  canvas.hasPointerCapture = id => id === canvas.captured
  canvas.releasePointerCapture = id => {
    canvas.captured = null
    send('lostpointercapture', 0, 0, id)
  }
  const release = holdFish(canvas, pos(1770, 670), {
    move: (x, y, near) => log.push([Math.round(x), Math.round(y), near]),
    drop: near => log.push(near ? 'feed' : 'return'),
    click: () => log.push('flop'),
    cancel() { release(); log.push('cancel') },
  })
  return { canvas, log, send }
}

test('a short tap on the dish still plays the original trick exactly once', t => {
  const { canvas, log, send } = grab(t)
  send('pointermove', 1766, 669)
  send('pointerup', 1768, 670)
  send('pointerup', 100, 500)
  assert.deepEqual(log, ['flop'])
  assert.equal(canvas.captured, null)
})

test('touch tolerates jitter, ignores a second finger and follows the release position', t => {
  const { canvas, log, send } = grab(t, 'touch')
  send('pointermove', 1758, 670)
  send('pointerup', 100, 500, 10)
  assert.deepEqual(log, [])
  send('pointermove', 480, 430)
  assert.equal(canvas.dataset.carryingFish, 'drag')
  send('pointerup', 108, 500)
  assert.deepEqual(log, [[480, 430, false], [108, 500, true], 'feed'])
  assert.deepEqual(canvas.dataset, {})
})

test('crossing the cat without releasing and coming back to the plate is a miss', t => {
  const { canvas, log, send } = grab(t)
  send('pointermove', 88, 492)
  assert.equal(canvas.dataset.carryingFish, 'near')
  send('pointerup', 1770, 670)
  assert.deepEqual(log, [[88, 492, true], [1770, 670, false], 'return'])
})

for (const type of ['lostpointercapture', 'pointercancel', 'resize']) {
  test(type + ' releases the gesture without feeding or starting the plate animation', t => {
    const { canvas, log, send } = grab(t)
    send('pointermove', 102, 505)
    if (type === 'resize') window.dispatchEvent(new Event(type))
    else send(type, 102, 505)
    send('pointerup', 102, 505)
    assert.deepEqual(log, [[102, 505, true], 'cancel'])
    assert.equal(canvas.captured, null)
    assert.deepEqual(canvas.dataset, {})
  })
}

test('drop area covers the head and tail, keeps the glass and neighbouring ornaments clear', () => {
  for (const [x, y] of [[85, 480], [103, 502], [172, 532]]) assert(overCat(x, y, false))
  for (const [x, y] of [[105, 400], [256, 511], [140, 591]]) assert(!overCat(x, y, true))
})
