// Each position is a separate card. A matched id accounts for both copies.
export function deal(ids, random = Math.random) {
  const deck = [...ids, ...ids]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const card = deck[i]
    deck[i] = deck[j]
    deck[j] = card
  }
  return { deck, open: [], matched: [], moves: 0 }
}

export function turn(round, index, canSkipMiss = false) {
  const { deck, open, matched, moves } = round
  const id = deck[index]
  if (id == null || open.includes(index) || matched.includes(id)) return round
  if (open.length === 2 && !canSkipMiss) return round
  // Starting a turn also covers the previous miss, which was already counted.
  if (open.length !== 1) return { ...round, open: [index] }
  if (deck[open[0]] === id) {
    return { deck, open: [], matched: [...matched, id], moves: moves + 1 }
  }
  return { ...round, open: [...open, index], moves: moves + 1 }
}

export function coverMiss(round) {
  return round.open.length === 2 ? { ...round, open: [] } : round
}
