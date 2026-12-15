// L. Beckman, "В лесу родилась ёлочка", in C. The first five eighths
// belong to the player. Numbers are semitones relative to middle C.
const keys = new Map([
  ['Tree_Heart_Hang', 7], ['Tree_Star22_Hang', 16], ['Tree_Deer_Hang', 14],
])
const opening = [7, 16, 16, 14, 16]
const voices = {
  7: 'Ball14', 9: 'Ball19', 12: 'Star20', 14: 'FlakeToy',
  16: 'Ball23', 17: 'Ball2', 19: 'Ball15',
}
// The high G lasts three eighths. The other ornaments sing the reply
// without triggering their normal click actions.
const reply = [
  12, 7, 7,   7, 16, 16, 17, 14, 19, null, null,
  19, 9, 9, 17, 17, 16, 14, 12,   7, 16, 16, 14, 16, 12,
]
const accompaniment = { 0: 0, 4: 0, 6: -5, 8: -5, 12: -7, 16: 0, 20: -5, 24: 0 }

export function createTreeSong(bells, lights, onPlaying, onSecret) {
  const taps = []
  let start = 0, step = 0, index = 0, playing = false

  function press(name, now) {
    if (playing) return false
    const note = keys.get(name)
    if (taps.length && (note !== opening[taps.length] || now - taps.at(-1) > 2.4)) taps.length = 0
    if (note == null) return false
    if (note === opening[taps.length]) taps.push(now)
    bells.ring(note)
    lights.strike(name, now)
    if (taps.length === opening.length) {
      // Ignore one slow search or one very quick double tap. Never grade timing.
      const gaps = taps.slice(1).map((t, i) => t - taps[i]).sort((a, b) => a - b)
      step = Math.max(0.255, Math.min(0.36, (gaps[1] + gaps[2]) / 2))
      taps.length = 0
      start = now + step
      index = 0
      playing = true
      bells.answer(reply, accompaniment, step)
      onPlaying(true)
      onSecret?.('song')
    }
    return true
  }

  function update(now) {
    if (playing) {
      // Audio is already on the Web Audio clock. After a slow frame, skip
      // expired accents instead of playing a burst to catch up.
      while (index < reply.length && now >= start + step * index) {
        const at = start + step * index
        const note = reply[index++]
        if (note != null && now - at < step) {
          lights.strike('Tree_' + voices[note] + '_Hang', at, index === reply.length)
        }
      }
      if (now >= start + step * (reply.length - 1) + 1.25) {
        playing = false
        bells.stop()
        onPlaying(false)
      }
    }
    lights.update(now)
  }

  function resetInput() {
    taps.length = 0
  }

  function cancel() {
    resetInput()
    if (playing) onPlaying(false)
    playing = false
    bells.stop()
    lights.clear()
  }

  return { press, update, resetInput, cancel }
}
