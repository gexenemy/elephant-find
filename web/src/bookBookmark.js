// Book edges measured on the painted middle shelf of the 1917 × 1080 room.
// The ribbon slips out between the pages at the foot of the selected binding.
const edges = [1764, 1787, 1803, 1818, 1832, 1846, 1863, 1881, 1898, 1915]
const tops = [296, 288, 295, 289, 300, 292, 289, 283, 292]
const shelfTop = 370
const duration = 2.8
const reducedDuration = 1.2

function bookAt(x, y) {
  return tops.findIndex((top, i) => x >= edges[i] && x < edges[i + 1] && y >= top && y < shelfTop)
}

function smooth(x) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

function drawTassel(ctx, x, y, angle) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)

  // The binding cinch is narrower than the loose, slightly uneven ends of the silk.
  const silk = ctx.createLinearGradient(-4.3, 0, 4.3, 0)
  silk.addColorStop(0, '#946039')
  silk.addColorStop(0.27, '#dc9f51')
  silk.addColorStop(0.48, '#efbc70')
  silk.addColorStop(0.8, '#b57c40')
  silk.addColorStop(1, '#81532e')
  ctx.fillStyle = silk
  ctx.beginPath()
  ctx.moveTo(-1.6, 2.6)
  ctx.bezierCurveTo(-3.1, 5.7, -3.4, 9.0, -4.5, 11.6)
  ctx.quadraticCurveTo(-3.6, 12.0, -2.7, 11.6)
  ctx.lineTo(-2.2, 12.8)
  ctx.lineTo(-1.3, 12.1)
  ctx.quadraticCurveTo(0.1, 13.8, 0.9, 12.6)
  ctx.lineTo(1.7, 13.0)
  ctx.lineTo(2.2, 11.9)
  ctx.quadraticCurveTo(3.2, 12.5, 4.3, 11.1)
  ctx.quadraticCurveTo(2.2, 6.7, 1.6, 2.6)
  ctx.closePath()
  ctx.fill()

  ctx.lineWidth = 0.55
  ctx.lineCap = 'round'
  for (const strand of [-1.4, 0, 1.5]) {
    ctx.strokeStyle = strand < 0 ? '#f5cb86' : '#9d6c39'
    ctx.beginPath()
    ctx.moveTo(strand * 0.47, 4.0)
    ctx.quadraticCurveTo(strand * 0.9, 7.3, strand * 1.8 - 0.25, 11.2)
    ctx.stroke()
  }
  ctx.fillStyle = '#795130'
  ctx.beginPath()
  ctx.ellipse(0, 1.0, 2.45, 2.15, 0, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = silk
  ctx.beginPath()
  ctx.ellipse(-0.2, 0.5, 2.2, 1.9, -0.18, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = '#d7a15b'
  ctx.fillRect(-1.9, 2.1, 3.8, 1)
  ctx.restore()
}

export const bookBookmark = {
  bounds: [1760, 282, 1917, 417],
  duration,
  reducedDuration,
  hit: (x, y) => bookAt(x, y) >= 0,
  start(x, y) {
    const i = bookAt(x, y)
    if (i < 0) return null
    return {
      x: edges[i] + (edges[i + 1] - edges[i]) * 0.55,
      direction: i === tops.length - 1 || i % 2 === 1 ? -1 : 1,
    }
  },
  draw(ctx, t, state, _background, reduced) {
    if (!state || t <= 0 || t >= (reduced ? reducedDuration : duration)) return
    const release = smooth(t / 0.67)
    const retrieval = smooth((t - 1.78) / 1.02)
    const exposed = reduced ? 1 : release * (1 - retrieval)
    const opacity = reduced ? smooth(t / 0.22) * (1 - smooth((t - 0.88) / 0.32)) : 1
    const hang = -15 + 44.5 * exposed
    const drift = reduced ? 0 : state.direction * exposed * (
      6.5 * Math.exp(-1.8 * Math.max(0, t - 0.35)) * Math.sin((t - 0.18) * 7.2)
      - 2.0 * Math.sin(Math.PI * retrieval)
    )
    const fold = state.direction * 1.45
    const center = u => state.x + fold * smooth(u * hang / 6) + drift * u * u
    const hem = u => 2.45 - 0.27 * Math.sin(Math.PI * u) - 0.78 * smooth((u - 0.76) / 0.24)
    const y0 = shelfTop - 1.35

    ctx.save()
    ctx.globalAlpha *= opacity
    ctx.beginPath()
    ctx.rect(state.x - 19, y0, 38, 48)
    ctx.clip()
    if (hang > 0) {
      const ribbon = new Path2D()
      const selvedge = new Path2D()
      for (let i = 0; i <= 12; i++) {
        const u = i / 12
        const x = center(u) - hem(u), y = y0 + hang * u
        if (i === 0) {
          ribbon.moveTo(x, y)
          selvedge.moveTo(x + 0.6, y)
        } else {
          ribbon.lineTo(x, y)
          selvedge.lineTo(x + 0.6, y)
        }
      }
      for (let i = 12; i >= 0; i--) {
        const u = i / 12
        ribbon.lineTo(center(u) + hem(u), y0 + hang * u)
      }
      ribbon.closePath()
      // Cast a small contact shadow across the wooden lip; the dark open shelf starts below.
      ctx.save()
      ctx.beginPath()
      ctx.rect(state.x - 16, y0, 32, 17)
      ctx.clip()
      ctx.translate(1.5, 0.75)
      ctx.fillStyle = 'rgba(40,19,15,0.44)'
      ctx.fill(ribbon)
      ctx.restore()
      const velvet = ctx.createLinearGradient(0, y0, 0, y0 + 26)
      velvet.addColorStop(0, '#752325')
      velvet.addColorStop(0.16, '#c75a49')
      velvet.addColorStop(0.32, '#a53632')
      velvet.addColorStop(1, '#8a292d')
      ctx.fillStyle = velvet
      ctx.fill(ribbon)
      ctx.lineWidth = 0.62
      ctx.strokeStyle = '#e2a56d'
      ctx.stroke(selvedge)
    }
    const flutter = reduced ? 0 : Math.sin((t - 0.32) * 8.2) * Math.exp(-1.6 * Math.max(0, t - 0.35))
    drawTassel(ctx, center(1), y0 + hang, -0.03 * drift + state.direction * 0.13 * flutter * exposed)
    ctx.restore()
  },
}
