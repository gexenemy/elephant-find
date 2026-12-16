export const RATE = 16000

// A damped resonator. Keep the attack soft on the glass notes, short on the latch.
export function ring(pcm, at, hz, level, decay, attack = .003) {
  if (hz >= RATE / 2) return
  const w = 2 * Math.PI * hz / RATE
  const r = Math.exp(-1 / (RATE * decay))
  const a = 2 * r * Math.cos(w), b = r * r
  const offset = Math.round(at * RATE)
  const length = Math.min(pcm.length - offset, Math.ceil(5 * RATE * decay))
  const ramp = RATE * attack
  let prev = -level * Math.sin(w) / r, value = 0
  for (let i = 0; i < length; i++) {
    pcm[offset + i] += i < ramp ? value * i / ramp : value
    const next = a * value - b * prev
    prev = value
    value = next
  }
}
