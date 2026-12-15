import { BOX, PANES } from './windowGlass.js'
import { makeFrostBranch, drawFrostBranch } from './frostBranch.js'

const SPACING = 18 // painting pixels between crystals in a moving stroke
const HOLD_MS = 640
const MELT_MS = 1250
const PANE_PATHS = PANES.map(corners => {
  const path = new Path2D()
  path.moveTo(...corners[0])
  for (const point of corners.slice(1)) path.lineTo(...point)
  path.closePath()
  return path
})
const CENTERS = PANES.map(corners => corners.reduce(([x, y], p) => [x + p[0] / 4, y + p[1] / 4], [0, 0]))

export function createFrostTrail(canvas) {
  const ctx = canvas.getContext('2d')
  const blooms = []
  let contact = null
  let resting = null
  let sequence = 0

  function lift(now) {
    const hadContact = contact !== null
    if (contact) contact.released = now
    contact = null
    resting = null
    return hadContact
  }

  function plant(x, y, pane, heading, moving, now) {
    lift(now)
    // On a return stroke, keep crystals which are still frozen in the glass.
    const existing = blooms.find(b => b.pane === pane && now - b.released < HOLD_MS &&
      Math.hypot(x - b.x, y - b.y) < 6)
    if (existing) {
      existing.released = Infinity
      contact = existing
      return
    }

    sequence++
    const [cx, cy] = CENTERS[pane]
    // Where a finger touches a pane edge, let the plume open toward available glass.
    const angle = Math.atan2(Math.sin(heading) + (cy - y) * 0.021,
      Math.cos(heading) + (cx - x) * 0.036)
    const variation = Math.sin(sequence * 2.4)
    const reach = (moving ? 24 : 36) + 4 * variation
    contact = {
      x, y, pane, born: now, released: Infinity, growMs: 440 + reach * 9,
      branch: makeFrostBranch(sequence * 7919, angle + 0.22 * variation, reach),
    }
    if (blooms.length >= 36) blooms.shift()
    blooms.push(contact)
  }

  function touch(x, y, pane, now) {
    if (!contact || pane !== contact.pane) {
      plant(x, y, pane, -2.25, false, now)
      return
    }
    const dx = x - contact.x, dy = y - contact.y
    const distance = Math.hypot(dx, dy)
    const heading = Math.atan2(-dy, -dx)
    if (distance < SPACING) {
      // When the hand stops between two trail samples, grow at the exact fingertip.
      resting = distance > 6 ? { x, y, pane, heading, due: now + 140 } : null
      return
    }
    const startX = contact.x, startY = contact.y
    const count = Math.round(distance / SPACING)
    for (let i = 1; i <= count; i++) {
      plant(startX + dx * i / count, startY + dy * i / count, pane, heading, true, now)
    }
  }

  function draw(now) {
    if (resting && now >= resting.due) {
      plant(resting.x, resting.y, resting.pane, resting.heading, false, now)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const sx = canvas.width / (BOX.x1 - BOX.x0), sy = canvas.height / (BOX.y1 - BOX.y0)
    ctx.setTransform(sx, 0, 0, sy, -BOX.x0 * sx, -BOX.y0 * sy)
    let animating = !!resting
    for (let i = 0; i < blooms.length;) {
      const b = blooms[i]
      const meltAt = Math.max(b.released + HOLD_MS, b.born + b.growMs)
      const melt = Math.max(0, (now - meltAt) / MELT_MS)
      if (melt >= 1) {
        blooms.splice(i, 1)
        continue
      }
      const growth = Math.min(1, Math.max(0, (now - b.born) / b.growMs))
      ctx.save()
      ctx.clip(PANE_PATHS[b.pane])
      ctx.translate(b.x, b.y)
      ctx.globalAlpha = 1 - melt * melt * (3 - 2 * melt)
      drawFrostBranch(ctx, b.branch, growth)
      ctx.restore()
      if (growth < 1 || b !== contact) animating = true
      i++
    }
    return animating
  }

  function clear() {
    blooms.length = 0
    lift(0)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
  // Keep the other panes intact when the cat puts its paw against the glass.
  function clearPane(pane) {
    const before = blooms.length
    for (let i = before - 1; i >= 0; i--) {
      if (blooms[i].pane === pane) blooms.splice(i, 1)
    }
    return blooms.length !== before
  }
  return { touch, lift, draw, clear, clearPane }
}
