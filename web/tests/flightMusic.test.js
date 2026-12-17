import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createCardMusic } from '../src/cardMusic.js'

function setup(t) {
  const sources = [], levels = [], urls = []
  const ctx = {
    state: 'running', currentTime: 4, baseLatency: .01, outputLatency: .02,
    decodeAudioData: async data => data,
    createGain: () => ({
      gain: {
        cancelScheduledValues() {}, setValueAtTime() {},
        linearRampToValueAtTime(value, at) { this.fade = [value, at] },
      },
      connect() {}, disconnect() {},
    }),
    createBufferSource: () => ({
      connect(gain) { return this.gain = gain },
      start(at, offset) { this.offset = offset; sources.push(this) },
      stop(at) { this.stopped = at },
      disconnect() { this.closed = true },
    }),
    close: async () => {},
  }
  globalThis.window = { AudioContext: class { constructor() { return ctx } } }
  t.after(() => { delete globalThis.window })
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(url)
    return { ok: true, arrayBuffer: async () => ({ url }) }
  })
  const music = createCardMusic()
  return { ctx, sources, levels, urls, music, start: (elapsed = .02) => music.playFlight(on => levels.push(on), elapsed) }
}

test('flight music is optional, follows the paper clock and reuses the recording', async t => {
  const { sources, levels, urls, music, start } = setup(t)
  music.prepareReward()
  assert.ok(!urls.some(url => url.includes('flight')))
  music.prepareFlight()
  music.prepareFlight()
  assert.equal(start(), undefined)
  await setImmediate()
  assert.equal(sources.length, 0, 'late decode must not interrupt a static card')
  const stop = start()
  assert.equal(sources[0].offset, .05)
  sources[0].onended()
  stop()
  assert.ok(sources[0].closed)
  assert.equal(sources[0].stopped, undefined)
  assert.deepEqual(levels, [true, false])
  start()
  assert.equal(sources[0].buffer, sources[1].buffer)
  assert.equal(urls.filter(url => url === 'sounds/postcard-flight.mp3').length, 1)
})

test('interruption fades once, and a previous ending cannot lift the new music mix', async t => {
  const { sources, levels, music, start } = setup(t)
  music.prepareFlight()
  await setImmediate()
  const stop = start()
  stop()
  stop()
  assert.deepEqual(sources[0].gain.gain.fade, [0, 4.12])
  assert.equal(sources[0].stopped, 4.12)
  start()
  sources[0].onended()
  assert.deepEqual(levels, [true, false, true])
  sources[1].onended()
  assert.deepEqual(levels, [true, false, true, false])
})

test('suspended audio, stale starts and disposed recordings stay silent', async t => {
  const { sources, levels, ctx, music, start } = setup(t)
  music.prepareFlight()
  await setImmediate()
  start(.9)
  ctx.state = 'suspended'
  start()
  ctx.state = 'running'
  music.dispose()
  start()
  assert.deepEqual(levels, [])
  assert.deepEqual(sources, [])
})
