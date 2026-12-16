import test from 'node:test'
import assert from 'node:assert/strict'
import { createPostcardBell } from '../src/postcardBell.js'

function setup() {
  const notes = []
  const ctx = {
    state: 'running', currentTime: 3, baseLatency: .01, outputLatency: .02,
    createBuffer(channels, frames, rate) {
      const pcm = new Float32Array(frames)
      return { duration: frames / rate, getChannelData: () => pcm }
    },
    createGain: () => ({
      gain: { setTargetAtTime(value) { this.target = value } },
      connect() {}, disconnect() { this.closed = true },
    }),
    createBufferSource: () => ({
      context: ctx, playbackRate: {},
      connect(gain) { return this.gain = gain },
      start(time) { this.at = time; notes.push(this) },
      stop(time) { this.stopAt = time },
      disconnect() { this.closed = true },
    }),
  }
  return { ctx, notes, bell: createPostcardBell(() => ctx) }
}

test('postcard bell follows the swing clock with a softer falling answer', () => {
  const { ctx, notes, bell } = setup()
  bell.play(2.05, .016)
  assert.equal(notes.length, 2)
  const [first, second] = notes
  for (const [voice, offset] of [[first, .41], [second, 1.066]]) {
    const heard = voice.at - ctx.currentTime + .016 + ctx.baseLatency + ctx.outputLatency
    assert.ok(Math.abs(heard - offset) < 1e-6)
  }
  assert.equal(first.buffer, second.buffer)
  assert.ok(first.playbackRate.value > second.playbackRate.value)
  assert.ok(first.gain.gain.value > second.gain.gain.value)
  const pcm = first.buffer.getChannelData(0)
  const peak = pcm.reduce((v, x) => Math.max(v, Math.abs(x)), 0) * first.gain.gain.value
  assert.ok(peak > .01 && peak < .06)
  assert.equal(Math.abs(pcm[0]) + Math.abs(pcm.at(-1)), 0)
  for (const note of notes) note.onended()
  bell.stop()
  assert.ok(notes.every(n => n.closed && n.gain.closed && n.stopAt === undefined))
})

test('closing mid-swing fades the sounding note and cancels the queued one', () => {
  const { ctx, notes, bell } = setup()
  bell.play(2.05, 0)
  ctx.currentTime += .55
  bell.stop()
  assert.equal(notes[0].gain.gain.target, 0)
  assert.equal(notes[0].stopAt, ctx.currentTime + .03)
  assert.equal(notes[1].stopAt, ctx.currentTime)
  bell.play(2.05, 0)
  assert.equal(notes[0].buffer, notes[2].buffer)
  notes[0].onended()
  bell.stop()
  assert.ok(notes.slice(2).every(n => n.stopAt === ctx.currentTime))
})

test('suspended audio and missed strikes are silent, faster swings stay in sync', () => {
  const { ctx, notes, bell } = setup()
  createPostcardBell(() => null).play(2.05, 0)
  ctx.state = 'suspended'
  bell.play(2.05, 0)
  ctx.state = 'running'
  bell.play(2.05, 1.5)
  assert.equal(notes.length, 0)
  bell.play(1, .3)
  assert.equal(notes.length, 1)
  assert.ok(Math.abs(notes[0].at - ctx.currentTime - .19) < 1e-6)
})
