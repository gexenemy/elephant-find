// Positions in the painted room. The gaps above the shorter spines and the flowerpot stay clickable separately.
const spines = [
  [1803, 415], [1819, 406], [1834, 415], [1849, 406],
  [1864, 415], [1880, 413], [1899, 406], [1915, 415],
]

function hit(x, y) {
  if (x < 1779 || y > 492) return false
  for (const [right, top] of spines) {
    if (x < right) return y >= top
  }
  return false
}

const ink = '#563421'
const copper = '#d08240'
const cream = '#f1d49a'
let artwork

function foxArtwork() {
  if (artwork) return artwork
  artwork = {
    brush: new Path2D('M4 1 C11 2.8 12 -5.8 17.5 -6.4 Q21 -7.3 25 -8.8 Q23.7 -5.6 23.9 -4.5 Q21.9 -1 20.1 0.1 L21.2 0 Q16.9 5.5 11 5 Q6.5 5.3 4 3 Z'),
    brushTip: new Path2D('M15.2 -6 L15.6 -3.4 L17.5 -4.2 L17 -1.7 L19.7 -2.6 L19.2 0.2 L21.1 -0.2 L27 -4 L27 -12 Z'),
    back: new Path2D('M-10 -2.7 Q-7.5 -5.2 -3.5 -4.2 Q0.2 -3.2 3.5 -3.6 Q8.7 -4.2 10.1 0.1 Q10.8 3.3 8.3 5.1 Q6.1 6.1 3.5 3.6 Q0 4.1 -3.1 3.9 L-6.3 6 Q-9.6 5.9 -11.2 1.8 Z'),
    bib: new Path2D('M-11.2 -0.7 Q-9.3 0.3 -6.9 -1.4 L-5.8 -0.6 L-6.9 1.2 L-5.1 0.6 Q-5.5 3.8 -7.8 6.5 L-8 4.9 L-9.1 5.7 Q-10.8 3.7 -11.2 -0.7 Z'),
    head: new Path2D('M-20.2 -1.9 Q-16.7 -2.4 -15 -5.6 L-15.7 -11.3 Q-12.4 -10.4 -10.6 -8.3 L-7 -11.8 Q-6.2 -8.2 -7 -5.6 Q-5.6 -4.1 -5 -1.8 L-6.4 -2.3 L-6 0 Q-8.8 0 -11.5 2.5 Q-15.6 2.8 -18.3 0.6 Z'),
    cheek: new Path2D('M-20 -1.4 Q-16.8 -0.6 -14.1 -1.6 Q-11.5 -3.5 -8.2 -3.8 L-9.6 -2.2 L-7.4 -2.5 Q-8.6 -0.6 -11.5 2.5 Q-16.6 2.8 -19.4 0 Z'),
    ears: new Path2D('M-14.9 -10.1 L-12.2 -8.5 L-14.3 -7.6 Z M-7.6 -10.1 L-7.6 -6.3 L-9.5 -7.4 Z'),
  }
  return artwork
}

function painted(ctx, path, color) {
  ctx.fillStyle = color
  ctx.fill(path)
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.7
  ctx.stroke(path)
}

// Each leg has a thigh, a narrow ankle and a dark paw. The back pair is slightly out of phase.
function leg(ctx, hip, front, phase, far) {
  const sweep = Math.sin(phase)
  const lift = Math.max(0, Math.cos(phase))
  const kneeX = hip + (front ? 0.6 : -2.6) + sweep * 1.7
  const ankleX = hip + sweep * (front ? 5.1 : 5.6) + (front ? -1.5 : 1)
  const ankleY = 9.2 - lift * 3.4
  ctx.strokeStyle = far ? '#8e4e30' : '#c57539'
  ctx.lineWidth = far ? 2.0 : 2.5
  ctx.beginPath()
  ctx.moveTo(hip, 1)
  ctx.quadraticCurveTo(hip + 0.8, 3.5, kneeX, 5.2)
  ctx.lineTo(ankleX, ankleY)
  ctx.stroke()
  ctx.strokeStyle = far ? '#513427' : '#68402b'
  ctx.lineWidth = far ? 1.35 : 1.65
  ctx.beginPath()
  ctx.moveTo(kneeX * 0.45 + ankleX * 0.55, 5.2 * 0.45 + ankleY * 0.55)
  ctx.lineTo(ankleX, ankleY)
  ctx.lineTo(ankleX - 1.35, ankleY + 0.3)
  ctx.stroke()
}

function drawFox(ctx, x, y, stride, scale, tuck, alert, blink = 0) {
  const p = foxArtwork()
  ctx.translate(x, y)
  ctx.scale(scale, scale * (1 - 0.1 * tuck))
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  leg(ctx, -5.7, true, stride + 1.45, true)
  leg(ctx, 6.8, false, stride + 3.65, true)

  ctx.save()
  ctx.translate(4, 0)
  ctx.rotate(-0.035 - 0.14 * Math.sin(stride - 0.6) + 0.22 * tuck)
  ctx.translate(-4, 0)
  painted(ctx, p.brush, '#b76032')
  ctx.clip(p.brush)
  ctx.fillStyle = cream
  ctx.fill(p.brushTip)
  ctx.restore()

  leg(ctx, -5.7, true, stride - 0.5, false)
  leg(ctx, 6.5, false, stride + 2.55, false)
  painted(ctx, p.back, copper)
  ctx.fillStyle = cream
  ctx.fill(p.bib)

  ctx.translate(-8, -2)
  ctx.rotate(0.035 * Math.sin(stride) + 0.08 * alert)
  ctx.translate(8, 2)
  painted(ctx, p.head, '#df8b42')
  ctx.fillStyle = cream
  ctx.fill(p.cheek)
  ctx.fillStyle = '#77452c'
  ctx.fill(p.ears)
  ctx.fillStyle = '#3e2c22'
  ctx.beginPath()
  ctx.ellipse(-19.7, -1.65, 1.15, 0.8, 0.12, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(-13.55, -4.45, 0.82 + 0.32 * blink, 0.96 - 0.75 * blink, -0.3, 0, Math.PI * 2)
  ctx.fill()
}

const clamp = x => Math.max(0, Math.min(1, x))
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x) }
const seam = 1899
const potCenter = 1743

// Just the nose and front paws come out between two books. Running across
// the shelf to the plant is still reserved for the player's click.
export function peekFromBooks(ctx, t, pose) {
  const edge = 1864
  const peek = ease(t / 0.56) * (1 - ease((t - 1.73) / 0.48))
  const sniff = Math.sin(17 * t) * Math.sin(Math.PI * clamp((t - 0.58) / 0.85))
  const blink = Math.sin(Math.PI * clamp((t - 1.28) / 0.18)) ** 2
  ctx.beginPath()
  ctx.rect(edge - 40, 420, 40, 54)
  ctx.clip()
  const x = edge + 30 - 29 * peek - sniff
  if (pose) {
    pose.left = x - 26
    pose.right = edge
    pose.y = 448
    pose.time = performance.now()
  }
  drawFox(ctx, x, 451 - 3 * peek, 0.6, 1.28, 0, peek + sniff, blink)
}

function draw(ctx, t, state, background, reduced) {
  if (t <= 0 || t >= (reduced ? 1.48 : 3.12)) return
  ctx.save()
  // The head peeks out of an actual book seam. At the other end the 3D pot is in front
  // of this layer; stop drawing behind its centre so the nose cannot emerge on its far side.
  ctx.beginPath()
  ctx.rect(potCenter, 404, seam - potCenter, 89)
  ctx.clip()
  if (reduced) {
    const atPot = t > 0.86
    const opacity = atPot
      ? ease((t - 0.86) / 0.15) * (1 - ease((t - 1.19) / 0.29))
      : ease(t / 0.16) * (1 - ease((t - 0.59) / 0.27))
    const x = atPot ? 1744 : 1854, y = atPot ? 475 : 452
    ctx.globalAlpha *= opacity
    state.left = opacity > .2 ? Math.max(potCenter, x - 24) : Infinity
    state.right = x + 28
    state.y = y
    drawFox(ctx, x, y, 0.55, 1.12, atPot ? 1 : 0, 0.5)
  } else {
    const peek = ease(t / 0.33)
    const run = clamp((t - 0.42) / 2.05)
    // Ease to running speed in the first few steps, then keep the stride tied to distance.
    const distance = 163 * (run < 0.14 ? run * run / 0.28 : run - 0.07) / 0.93
    const tuck = ease((t - 2.39) / 0.69)
    const x = 1924 - 15 * peek - distance - 13 * tuck
    const stride = 0.6 + distance * (Math.PI * 2 / 28)
    const bound = 1.45 * Math.pow((1 + Math.cos(stride - 0.4)) / 2, 2) * ease(run / 0.12)
    const y = 450 + 24 * ease((1820 - x) / 66) + 0.7 * tuck - bound
    state.left = Math.max(potCenter, x - 24)
    state.right = Math.min(seam, x + 29)
    state.y = y
    drawFox(ctx, x, y, stride, 1.16 - 0.11 * tuck, tuck, 1 - ease(t / 0.64))
  }
  ctx.restore()
}

export const bookFox = {
  bounds: [potCenter, 404, 1917, 493],
  hit,
  start: () => ({}),
  duration: 3.12,
  reducedDuration: 1.48,
  draw,
}
