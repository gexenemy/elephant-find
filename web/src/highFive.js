// Times in seconds, positions in the original window painting.
export const PRINTS = [
  [65, 442, -0.21], [89, 408, 0.38], [79, 373, 0.2],
  [133, 328, 0.58], [155, 296, 0.15], [139, 262, -0.28],
]
export const LAST = PRINTS.length - 1
export const STEP = 0.28
export const FIRST_AT = 0.42
export const LAST_AT = FIRST_AT + LAST * STEP
export const HOLD = 2.45
export const CONTACT = 0.24
export const REPLY_DURATION = 3.65
export const HIGH_FIVE_SOUND = 'cat-high-five.mp3'

// One invitation per actual cat animation. The pointer and the canvas share a clock.
export function createPawTrail(reduced, onSecret) {
  const [x, y] = PRINTS[LAST]
  return {
    reduced,
    start: -Infinity,
    reply: null,
    hovering: false,
    sounded: false,
    begin(now) {
      this.start = now
      this.reply = null
      this.hovering = this.sounded = false
    },
    active(now) {
      return this.reply === null ? now - this.start < LAST_AT + HOLD : now - this.reply < REPLY_DURATION
    },
    aim(px, py, now, press = false) {
      if (!this.active(now)) return false
      const age = now - this.start
      const near = Math.hypot(px - x, py - y) <= (press ? 22 : 16)
      if (!press) this.hovering = near
      if (!near) return false
      if (this.reply !== null) return true
      if (age >= LAST_AT) {
        this.reply = now
        onSecret?.('highFive')
        return true
      }
      // An early hover can wait for the print. A tap must actually touch it.
      return !press && age >= FIRST_AT && age < LAST_AT
    },
    advance(now) {
      if (this.hovering && this.reply === null &&
          now - this.start >= LAST_AT + 0.13 && now - this.start < LAST_AT + HOLD) {
        this.reply = now
        onSecret?.('highFive')
      }
      if (this.reply === null) return false
      const sinceContact = now - this.reply - (reduced ? 0 : CONTACT)
      if (this.sounded || sinceContact < 0 || sinceContact > 0.15) return false
      this.sounded = true
      return true
    },
  }
}
