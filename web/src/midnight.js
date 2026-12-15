// Seconds from the click. One clock for the hands, bells, tree and sky.
export const FIRST = 1.6
export const STEP = .8
export const SALVOS = [0, 2, 4, 6, 8, 10, 11]
export const DURATION = 13
const RETURN = 11.6

function ease(x) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

export function midnightTurns(kind, start, live, t, reduced) {
  if (reduced) return 0
  const turns = kind === 'hour' ? 1 : kind === 'minute' ? 2 : 3
  if (t <= FIRST) return start + (turns - start) * ease(t / (FIRST - .12))
  if (t < RETURN) return 0
  // Keep the destination continuous even if the live clock wraps through 12.
  const end = live + Math.round(start - live)
  return turns + (end - turns) * ease((t - RETURN) / (DURATION - RETURN))
}

export function lightHours(marks, t, reduced) {
  const fade = 1 - ease((t - RETURN) / (DURATION - RETURN))
  for (let i = 0; i < 12; i++) {
    const age = t - FIRST - ((i + 11) % 12) * STEP
    const wind = reduced ? 0 : t - i * .11
    const glint = ease(wind / .1) * (1 - ease((wind - .1) / .32))
    const strike = ease(age / .13) * (.52 + .78 * (1 - ease((age - .15) / .54)))
    marks[i] = Math.max(glint, strike) * fade
  }
}

// Keep the clock local to the room. No timers can fire behind the postcard.
export function createMidnight(sound, sky, toys, onPlaying) {
  let started = null
  function play(now) {
    if (started !== null) return false
    started = now
    sound.play()
    sky.fireworks?.(now)
    onPlaying(true)
    return true
  }

  function cancel() {
    if (started === null) return
    started = null
    sound.stop()
    sky.clearFireworks?.()
    toys.clear()
    onPlaying(false)
  }

  function update(now) {
    if (started === null) return null
    const t = Math.max(0, now - started)
    if (t >= DURATION) {
      cancel()
      return null
    }
    toys.update(t)
    return t
  }

  return { play, cancel, update, get active() { return started !== null } }
}
