// Only the previous phrase gives way. The new find and score chimes keep their attacks.
export const FIND_OVERLAP_MS = 1100

export function softenTail(param, now, elapsed = 0) {
  const level = param.value
  // A click during audio warm-up can arrive before the first sound has decoded.
  const cut = 11 * Math.min(elapsed / 0.064, 1)
    + 6 * Math.min(Math.max(0, elapsed - 0.064) / 0.206, 1)
  param.setValueAtTime(level * 10 ** (-cut / 20), now)
  if (elapsed < 0.064) param.exponentialRampToValueAtTime(level * 10 ** (-11 / 20), now + 0.064 - elapsed)
  if (elapsed < 0.27) param.exponentialRampToValueAtTime(level * 10 ** (-17 / 20), now + 0.27 - elapsed)
}
