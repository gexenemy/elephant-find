// Only completed, distinct room secrets count. The fox supplies the key separately.
export function recordSecret(found, name) {
  if (found.length >= 2 || found.includes(name)) return found
  return [...found, name]
}

export function acceptsKey(allFound, pairsWon, secrets) {
  return allFound && pairsWon && secrets.length >= 2
}

// Six spines between the clock and the edge of the painting.
export const shelf = { x: 1787, y: 274, width: 94, height: 96 }
export const revealTime = 1.65
export function onShelf(x, y) {
  return x >= shelf.x && x < shelf.x + shelf.width &&
    y >= shelf.y && y < shelf.y + shelf.height
}
