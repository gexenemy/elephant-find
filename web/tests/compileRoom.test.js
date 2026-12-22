import test from 'node:test'
import assert from 'node:assert/strict'
import { compileRoom } from '../src/compileRoom.js'

function fixture(t) {
  const timers = new Set()
  t.mock.method(globalThis, 'setTimeout', fn => { timers.add(fn); return fn })
  t.mock.method(globalThis, 'clearTimeout', fn => timers.delete(fn))
  const objects = Array.from({ length: 10 }, (_, variant) => ({ isMesh: true, variant }))
  objects.push({ ...objects.at(-1), visible: false }, { isLight: true })
  const camera = {}
  const scene = { traverse: visit => objects.forEach(visit) }
  const batches = [], programs = [], visited = []
  const renderer = {
    info: { programs },
    extensions: { has: name => name === 'KHR_parallel_shader_compile' },
    getContext: () => ({ flush() {} }),
    compileAsync(view, eye, target) {
      assert.equal(eye, camera)
      assert.equal(target, scene)
      view.traverseVisible(() => assert.fail('would duplicate scene lights'))
      view.traverse(object => {
        visited.push(object)
        if (!programs.includes(object.variant)) programs.push(object.variant)
      })
      const job = Promise.withResolvers()
      batches.push(job)
      return job.promise
    },
  }
  let stopped = false
  return {
    renderer, scene, camera, timers, objects, batches, visited,
    start: () => compileRoom(renderer, scene, camera, () => stopped),
    stop: () => { stopped = true },
  }
}

const tick = () => new Promise(resolve => setImmediate(resolve))

test('slow batches may overlap but all must finish before the room opens', async t => {
  const f = fixture(t)
  let done = false
  const room = f.start().then(() => { done = true })
  assert.equal(f.batches.length, 1)
  assert.equal(f.renderer.info.programs.length, 5)
  assert.equal(f.visited.length, 6) // two objects share one program
  const [wake] = f.timers
  wake()
  await tick()
  assert.equal(f.batches.length, 2)
  f.batches[1].resolve()
  await tick()
  assert.equal(done, false)
  f.batches[0].resolve()
  await room
  assert.deepEqual(f.visited, f.objects.filter(o => o.isMesh).reverse())
  assert.equal(f.timers.size, 0)
})

test('fast compilation advances without waiting for a timer', async t => {
  const f = fixture(t)
  // Include a final partial batch after the two full batches.
  f.objects.unshift({ isSprite: true, variant: 10 })
  const room = f.start()
  f.batches[0].resolve()
  await tick()
  assert.equal(f.timers.size, 1)
  f.batches[1].resolve()
  await tick()
  assert.equal(f.timers.size, 0)
  assert.equal(f.renderer.info.programs.length, 11)
  f.batches[2].resolve()
  await room
})

test('cleanup stops new work and releases the timer', async t => {
  const f = fixture(t)
  const room = f.start()
  f.stop()
  f.batches[0].resolve()
  await room
  assert.equal(f.batches.length, 1)
  assert.equal(f.timers.size, 0)
})

test('compilation errors reach the existing fallback', async t => {
  const f = fixture(t)
  const room = f.start()
  f.batches[0].reject(new Error('compile error'))
  await assert.rejects(room, /compile error/)
  assert.equal(f.batches.length, 1)
  assert.equal(f.timers.size, 0)
})

test('the original path handles renderers without parallel compilation', async t => {
  const f = fixture(t)
  f.renderer.extensions.has = () => false
  const compile = t.mock.fn()
  f.renderer.compileAsync = compile
  await f.start()
  assert.deepEqual(compile.mock.calls[0].arguments, [f.scene, f.camera])
  assert.equal(f.timers.size, 0)
})
