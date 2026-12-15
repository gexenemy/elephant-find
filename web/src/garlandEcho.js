// Four well-spaced bulbs along the lowest wire, from left to right.
export const ECHO_KEYS = [28, 31, 35, 42]
export const GOLD_SECONDS = 5.2
const pitches = [9, 12, 16, 19]
const STEP = 0.69
const WAIT = 12

// Called only after the scene pick. A real toy (including a hidden elephant)
// always wins over a nearby light. While playing, aim at the four larger jewels.
export function pickBulb(bulbs, x, y, scale, touch, playing) {
  const radius = playing ? Math.max(26, (touch ? 22 : 14) / scale)
    : Math.max(12, (touch ? 14 : 8) / scale)
  let distance = Math.min(playing ? 58 : 36, radius) ** 2
  let closest = null
  for (let i = 27; i < bulbs.length; i++) {
    if (playing && !ECHO_KEYS.includes(i)) continue
    const [bx, by] = bulbs[i]
    const d = (bx - x) ** 2 + (by - y) ** 2
    if (d < distance) {
      distance = d
      closest = i
    }
  }
  return closest
}

export function createGarlandEcho(bells, onPlaying, random = Math.random, onSecret) {
  const pattern = []
  let length, index, deadline
  const game = {
    phase: 'idle', at: 0, lit: null,
    get active() { return game.phase !== 'idle' },
    press, update, cancel,
  }

  function change(phase, now, duration, lit = null) {
    game.phase = phase
    game.at = now
    game.lit = lit
    deadline = now + duration
    game.redraw?.()
  }

  function press(bulb, now) {
    if (!game.active) {
      // Avoid consecutive repeats and a four-note ABAB guessing pattern.
      pattern.length = 0
      for (let i = 0; i < 4; i++) {
        const choices = ECHO_KEYS.filter(b => b !== pattern.at(-1) &&
          !(i === 3 && pattern[0] === pattern[2] && b === pattern[1]))
        pattern.push(choices[Math.floor(random() * choices.length)])
      }
      index = 0
      length = 2
      change('prepare', now, 0.72)
      onPlaying(true)
      bells.ring(4)
      return
    }
    if (game.phase !== 'listen' || !ECHO_KEYS.includes(bulb)) return
    if (now >= deadline) return cancel()
    // Suppress an accidental double click, but allow quick adjacent answers.
    if (bulb === game.lit && now - game.at < 0.24) return
    if (bulb !== pattern[index]) {
      index = 0
      change('retry', now, 1.05, bulb)
      bells.ring(-5)
      return
    }
    bells.ring(pitches[ECHO_KEYS.indexOf(bulb)])
    if (++index < length) {
      change('listen', now, WAIT, bulb)
    } else if (length < pattern.length) {
      length++
      index = 0
      change('correct', now, 1.05, bulb)
      bells.answer([16, 19], { 0: 0 }, 0.17)
    } else {
      change('gold', now, GOLD_SECONDS, bulb)
      onSecret?.('echo')
      bells.answer([12, 16, 19, 24, null, 19, 24], { 0: 0, 3: 7, 6: 0 }, 0.18)
    }
  }

  function update(now) {
    if (!game.active || now < deadline) return
    if (game.phase === 'gold' || game.phase === 'listen') return cancel()
    // Advance one note at a time, even if a frame was late. Each note must
    // actually be visible before the player is asked to repeat it.
    if (index < length) {
      const bulb = pattern[index++]
      change('show', now, STEP, bulb)
      bells.ring(pitches[ECHO_KEYS.indexOf(bulb)])
    } else {
      index = 0
      change('listen', now, WAIT)
    }
  }

  function cancel() {
    if (!game.active) return
    change('idle', 0, 0)
    bells.stop()
    onPlaying(false)
  }

  return game
}
