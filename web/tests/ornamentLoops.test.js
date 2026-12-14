import test from 'node:test'
import assert from 'node:assert/strict'
import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three'
import { closeOrnamentLoops } from '../src/ornamentLoops.js'

const rotation = angle => [0, 0, Math.sin(angle / 2), Math.cos(angle / 2)]

test('a swing keeps its opening pose, eases the correction and closes exactly', () => {
  const q = new QuaternionKeyframeTrack('Tree_Ball2_Hang.quaternion', [0, 1, 2],
    [...rotation(-0.06), ...rotation(0.1), ...rotation(0)])
  const hop = new VectorKeyframeTrack('Tree_Ball2_Hang.position', [0, 1], [1, 2, 3, 1, 3, 3])
  const clips = [new AnimationClip('Ball2Hop', -1, [q, hop])]
  const original = q.values
  const translation = hop.values
  closeOrnamentLoops(clips)
  assert.deepEqual(q.values.slice(0, 4), original.slice(0, 4))
  assert.deepEqual(q.values.slice(-4), original.slice(0, 4))
  assert.deepEqual(q.values.slice(4, 8), new Float32Array(rotation(0.07)))
  assert.equal(hop.values, translation)
  assert.deepEqual(original.slice(-4), new Float32Array(rotation(0)))
  const corrected = q.values
  closeOrnamentLoops(clips)
  assert.equal(q.values, corrected)
})

test('star scale uses elapsed time even when the first key is offset', () => {
  const pulse = new VectorKeyframeTrack('Tree_Star22.scale', [1, 2, 5],
    [1.125, 1.125, 1.125, 1.25, 1.25, 1.25, 1, 1, 1])
  closeOrnamentLoops([new AnimationClip('Star22Pulse', -1, [pulse])])
  assert.deepEqual(pulse.values.slice(-3), pulse.values.slice(0, 3))
  assert.equal(pulse.values[3], 1.25 + 0.125 * 0.15625)
})

test('unrelated clips and already closed tracks retain their original buffers', () => {
  const track = new QuaternionKeyframeTrack('Tree_Drop_Hang.quaternion', [0, 1],
    [...rotation(0.05), ...rotation(0)])
  const closed = new QuaternionKeyframeTrack('Tree_Drop_Hang.quaternion', [0, 1],
    [...rotation(0.05), ...rotation(0.05)])
  const a = track.values, b = closed.values
  closeOrnamentLoops([
    new AnimationClip('Other', -1, [track]),
    new AnimationClip('DropSwing', -1, [closed]),
  ])
  assert.equal(track.values, a)
  assert.equal(closed.values, b)
})
