import { MathUtils, Quaternion } from 'three'

// These repeatable clips begin in the authored pose but decay to a neutral
// rotation or scale. The mixer holds that last key until the next click.
const restTracks = new Map([
  ['Ball2Hop', 'Tree_Ball2_Hang.quaternion'],
  ['Ball26Shiver', 'Tree_Ball26_Hang.quaternion'],
  ['Diamond25Sway', 'Tree_Diamond25_Hang.quaternion'],
  ['DropSwing', 'Tree_Drop_Hang.quaternion'],
  ['FlakeToySwing', 'Tree_FlakeToy_Hang.quaternion'],
  ['SnowToySwing', 'Tree_SnowToy_Hang.quaternion'],
  ['Star22Pulse', 'Tree_Star22.scale'],
])

export function closeOrnamentLoops(clips) {
  for (const clip of clips) {
    const name = restTracks.get(clip.name)
    if (!name) continue
    const track = clip.tracks.find(t => t.name === name)
    if (!track) continue
    const { times, values } = track
    const size = track.getValueSize()
    if (size !== 4 && size !== 3) continue
    const last = values.length - size
    const first = values.subarray(0, size)
    if (first.every((v, j) => v === values[last + j])) continue

    // Copy only the affected values. GLTFLoader can share accessor arrays.
    // Ease in the residual over the whole motion, with zero speed at both
    // ends, so the final frame doesn't snap and additive swings stay intact.
    const fixed = values.slice()
    const delta = size === 4 && new Quaternion().fromArray(first)
      .multiply(new Quaternion().fromArray(values, last).invert()).normalize()
    const q = new Quaternion()
    const correction = new Quaternion()
    for (let i = 1; i < times.length - 1; i++) {
      const weight = MathUtils.smoothstep(times[i], times[0], times[times.length - 1])
      const at = i * size
      if (delta) {
        correction.identity().slerp(delta, weight)
        q.fromArray(values, at).premultiply(correction).normalize().toArray(fixed, at)
      } else {
        for (let j = 0; j < size; j++) fixed[at + j] += weight * (first[j] - values[last + j])
      }
    }
    fixed.set(first, last)
    track.values = fixed
  }
}
