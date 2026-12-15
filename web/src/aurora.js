// Distances are in the 1917 × 1080 painting. Both orientations work, even
// on a narrow phone where the entire window may be only 30 CSS pixels wide.
const GAP_MS = 720
const BEND = 17
export const DURATION = 10
export const AURORA_SOUND = 'winter-aurora.mp3'

function ease(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

export function intensity(t) {
  return ease(t / 1.65) * ease((DURATION - t) / 2.2)
}

// Look for two distinct changes of direction across the stroke while the
// hand is travelling along it. A straight sweep or rubbing one spot fails.
function axis() {
  let first, previous, travel, sign, peak, peakAt, lastBend, bends
  return {
    reset(along, across) {
      first = previous = peakAt = along
      peak = across
      lastBend = null
      travel = sign = bends = 0
    },
    step(along, across) {
      travel += Math.abs(along - previous)
      previous = along
      const delta = across - peak
      if (sign && delta * sign > 0) {
        peak = across
        peakAt = along
      } else if (Math.abs(delta) >= BEND) {
        if (sign && (lastBend === null || Math.abs(peakAt - lastBend) >= 13)) {
          bends++
          lastBend = peakAt
        }
        sign = Math.sign(delta)
        peak = across
        peakAt = along
      }
      const span = Math.abs(along - first)
      return bends >= 2 && span >= 93 && span >= travel * .68
    },
  }
}

export function createWave() {
  const horizontal = axis(), vertical = axis()
  let last = -Infinity, x, y, length, triggered
  return {
    reset() { last = -Infinity },
    point(px, py, time) {
      // Ignore the short gap over a wooden divider, but never join separate strokes.
      if (time - last > GAP_MS) {
        horizontal.reset(px, py)
        vertical.reset(py, px)
        length = 0
        triggered = false
      } else {
        const step = Math.hypot(px - x, py - y)
        if (step < 2) return false
        if (triggered) {
          last = time
          x = px
          y = py
          return false
        }
        length += step
        const across = horizontal.step(px, py)
        const down = vertical.step(py, px)
        triggered = length >= 135 && (across || down)
      }
      x = px
      y = py
      last = time
      return triggered
    },
  }
}
