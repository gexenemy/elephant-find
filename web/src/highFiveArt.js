import { CONTACT, REPLY_DURATION } from './highFive.js'

// Paint the tabby's wrist, palm and toes once at four times the illustration
// resolution. Only the small parts that move independently need separate layers.
function paint(width, height, draw) {
  const image = document.createElement('canvas')
  image.width = width * 4
  image.height = height * 4
  const c = image.getContext('2d', { willReadFrequently: true })
  c.scale(4, 4)
  c.lineJoin = c.lineCap = 'round'
  function shape(d, fill, outline, weight = 1) {
    const path = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(path)
    }
    if (outline) {
      c.strokeStyle = outline
      c.lineWidth = weight
      c.stroke(path)
    }
  }
  draw(c, shape)
  return image
}

function gradient(g, colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function paintWrist(c, shape) {
  const coat = gradient(c.createLinearGradient(2, 0, 37, 0),
    ['#ffc476', '#e88a39', '#c9511c', '#682138'])
  shape('M6 4 Q3 19 5 31 L2 27 Q2 35 6 40 Q2 70 7 110 H34 Q28 83 33 53 L36 55 L33 45 Q37 24 31 5Z', coat, '#612641', 1.4)
  shape('M6 7 Q4 27 9 44 L10 40 Q11 69 14 92 Q16 78 19 70 L19 74 Q17 51 24 31 L26 34 L27 11Z', '#ffdf9b')
  shape('M33 18 Q24 26 14 24 Q22 31 34 27 M33 32 Q26 38 19 39 Q24 42 32 40 M32 55 Q25 60 17 58 Q23 65 32 64', '#923122')
  shape('M5 31 Q8 41 16 42 Q12 48 6 46 M5 62 Q9 70 18 70 Q13 75 5 73', '#cd5523')
  shape('M5 15 Q4 24 7 32 M6 48 L5 56 M8 50 L7 53', null, '#ffe4a3', 1.2)
  c.fillStyle = gradient(c.createLinearGradient(0, 35, 0, 98), ['#26306200', '#16254ca8'])
  c.globalCompositeOperation = 'source-atop'
  c.fillRect(0, 0, 39, 110)
}

function paintPalm(c, shape) {
  const fur = gradient(c.createRadialGradient(18, 12, 4, 24, 19, 24),
    ['#fff0c1', '#ffce80', '#e26a2c', '#9c3723'])
  shape('M3 10 Q0 21 5 26 L3 28 L9 29 Q13 37 25 36 Q34 36 39 29 L44 29 L42 26 Q48 20 44 9 Q37 -2 23 2 Q7 -1 3 10Z', fur, '#782933', 1.3)
  shape('M6 11 Q2 24 13 29 L11 26 Q21 37 33 30 L31 33 Q44 29 42 13 Q24 2 6 11', '#ffdfac')
  shape('M6 14 Q0 20 8 25 M10 27 L14 30', null, '#fff4cc', 1.6)
  const pad = gradient(c.createLinearGradient(20, 10, 25, 30), ['#ffb79b', '#ef8078', '#b74750'])
  shape('M12 22 C12 17 16 17 18 14 C20 9 27 9 29 14 C31 17 36 17 36 22 C36 29 29 29 25 27 C20 25 18 30 14 27 Q12 26 12 22Z', pad, '#ac4b47', 1.1)
  shape('M20 15 Q22 12 25 13 M15 22 Q15 20 17 20', null, '#ffdcc0', 1.6)
}

function paintToe(c, shape) {
  const fur = gradient(c.createLinearGradient(3, 0, 11, 17), ['#ffe2a5', '#ffac50', '#df5e21'])
  shape('M1 9 C0 -2 14 -3 14 9 Q15 16 9 18 Q1 18 1 9Z', fur, '#8a3624', 1.15)
  shape('M1 11 Q0 2 7 1', null, '#fff7ce', 1.5)
  shape('M2 12 Q2 6 8 6 Q14 6 13 12 Q13 18 8 18 Q2 18 2 12', '#ffe4b2')
  shape('M4 11 C4 5 11 5 11.5 11 C12 17 4 17 4 11', '#ee8680', '#ae474b', 0.9)
  shape('M5.5 10 Q6 8 7.5 8.5', null, '#ffe3c3', 1.3)
}

function paintHeart(c, shape) {
  const heart = 'M24 37 C19 33 4 22 5 13 C6 3 18 1 24 11 C30 1 42 3 43 13 C44 22 29 33 24 37Z'
  shape(heart, '#84ddff50', '#699ff3a8', 5)
  shape(heart, null, '#cefbff', 2.6)
  shape('M9 15 Q9 8 16 8 M31 7 Q38 5 40 14 M17 28 L24 34 L30 29', null, 'white', 1.4)
  // Two frost ferns grow along the lower curves of the heart.
  for (let side = 0; side < 2; side++) {
    c.save()
    if (side) { c.translate(48, 0); c.scale(-1, 1) }
    shape('M24 37 Q10 26 4 22 M16 31 L15 24 M16 31 L8 31 M10 26 L9 21 M10 26 L4 26 M6 10 L2 8 M8 6 L7 2 M15 5 L17 1', null, '#b8efff', 1.35)
    c.restore()
  }
}

const toes = [[-15, -5, -.56], [-6, -11, -.17], [5, -12, .14], [15, -6, .48]]
const glint = new Path2D('M0 -1 Q.1 -.12 .72 0 Q.1 .12 0 1 Q-.1 .12 -.72 0 Q-.1 -.12 0 -1')
let wrist, palm, toe, heart

function ease(t) {
  const x = Math.max(0, Math.min(t, 1))
  return x * x * (3 - 2 * x)
}

function star(c, x, y, size, color) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.fillStyle = color
  c.fill(glint)
  c.restore()
}

export function invitation(c, t, reduced) {
  const pulse = reduced ? 0 : Math.sin(t * 5.2)
  star(c, 15, -9, 4.4 + pulse * 1.7, '#fff1ab')
  star(c, -14, 2, 2.9 - pulse, '#fff9dc')
}

// The pads meet the tip, spread under pressure, then curl back behind the sill.
// The canvas is already clipped by the window frame, including at the wrist.
export function highFive(c, t, reduced) {
  wrist ??= paint(39, 110, paintWrist)
  palm ??= paint(47, 38, paintPalm)
  toe ??= paint(16, 20, paintToe)
  heart ??= paint(48, 40, paintHeart)
  if (t < 1.31) {
    const reach = reduced ? 1 : 1 - (1 - Math.min(1, t / CONTACT)) ** 3
    const withdraw = ease((t - .86) / .45)
    const press = reduced ? 1 : ease((t - .18) / .11) * (1 - .6 * ease((t - .29) / .14) - .4 * withdraw)
    c.save()
    if (reduced) c.globalAlpha = 1 - withdraw
    c.translate(5, -3 + (reduced ? 0 : (1 - reach + withdraw) * 112))
    c.rotate(-.11 + .16 * (1 - reach) - (reduced ? 0 : .23 * withdraw))
    c.drawImage(wrist, -18, 6, 39, 110)
    c.scale(1 + .055 * press, 1 - .085 * press)
    c.drawImage(palm, -23.5, -11, 47, 38)
    for (const [x, y, angle] of toes) {
      c.save()
      c.translate(x * (1 + .085 * press), y - 1.6 * press)
      c.rotate(angle * (.78 + .22 * press))
      c.drawImage(toe, -7.5, -11, 16, 20)
      c.restore()
    }
    c.restore()
  }
  if (!reduced && t > CONTACT && t < .89) {
    const flash = Math.sin(Math.PI * (t - CONTACT) / (.89 - CONTACT))
    star(c, -14, -18, 5 * flash, '#fff2b3')
    star(c, 27, -7, 6 * flash, '#fff6bf')
    star(c, -11, 15, 3.8 * flash, '#eaffff')
  }
  if (t > .91) {
    const bloom = ease((t - .91) / .4)
    c.save()
    c.translate(5, -7)
    const scale = reduced ? 1 : .72 + .28 * bloom
    c.scale(scale, scale)
    c.globalAlpha = bloom * ease((REPLY_DURATION - t) / .92)
    c.drawImage(heart, -24, -20, 48, 40)
    const shimmer = reduced ? 0 : Math.sin(t * 6)
    star(c, -14, -10, 5 + shimmer * 1.8, 'white')
    star(c, 16, 4, 4 - shimmer * 1.2, '#fff9cf')
    star(c, -1, 16, 3.5 + shimmer, 'white')
    c.restore()
  }
}
