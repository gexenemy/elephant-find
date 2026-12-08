// The spines are painted into the room. Their tops slope slightly and their feet
// all meet the same board. Coordinates refer to the unscaled 1917 × 1080 painting.
const footY = 252
const spines = [
  [[1764, 179], [1768, 175], [1774, 173]],
  [[1774, 173], [1777, 172], [1791, 172]],
  [[1791, 168], [1805, 165], [1806, 166]],
  [[1806, 165], [1816, 163], [1823, 165]],
  [[1823, 172], [1837, 172]],
  [[1837, 175], [1841, 174], [1847, 176]],
  [[1847, 167], [1856, 166], [1865, 169]],
  [[1865, 171], [1879, 170], [1881, 170]],
  [[1881, 167], [1888, 162], [1899, 165]],
  [[1899, 172], [1917, 172]],
].map((top) => {
  const left = top[0][0]
  const right = top[top.length - 1][0]
  const silhouette = new Path2D()
  silhouette.moveTo(left, footY)
  for (const [x, y] of top) silhouette.lineTo(x, y)
  silhouette.lineTo(right, footY)
  silhouette.closePath()
  return { left, right, top, silhouette }
})

function spineAt(x, y) {
  if (y >= footY) return -1
  return spines.findIndex(({ left, right, top }) => {
    if (x < left || x >= right) return false
    for (let i = 1; i < top.length; i++) {
      const [x0, y0] = top[i - 1]
      const [x1, y1] = top[i]
      if (x <= x1) return y >= y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    }
    return false
  })
}

function ease(t) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

// Each spine leans, touches its neighbour, then rocks gently back onto both corners.
function rock(t) {
  if (t <= 0 || t >= 0.78) return 0
  if (t < 0.20) return ease(t / 0.20)
  if (t < 0.53) return 1 - 1.18 * ease((t - 0.20) / 0.33)
  return -0.18 * (1 - ease((t - 0.53) / 0.25))
}

export const bookDomino = {
  bounds: [1748, 155, 1917, footY],
  duration: 1.70,
  reducedDuration: 0.42,
  hit: (x, y) => spineAt(x, y) !== -1,
  start(x, y) {
    const first = spineAt(x, y)
    // At the end of the row the first book always nudges inward.
    const direction = first < spines.length / 2 ? 1 : -1
    const order = spines.map((_, i) => i)
    order.sort((a, b) => Math.abs(b - first) - Math.abs(a - first))
    return { first, direction, order }
  },
  draw(ctx, t, { first, direction, order }, background, reduced) {
    if (!background?.naturalWidth || first < 0) return
    const step = reduced ? 0 : 0.087
    const nudge = ease(t / 0.13) * (1 - ease((t - 0.16) / (reduced ? 0.23 : 0.45)))
    const angles = spines.map((_, i) => {
      if (reduced) return 0
      const distance = Math.abs(i - first)
      const side = i === first ? direction : Math.sign(i - first)
      return side * 0.115 * rock(t - 0.095 - distance * step)
    })
    if (!nudge && angles.every(a => a === 0)) return

    ctx.save()
    ctx.beginPath()
    ctx.rect(1748, 155, 1917 - 1748, footY - 155)
    ctx.clip()
    // Cover the baked-in silhouettes before shifting their ink. The wood directly
    // to the left supplies the backing visible in the narrow gaps during the wave.
    for (const [i, book] of spines.entries()) {
      if (angles[i] === 0 && !(i === first && nudge)) continue
      ctx.save()
      ctx.clip(book.silhouette)
      ctx.drawImage(background, 1748, 155, 14, footY - 155, book.left, 155, book.right - book.left, footY - 155)
      ctx.restore()
    }
    // The tapped spine sits slightly in front. Drawing outward neighbours first
    // lets the original leather edges overlap like tightly packed books.
    for (const i of order) {
      const book = spines[i]
      const pivot = angles[i] >= 0 ? book.right : book.left
      const press = i === first ? nudge : 0
      ctx.save()
      ctx.translate(pivot, footY)
      ctx.rotate(angles[i])
      ctx.scale(1 + 0.035 * press, 1 + (reduced ? 0.022 : 0.040) * press)
      ctx.translate(-pivot, -footY)
      ctx.clip(book.silhouette)
      ctx.drawImage(background, book.left, 155, book.right - book.left, footY - 155,
        book.left, 155, book.right - book.left, footY - 155)
      ctx.restore()
    }
    ctx.restore()
  },
}
