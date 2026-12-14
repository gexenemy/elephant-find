import test from 'node:test'
import assert from 'node:assert/strict'
import { startRenderProbe } from '../src/renderQuality.js'

// Keep the GPU results pending until the test explicitly advances the clock.
function fixture(t, samples = Array(7).fill(400_000)) {
  const frames = new Set(), live = new Set(), limits = [], copies = []
  const window = Object.assign(new EventTarget(), { innerWidth: 2560, innerHeight: 1440, devicePixelRatio: 1 })
  const document = Object.assign(new EventTarget(), { hidden: false })
  const requestAnimationFrame = fn => { frames.add(fn); return fn }
  const cancelAnimationFrame = fn => frames.delete(fn)
  let now = 0, active = null, next = 0
  for (const [key, value] of Object.entries({ window, document, requestAnimationFrame, cancelAnimationFrame })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key)
    globalThis[key] = value
    t.after(() => saved ? Object.defineProperty(globalThis, key, saved) : delete globalThis[key])
  }
  t.mock.method(performance, 'now', () => now)
  const old = { read: {}, draw: {}, buffer: {} }
  const bindings = { ...old }
  const create = (item = {}) => { live.add(item); return item }
  const remove = item => live.delete(item)
  const gl = {
    canvas: Object.assign(new EventTarget(), { isConnected: true }),
    drawingBufferWidth: 2560, drawingBufferHeight: 1440, available: false,
    READ_FRAMEBUFFER: 1, DRAW_FRAMEBUFFER: 2, FRAMEBUFFER: 3, FRAMEBUFFER_COMPLETE: 4,
    READ_FRAMEBUFFER_BINDING: 'read', DRAW_FRAMEBUFFER_BINDING: 'draw', RENDERBUFFER_BINDING: 'buffer',
    QUERY_RESULT_AVAILABLE: 5, QUERY_RESULT: 6,
    isContextLost: () => false,
    getExtension: () => ({ TIME_ELAPSED_EXT: 7, GPU_DISJOINT_EXT: 'disjoint' }),
    getParameter: key => key === 'disjoint' ? gl.disjoint : bindings[key],
    createFramebuffer: create, createRenderbuffer: create, deleteFramebuffer: remove, deleteRenderbuffer: remove,
    bindFramebuffer(target, obj) {
      if (target !== gl.DRAW_FRAMEBUFFER) bindings.read = obj
      if (target !== gl.READ_FRAMEBUFFER) bindings.draw = obj
    },
    bindRenderbuffer(target, obj) { bindings.buffer = obj },
    renderbufferStorage() {}, framebufferRenderbuffer() {}, clearBufferfv() {},
    checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE,
    blitFramebuffer() { copies.push(active) },
    getQuery: () => active, createQuery: () => create({ ns: samples[next++] }), deleteQuery: remove,
    beginQuery(target, q) { active = q },
    endQuery() { active = null },
    getQueryParameter: (q, key) => key === gl.QUERY_RESULT_AVAILABLE ? gl.available : q.ns,
  }
  const start = () => startRenderProbe(gl, limit => limits.push(limit))
  const tick = (ms = 16) => {
    now += ms
    const queue = [...frames]
    frames.clear()
    for (const callback of queue) callback(now)
  }
  function check(expected = []) {
    assert.deepEqual(limits, expected)
    assert.equal(active, null)
    for (const key of Object.keys(old)) assert.equal(bindings[key], old[key], key)
    assert.equal(live.size, 0)
    assert.equal(frames.size, 0)
  }
  return { gl, start, tick, check, limits, copies }
}

for (const [name, width, microseconds, expected] of [
  ['five slow samples including the 390 µs boundary', 2560, [390, 95, 490, 400, 390, 90, 410], [1920]],
  ['four slow samples and one at 300 µs', 2560, [390, 95, 490, 400, 300, 90, 410], [2240]],
  ['four slow samples select native resolution', 2560, [390, 95, 490, 400, 299, 90, 410], [Infinity]],
  ['remember a 2240 cap for later growth above 2080', 2080, Array(7).fill(330), [2240]],
]) {
  test(name, t => {
    const f = fixture(t, microseconds.map(us => us * 1000))
    f.gl.drawingBufferWidth = width
    f.start()
    f.tick()
    assert.deepEqual(f.limits, [])
    assert.equal(f.copies.length, 32)
    assert.equal(new Set(f.copies).size, 8)
    assert.deepEqual(f.copies.slice(0, 4), Array(4).fill(null))
    f.gl.available = true
    f.tick()
    f.check(expected)
  })
}

for (const [name, setup] of [
  ['Full HD', gl => { gl.drawingBufferWidth = 1920 }],
  ['missing GPU timer', gl => { gl.getExtension = () => null }],
  ['timer already in use', gl => { gl.getQuery = () => ({}) }],
]) {
  test('skip measurement for ' + name, t => {
    const f = fixture(t)
    setup(f.gl)
    f.start()
    f.tick()
    assert.equal(f.copies.length, 0)
    f.check()
  })
}

for (const [name, interrupt] of [
  ['canvas resize', f => { f.gl.drawingBufferHeight-- }],
  ['window resize', () => window.dispatchEvent(new Event('resize'))],
  ['DPR change', () => { window.devicePixelRatio = 2 }],
  ['context loss', f => { f.gl.isContextLost = () => true }],
  ['disjoint GPU clock', f => { f.gl.disjoint = true }],
  ['query exception', f => { f.gl.getQueryParameter = () => { throw Error('missing query') } }],
  ['hidden document', () => { document.hidden = true }],
  ['timeout', f => f.tick(2201)],
  ['warm scene', () => window.dispatchEvent(new CustomEvent('finder:progress', { detail: { stage: 'warm', k: 1, n: 1 } }))],
  ['cleanup', (f, cancel) => { cancel(); cancel() }],
]) {
  test('discard pending results on ' + name, t => {
    const f = fixture(t)
    const cancel = f.start()
    f.tick()
    interrupt(f, cancel)
    f.gl.available = true
    f.tick()
    f.check()
  })
}

test('failing to allocate a query preserves bindings and discards all results', t => {
  const f = fixture(t)
  f.gl.createQuery = () => null
  f.start()
  f.tick()
  f.check()
})

test('one invalid timing prevents using the other six', t => {
  const f = fixture(t, [0, ...Array(6).fill(400_000)])
  f.start()
  f.tick()
  f.gl.available = true
  f.tick()
  f.check()
})

test('a small initial window can be measured after expansion to 4K', t => {
  const f = fixture(t)
  f.gl.drawingBufferWidth = 1280
  f.start()
  f.tick()
  assert.equal(f.copies.length, 0)
  f.gl.drawingBufferWidth = 3840
  f.gl.drawingBufferHeight = 2160
  f.gl.available = true
  f.start()
  f.tick()
  f.check([1920])
})
