// Feet in painting pixels. The real gift hides the lower part of the
// second pose. The last one sits inside the bend in the train track.
const shelf = { x: 1872, y: 490, scale: .88, facing: 1 }
const places = [
  shelf,
  { x: 196, y: 659, scale: 1.14, facing: 1 },
  { x: 1072, y: 658, scale: 1.12, facing: -1 },
  { x: 733, y: 715, scale: .8, facing: 1 },
]
export const keyPosition = { x: 739, y: 701 }

// Keep the collectible in the same game session as the elephant cards.
// Commit each meeting on the press, so an intervening card cannot lose it.
export function createFoxJourney() {
  let step = -1
  let arrival = 0, departure = 0, call = -Infinity
  let previous = null

  function run(until) {
    if (step > 0) return
    step = 0
    arrival = until
    journey.redraw?.()
  }

  function hit(x, y, now, padding = 0) {
    if (step < 0 || now < arrival + .25) return false
    if (journey.hasKey) {
      const dx = x - keyPosition.x, dy = y - keyPosition.y
      return Math.abs(dx) <= 32 + padding && Math.abs(dy - .21 * dx) <= 16 + padding
    }
    const spot = places[step]
    const u = (x - spot.x) * spot.facing / spot.scale
    const v = (spot.y - y) / spot.scale
    const p = padding / spot.scale
    // Head, bib and tail. The gaps beside the ears still belong to the books.
    return ((u + 9) / (27 + p)) ** 2 + ((v - 43) / (25 + p)) ** 2 <= 1
      || ((u - 3) / (22 + p)) ** 2 + ((v - 16) / (19 + p)) ** 2 <= 1
      || ((u - 24) / (15 + p)) ** 2 + ((v - 19) / (19 + p)) ** 2 <= 1
  }

  function meet(now, runnerX) {
    if (runnerX != null) {
      if (step > 0) return
      step = 0
      previous = { ...shelf, x: Math.max(1807, Math.min(1875, runnerX)) }
    } else {
      if (step < 0 || journey.hasKey || now < arrival + .25) return
      previous = places[step]
    }
    const found = step
    step++
    departure = now
    arrival = now + (journey.hasKey ? .4 : .84)
    call = -Infinity
    journey.redraw?.()
    return found
  }

  // Calling from the books again makes the same fox stir in its hiding place.
  function rustle(now) {
    if (step < 1 || now < arrival + 1 || now - call < 1.1) return false
    call = now
    journey.redraw?.()
    return true
  }

  function view(now) {
    if (step < 0) return null
    if (now < arrival && !previous) return { wait: arrival - now }
    const leaving = previous && now < departure + .84
    return {
      spot: leaving ? previous : places[step],
      direction: journey.hasKey ? 0 : step === 2 ? 1 : -1,
      farewell: leaving ? now - departure : null,
      age: now - arrival,
      call: now - call,
      key: journey.hasKey && now >= arrival ? keyPosition : null,
    }
  }

  function settle(now) {
    if (step < 0) return
    previous = null
    arrival = now - 2
    call = -Infinity
  }

  const journey = {
    run, hit, meet, rustle, view, settle, redraw: null,
    get step() { return step },
    get hasKey() { return step === places.length },
    get traveling() { return step >= 0 && step < places.length },
  }
  return journey
}
