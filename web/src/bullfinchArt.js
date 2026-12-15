import { PANES } from './windowGlass.js'
import { ease, HOME, LAND, LEAVE } from './bullfinchVisit.js'

// The print, outside perch and path of the light are all in painting pixels.
const glass = new Path2D()
for (const [x, y] of PANES[5]) glass.lineTo(x, y)
glass.closePath()

// On these tiny surfaces the first GPU gradient and clip programs cost much
// more than the entire software drawing. Select the backend on first use.
const software = { willReadFrequently: true }

function gradient(ctx, x, y, x1, y1, light, dark) {
  const g = ctx.createLinearGradient(x, y, x1, y1)
  g.addColorStop(0, light)
  g.addColorStop(1, dark)
  return g
}

// Cache the small painted shapes. No SVG parsing on subsequent wingbeats.
const shapes = new Map()
function paint(ctx, fill, d) {
  if (!shapes.has(d)) shapes.set(d, new Path2D(d))
  ctx.fillStyle = fill
  ctx.fill(shapes.get(d))
}

function dot(ctx, color, x, y, r) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

// Reconstruct the paper just inside the original silhouette. Keep the actual
// leaves, rowan berries and branch at the edges, including the thin stems.
export function emptyPrint(source) {
  const paper = document.createElement('canvas')
  paper.width = 69
  paper.height = 88
  const p = paper.getContext('2d', software)
  p.drawImage(source, 0, 0)
  p.save()
  p.clip(new Path2D('M0 72V60L4 55H2Q11 36 30 16Q37 2 48 2Q58 2 62 11L68 16L63 21Q70 43 52 53L50 57L37 66L33 62L20 58L8 72Z'))
  p.fillStyle = gradient(p, 0, 3, 0, 70, '#b38355', '#b18050')
  p.fillRect(0, 0, 69, 88)
  // Borrow the grain of the bare paper to the left of the wing.
  p.globalAlpha = .38
  for (let x = 0; x < 69; x += 10) {
    for (let y = 0; y < 72; y += 11) p.drawImage(source, 0, 31, 10, 11, x, y, 10, 11)
  }
  p.restore()
  paint(p, '#58270e', 'M27 64Q44 54 57 51L53 56Q41 60 27 68Z')
  paint(p, '#84411d', 'M27 64Q46 53 56 52Q40 57 27 65Z')
  return paper
}

function sparkle(ctx, x, y, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  paint(ctx, '#fff3bb', 'M0 -1Q.12 -.1 .82 0Q.12 .1 0 1Q-.12 .1 -.82 0Q-.12 -.1 0 -1')
  ctx.restore()
}

function twinkles(ctx, x, y, phase) {
  if (phase <= 0 || phase >= 1) return
  ctx.save()
  ctx.globalAlpha *= Math.sin(Math.PI * phase)
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4
    const radius = (8 + 22 * phase) * (.58 + .2 * (i % 3))
    const dx = x + radius * Math.cos(a)
    const dy = y + radius * Math.sin(a)
    if (i % 3 === 0) sparkle(ctx, dx, dy, 3.8 - phase)
    else dot(ctx, '#ffdc83', dx, dy, 1.15 - .5 * phase)
  }
  ctx.restore()
}

export function paintDeparture(ctx, paper, t, reduced) {
  const away = ease((t - .32) / .56) * (1 - ease((t - HOME + .6) / .6))
  ctx.save()
  ctx.globalAlpha = away
  ctx.drawImage(paper, 0, 0)
  ctx.globalAlpha = 1
  if (!reduced) twinkles(ctx, 37, 32, t < 2 ? (t - .19) / .91 : (t - HOME + .79) / 1.06)
  ctx.restore()
}

// A little spray of light carries the viewer's gaze between opposite sides
// of the room. Move a tiny sprite behind the 3D toys, never a full-screen layer.
export function lightPath(canvas, t) {
  const back = t > LEAVE
  const phase = (t - (back ? LEAVE + .15 : .55)) / 1.23
  if (phase <= 0 || phase >= 1) {
    if (canvas.style.display !== 'none') canvas.style.display = 'none'
    return
  }
  const u = back ? 1 - phase : phase
  const x = 923 - 776 * u
  const y = 206 + 187 * u - 97 * Math.sin(Math.PI * u)
  const angle = Math.atan2(187 - 97 * Math.PI * Math.cos(Math.PI * u), -776)
  canvas.style.display = 'block'
  canvas.style.transform = 'translate(' + (x - 96) + 'px,' + (y - 16) + 'px) rotate(' + angle + 'rad) scaleX(' + (back ? -1 : 1) + ')'
  const ctx = canvas.getContext('2d', software)
  ctx.setTransform(2, 0, 0, 2, 192, 32)
  ctx.clearRect(-96, -16, 112, 32)
  ctx.globalAlpha = Math.min(1, phase * 7, (1 - phase) * 7)
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 15)
  halo.addColorStop(0, '#ffdf83')
  halo.addColorStop(1, '#ffae3200')
  ctx.fillStyle = halo
  ctx.fillRect(-15, -15, 30, 30)
  sparkle(ctx, 0, 0, 8)
  for (let i = 1; i < 18; i++) {
    const x = -i * 5.2
    const y = (.9 + i * .48) * Math.sin(i * 4 + t * 10)
    if (i % 5 === 0) sparkle(ctx, x, y, 5 - i * .2)
    else dot(ctx, i % 2 ? '#ffdb78' : '#fffada', x, y, 2.1 - i * .1)
  }
}

function rowan(ctx) {
  paint(ctx, '#311f33', 'M187 434Q167 423 149 417L129 415L112 404L132 411Q167 412 187 421Z')
  paint(ctx, '#97504a', 'M187 427Q156 413 136 415Q154 412 187 423Z')
  paint(ctx, '#887184', 'M175 421L158 431L151 436L147 442L149 435L142 437L155 430L160 428L161 436L163 426L172 419Z')
  paint(ctx, '#8cb3df', 'M115 404Q119 400 126 404Q131 406 137 405Q140 407 146 407L158 409Q174 409 186 416L187 426Q179 425 173 422Q166 423 161 418Q154 421 148 416Q139 418 132 414Q120 414 115 404')
  paint(ctx, '#effaff', 'M116 405Q121 400 127 404Q135 404 140 406Q153 404 159 408Q177 408 186 416L186 421Q180 417 174 418Q170 420 166 415L160 416Q156 411 149 414Q139 412 134 411Q121 411 116 405')
  for (const [x,y] of [[144,437],[150,440],[156,434],[162,439],[155,443]]) {
    dot(ctx, '#842234', x, y, 3.35)
    dot(ctx, '#e74231', x - .5, y - .7, 2.8)
    dot(ctx, '#ffb68c', x - 1.4, y - 1.6, .9)
  }
  paint(ctx, '#deedff', 'M140 437Q141 431 149 433Q154 427 158 432L158 434Q145 434 140 437')
}

// Local origin at the feet. The wing opens about the shoulder, the tail
// balances the little bow towards the cat and the beak follows the call.
function bird(ctx, dip, wing, chirp, blink) {
  paint(ctx, '#382535', 'M-6 -9L-4 -1L-9 0L-2 0L-3 -8M4 -9L6 -1L1 0L8 1L7 -9')
  ctx.translate(0, -6)
  ctx.rotate(-.16 * dip)
  ctx.save()
  ctx.translate(10, -5)
  ctx.rotate(.18 * dip - .23 * wing)
  paint(ctx, '#192338', 'M-3 -4Q14 5 19 18L15 17L15 19L6 10L0 6Z')
  paint(ctx, '#51637c', 'M-1 -4Q12 4 17 14Q6 6 -1 4Z')
  ctx.restore()
  paint(ctx, '#ffedcd', 'M-15 -11Q-12 8 9 2L17 -3L13 -12Z')
  paint(ctx, gradient(ctx, -10, -26, 6, 2, '#ff7652', '#b51323'),
    'M-14 -26C-26 -21 -25 -6 -11 0Q-5 4 4 0Q13 -6 15 -13Q7 -29 -14 -26')
  paint(ctx, '#ff9c6a', 'M-18 -21Q-23 -17 -20 -10Q-21 -15 -18 -21')
  ctx.save()
  ctx.translate(-10, -22)
  ctx.rotate(-.36 * dip + .11 * chirp)
  paint(ctx, gradient(ctx, -8, 0, 0, 8, '#ff7644', '#ea442b'), 'M-9 -4C-15 5 -7 12 3 7L9 1Q4 -8 -9 -4')
  paint(ctx, '#151925', 'M-11 -3Q-9 -12 1 -11Q10 -10 12 1L5 1Q1 -3 -3 -1Q-9 4 -11 2Z')
  paint(ctx, '#485678', 'M-10 -5Q-5 -14 5 -10L8 -7Q-1 -11 -10 -5')
  paint(ctx, '#221f2f', 'M-9 -4L-16 -1L-10 0Z')
  paint(ctx, '#ffe1a3', 'M-9 -4L-16 -1L-10 -2Z')
  ctx.save()
  ctx.translate(-10, 0)
  ctx.rotate(-.46 * chirp)
  paint(ctx, '#301c29', 'M1 -1L-6 -1L0 2Z')
  ctx.restore()
  if (!blink) {
    dot(ctx, '#070812', -5, -3.2, 2.35)
    dot(ctx, '#fffbdf', -5.7, -4, 1.08)
  }
  ctx.restore()
  ctx.save()
  ctx.translate(-2, -20)
  ctx.rotate(-1.25 * wing)
  paint(ctx, gradient(ctx, 1, -3, 10, 14, '#8592ab', '#30354e'),
    'M0 3Q-1 -6 8 -4Q17 -2 23 14L26 21L13 14Q2 10 0 3')
  paint(ctx, '#1a1e31', 'M4 6Q10 10 17 3Q21 8 26 21Q14 17 4 6')
  paint(ctx, '#fff3d9', 'M4 5Q10 8 16 2L18 5Q13 11 7 8Z')
  paint(ctx, '#6d7f94', 'M11 10L24 19L15 10L23 15L17 8L19 8L25 19Z')
  ctx.restore()
}

function feather(ctx, t, reduced) {
  const u = Math.min(1, Math.max(0, (t - LEAVE - .2) / 2.22))
  if (!u) return
  const v = reduced ? 1 : u
  ctx.save()
  ctx.globalAlpha = ease(u * 5)
  ctx.translate(147 + 54 * v + Math.sin(v * Math.PI * 3) * 14, 391 + 114 * v - Math.sin(v * Math.PI * 4) * 4)
  ctx.rotate(-.12 + .8 * (1 - v) * Math.sin(v * 12))
  if (v === 1) {
    ctx.fillStyle = '#301220af'
    ctx.beginPath()
    ctx.ellipse(0, 3, 14, 2.2, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  paint(ctx, gradient(ctx, -3, -7, 1, 4, '#ff9150', '#b10925'),
    'M-11 0Q-8 -7 -1 -7L-4 -4L1 -7Q9 -7 15 -4Q10 -3 8 0L8 -2L5 2L1 3L3 0L-2 4Q-7 4 -11 0')
  paint(ctx, '#ffa363', 'M-10 -1Q-7 -7 -1 -7Q-8 -4 -10 -1M-3 -2L5 -6L0 -2M1 -3L10 -5L6 -3')
  paint(ctx, '#ffdaa1', 'M-16 3Q-4 -4 13 -4Q-3 -3 -15 4')
  if (!reduced) sparkle(ctx, 6, -3, 4 * Math.max(0, 1 - Math.abs(t - 8.19) * 3.1))
  ctx.restore()
}

export function paintWindow(canvas, t, reduced) {
  const ctx = canvas.getContext('2d', software)
  ctx.setTransform(2, 0, 0, 2, -220, -700)
  ctx.clearRect(110, 350, 120, 180)
  const frost = ease((t - 1.15) / .54) * (1 - ease((t - LEAVE - .38) / .72))
  if (frost > 0) {
    ctx.save()
    ctx.clip(glass)
    const since = Math.max(0, t - LAND)
    const bend = reduced ? 0 : 3.7 * Math.sin(since * 16) * Math.exp(-since * 4.1)
    ctx.translate(0, bend)
    ctx.globalAlpha = frost
    rowan(ctx)
    const enter = ease((t - 1.49) / (LAND - 1.49))
    const fade = ease((t - LEAVE) / .52)
    if (enter && fade < 1) {
      ctx.save()
      ctx.globalAlpha = enter * (1 - fade)
      const brake = reduced ? 0 : 1 - enter
      ctx.translate(146 + 35 * brake, 408 - 21 * brake)
      const dip = Math.sin(Math.PI * ease((t - 3.42) / .95))
      const chirp = Math.max(0, Math.sin((t - LAND - .2) * 24)) * (since > .2 && since < 1.24 ? 1 : 0)
      const wing = brake * (.75 + .45 * Math.sin(24 * t)) + .37 * Math.sin(Math.PI * ease((t - 4.75) / .54))
      if (reduced) bird(ctx, 0, 0, 0, false)
      else bird(ctx, dip, wing, chirp, t > 4.37 && t < 4.48)
      ctx.restore()
    }
    if (!reduced) {
      // A dusting drops off the twig when the feet meet the snow.
      if (since > 0 && since < .86) {
        ctx.globalAlpha = 1 - since / .86
        for (let i = 0; i < 14; i++) {
          const dx = (i - 7) * (1.2 + since * 4)
          dot(ctx, '#edf8ff', 148 + dx, 409 + 76 * since * since - (i % 4) * 11 * since, .7 + i % 3 * .4)
        }
      }
      twinkles(ctx, 145, 391, (t - 1.38) / .75)
      twinkles(ctx, 145, 391, (t - LEAVE + .18) / .88)
    }
    ctx.restore()
  }
  feather(ctx, t, reduced)
}
