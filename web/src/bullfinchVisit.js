// All three layers use the same rAF time, in milliseconds, even after a resize.
export const LAND = 2.12
export const LEAVE = 5.85
export const HOME = 7.48
export const END = HOME + .27 // Last glints on the picture fade out.

export function ease(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

export function createInvitations() {
  let count = 0
  return {
    visit: null,
    invite(start, reduced) {
      if (this.visit || ++count < 3) return null
      count = 0
      this.visit = { start, reduced, answered: false }
      return this.visit
    },
    clear() {
      count = 0
      this.visit = null
    },
  }
}

// The distant answer is a single note group, never replayed after a stalled frame.
export function shouldSing(visit, t) {
  if (visit.answered || t < LAND + .2 || t > LAND + .45) return false
  visit.answered = true
  return true
}

export function birdLook(visit, now) {
  if (!visit || visit.reduced) return 0
  const t = (now - visit.start) / 1000
  if (t <= 1.24 || t >= 7.4) return 0
  const lift = ease((t - 1.24) / .86) * (1 - ease((t - LEAVE - .32) / 1.23))
  const nod = Math.sin(Math.PI * ease((t - 3.42) / .95))
  return lift * (1 - .11 * nod)
}
