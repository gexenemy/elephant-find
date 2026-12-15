import { BOX } from './windowGlass.js'
import { FIRST, SALVOS, STEP } from './midnight.js'

const GOLD = [255, 164, 54], IVORY = [255, 237, 175]
const ROSE = [255, 71, 108], ICE = [70, 234, 224]

// Centres in painting pixels. Leave the moon in the top right pane clear.
// The last two bells overlap, with little echoes below the crossbar.
const flowers = [
  [0, 76, 144, 43, GOLD],
  [1, 142, 204, 32, ROSE],
  [1, 86, 169, 21, GOLD, .32],
  [2, 73, 132, 38, ICE],
  [3, 144, 256, 32, ICE],
  [3, 91, 178, 39, GOLD, .21],
  [4, 70, 136, 40, ROSE],
  [5, 147, 195, 32, ICE],
  [6, 79, 143, 46, GOLD],
  [6, 143, 259, 28, ROSE, .17],
]

// Add soft points of light into the same masked buffer as the aurora. Leave
// alpha untouched, including the fine edge of the fir and the window frame.
function glow({ width, height, data }, x, y, rx, ry, color, light) {
  if (light < .002) return
  const r = color[0] * light, g = color[1] * light, b = color[2] * light
  const left = Math.max(0, Math.ceil(x - rx)), right = Math.min(width, x + rx)
  const top = Math.max(0, Math.ceil(y - ry)), bottom = Math.min(height, y + ry)
  const sx = 1 / (rx * rx), sy = 1 / (ry * ry)
  for (let j = top; j < bottom; j++) {
    const row = 1 - (y - j) * (y - j) * sy
    for (let i = left, k = 4 * (j * width + left); i < right; i++, k += 4) {
      const d = row - (x - i) * (x - i) * sx
      if (d <= 0 || !data[k + 3]) continue
      const a = d * d
      data[k] += a * r
      data[k + 1] += a * g
      data[k + 2] += a * b
    }
  }
}

function star(frame, x, y, color, light, glint) {
  glow(frame, x, y, 12, 12, color, .27 * light)
  glow(frame, x, y, 4, 4, color, light)
  if (glint) {
    glow(frame, x, y, 1.8, 11, IVORY, light)
    glow(frame, x, y, 8, 1.8, IVORY, light)
  }
}

function flower(frame, x, y, radius, color, age) {
  // The head and its short golden wake slow down on the way up.
  if (age < .4) {
    for (let i = 0; i < 32; i++) {
      const u = (i / 80 - age) / .86
      if (u < 0 || u > 1) continue
      const cx = x + (160 - x) * u + 11 * Math.sin(4 * u)
      const cy = y + (470 - y) * u * (.49 + .51 * u)
      const light = (1 - i / 32) * Math.min(1, (1 - u) * 5)
      if (!i) star(frame, cx, cy, GOLD, light, true)
      else glow(frame, cx, cy, 2.4, 4, GOLD, light * .84)
    }
  }
  if (age <= 0) return
  const count = radius > 70 ? 24 : 18
  const bloom = Math.min(1, age * 5) * Math.max(0, 1 - age / 1.6)
  glow(frame, x, y, radius * 1.3, radius * 1.3, color, bloom * .36)
  glow(frame, x, y, 22, 22, color, bloom * .4)
  star(frame, x, y, color, bloom, true)
  // Each large burst opens a second, smaller crown of twinkling pearls.
  if (radius > 70 && age > .19 && age < 1.55) {
    const t = age - .19
    const light = Math.sin(t * Math.PI / 1.36)
    const r = radius * .4 * (1 - Math.exp(-3.6 * t))
    for (let i = 0; i < 13; i++) {
      const a = i * Math.PI * 2 / 13
      const px = x + r * Math.cos(a)
      const py = y + r * Math.sin(a) + 32 * t * t
      const twinkle = .66 + .33 * Math.sin(i * 2.7 + t * 9)
      star(frame, px, py, i % 2 ? IVORY : color, light * twinkle, false)
    }
  }
  for (let i = 0; i < count; i++) {
    const phase = i * 7.24 + radius
    const a = (i + .16 * Math.cos(phase)) * Math.PI * 2 / count + radius
    const length = radius * (.86 + .15 * Math.sin(phase)) * (i % 3 ? 1 : .68)
    const dx = Math.cos(a) * length, dy = Math.sin(a) * length
    const light = Math.min(1, age * 4.5, (1.72 + .34 * Math.sin(phase * 2) - age) * 1.36)
    if (light <= 0) continue
    const twinkle = .78 + .22 * Math.sin(phase * 3 + age * 15)
    // Sample earlier instants on each arc. Drag slows the outward motion
    // while gravity curls the tips down into a shower of fading sparks.
    for (let j = 0; j < 23; j++) {
      const t = age - j * .024
      if (t <= 0) break
      const r = 1 - Math.exp(-3.3 * t)
      const px = x + dx * r + 4 * t
      const py = y + dy * r + 22 * t * t
      if (!j) star(frame, px, py, i % 3 ? color : IVORY, light * twinkle, i % 5 === 0)
      else glow(frame, px, py, 2.55, 2.55, color, light * (1 - j / 23) * (j % 3 ? .39 : .76))
    }
  }
}

export function drawMidnightSky(ctx, { frame, background }, t, reduced) {
  frame.data.set(background)
  // The still version shows the finale, fading in and out with the canvas.
  const time = reduced ? FIRST + STEP * SALVOS.at(-1) + .55 : t
  for (const [index, x, y, size, color, delay = 0] of flowers) {
    const age = time - FIRST - STEP * SALVOS[index] - delay
    if (age > -.86 && age < 2.06) {
      flower(frame, (x - BOX.x0) * 2, (y - BOX.y0) * 2, size * 2, color, age)
    }
  }
  ctx.putImageData(frame, 0, 0)
}
