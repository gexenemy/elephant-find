// The little runner in bookFox.js turns towards the player when it stops.
// Coordinates are local to the paws. Keep these paths at painting resolution
// so the eyes and whiskers stay in register at different pixel densities.
const ink = '#572b22'
let art

function artwork(g) {
  if (art) return art
  function shade(top, bottom, light, mid, dark) {
    const fill = g.createLinearGradient(0, top, 0, bottom)
    fill.addColorStop(0, light)
    fill.addColorStop(.52, mid)
    fill.addColorStop(1, dark)
    return fill
  }
  art = {
    copper: shade(-55, -26, '#ffb652', '#e87a30', '#b8491e'),
    ear: shade(-62, -45, '#773521', '#dd6228', '#f7983e'),
    cream: shade(-37, -23, '#fff1be', '#ffe1a2', '#dd9f62'),
    chest: shade(-26, -8, '#d78a56', '#ffe4ac', '#efbe7b'),
    coat: shade(-27, -2, '#9d3e1d', '#df7026', '#9c3d1c'),
    paw: shade(-19, -1, '#e97229', '#a94622', '#4b281f'),
    tail: shade(-27, -4, '#ffad42', '#dd6421', '#8d3419'),
    brush: new Path2D('M8 -12 C22 -11 14 -31 34 -35 Q31 -30 34 -22 L35 -24 C36 -11 30 -1 15 -2 Q10 -2 6 -5Z'),
    tip: new Path2D('M17 -26 L22 -21 L22 -25 L27 -20 L27 -24 L36 -18 L37 -38 L16 -38Z'),
    body: new Path2D('M-12 -30 Q-17 -20 -10 -10 Q-6 0 11 -2 C25 -3 16 -22 5 -29Z'),
    haunch: new Path2D('M5 -12 C12 -24 23 -9 16 -4 Q13 -1 6 -2Z'),
    leg: new Path2D('M-3.8 -19 Q-4.1 -13 -3 -6 C-8 -4 -6 -1 -4 -1 Q-1 0 2 -1 Q4 -2 3 -6 L4 -16Z'),
    bib: new Path2D('M-15 -28 L-16 -19 L-13 -21 Q-13 -15 -9 -12 L-9 -15 L-5 -9 Q0 -13 1 -18 L2 -15 Q5 -20 5 -26Z'),
    earFar: new Path2D('M-27 -43 C-30 -50 -30 -59 -28 -62 Q-20 -59 -15 -51Z'),
    earNear: new Path2D('M-2 -51 Q3 -59 12 -62 C14 -55 12 -48 10 -41Z'),
    inner: new Path2D('M-26 -57 L-20 -51 L-26 -48Z M2 -51 Q5 -55 10 -57 Q10 -52 8 -47Z'),
    head: new Path2D('M-30 -40 C-28 -50 -22 -54 -14 -54 L-16 -57 L-9 -55 Q-6 -57 -2 -57 L-4 -54 Q9 -51 11 -41 L15 -37 L12 -37 L16 -32 Q11 -32 7 -29 C1 -24 -11 -21 -20 -26 Q-25 -27 -28 -32 L-33 -34 L-30 -37 L-32 -37Z'),
    cheeks: new Path2D('M-35 -39 Q-25 -38 -20 -34 L-16 -34 C-9 -34 -6 -42 10 -40 L7 -38 L13 -38 L11 -36 L17 -34 L18 -22 L-32 -21Z'),
    brow: new Path2D('M-26 -44 Q-25 -47 -22 -46 Q-21 -45 -26 -44 M-11 -46 Q-7 -49 -5 -45Z'),
    nose: new Path2D('M-21 -33 Q-21 -35 -16 -34 Q-13 -33 -18 -30 Q-20 -30 -21 -33Z'),
    smile: new Path2D('M-22 -30 Q-20 -28 -18 -30 Q-15 -27 -12 -31'),
    wink: new Path2D('M-3 0 Q0 -4 3 0'),
    gold: shade(-14, 14, '#fff4af', '#ef9524', '#af5417'),
    shaft: shade(-3, 3, '#fffac0', '#ffbe37', '#c26614'),
    bow: new Path2D('M-24 -7 C-24 -16 -11 -16 -11 -7 C-2 -7 -2 7 -11 7 C-11 16 -24 16 -24 7 C-33 7 -33 -7 -24 -7Z'),
    hole: new Path2D('M-21 -3 C-21 -7 -14 -7 -14 -3 C-10 -3 -10 3 -14 3 C-14 7 -21 7 -21 3 C-25 3 -25 -3 -21 -3Z'),
    key: new Path2D('M-8 -3 L28 -3 Q30 -3 30 0 Q30 3 28 3 L28 12 H23 V7 H20 V10 H15 V3 H-8Z'),
    collar: new Path2D('M-5 -5 Q-2 -7 0 -5 V5 Q-2 7 -5 5Z M3 -4 H5 V4 H3Z'),
    gleam: new Path2D('M-28 0 Q-28 -5 -22 -5 Q-22 -12 -16 -11 M-9 -4 Q-6 -3 -7 0 M-21 9 Q-19 12 -15 10 M-4 -3 H-2 M7 -1.5 H27 M17 4 V7 M25 4 V9'),
  }
  art.bow.addPath(art.hole)
  return art
}

function paint(g, path, color, outline = 0) {
  if (outline) {
    g.strokeStyle = ink
    g.lineWidth = outline
    g.stroke(path)
  }
  g.fillStyle = color
  g.fill(path, 'evenodd')
}

function oval(g, x, y, rx, ry, color) {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
}

function eye(g, x, y, scale, blink) {
  g.save()
  g.translate(x, y)
  g.scale(scale, 1)
  if (blink > .8) {
    g.strokeStyle = '#42241c'
    g.lineWidth = 1.8
    g.stroke(art.wink)
  } else {
    g.scale(1, 1 - blink)
    oval(g, 0, 0, 3.15, 3.8, '#49241b')
    oval(g, -.3, -.55, 2.8, 3, '#261d1e')
    oval(g, -1, -1.6, 1.16, 1.24, '#fffdea')
    oval(g, 1.3, 1.5, .6, .6, '#ffd893')
  }
  g.restore()
}

export function paintTraveler(g, { blink = 0, tilt = 0, swish = 0, happy = 0 } = {}) {
  const p = artwork(g)
  g.save()
  g.lineJoin = g.lineCap = 'round'
  g.save()
  g.translate(10, -8)
  g.rotate(.12 * swish - .12 * happy)
  g.translate(-10, 8)
  paint(g, p.brush, p.tail, 2.7)
  g.clip(p.brush)
  paint(g, p.tip, p.cream)
  g.restore()
  paint(g, p.body, p.coat, 2.7)
  paint(g, p.haunch, p.coat, 1)
  oval(g, 10, -3.4, 5, 2.6, '#693420')
  g.save()
  g.translate(-8, -15)
  g.rotate(1.6 * happy)
  g.translate(0, 15)
  paint(g, p.leg, p.paw, 1.8)
  g.restore()
  g.save()
  g.translate(3, 0)
  paint(g, p.leg, p.paw, 1.8)
  g.restore()
  paint(g, p.bib, p.chest)
  g.translate(-9, -27 - happy)
  g.rotate(.115 * tilt)
  g.translate(9, 27)
  paint(g, p.earFar, p.ear, 2.5)
  paint(g, p.earNear, p.ear, 2.5)
  paint(g, p.inner, '#773627')
  paint(g, p.head, p.copper, 2.6)
  g.save()
  g.clip(p.head)
  paint(g, p.cheeks, p.cream)
  g.restore()
  paint(g, p.brow, '#ffcf80')
  const closed = Math.max(blink, happy)
  eye(g, -23.6, -39.8, .83, closed)
  eye(g, -8, -39.6, 1, closed)
  g.strokeStyle = ink
  g.lineWidth = 1.1
  g.stroke(p.smile)
  paint(g, p.nose, '#36221e')
  oval(g, -19, -33, .85, .55, '#e2af77')
  g.restore()
}

export function paintKey(g) {
  const p = artwork(g)
  g.save()
  g.lineJoin = g.lineCap = 'round'
  paint(g, p.key, p.gold, 2.8)
  g.fillStyle = p.shaft
  g.fillRect(-6, -2.7, 33, 5.4)
  paint(g, p.bow, p.gold, 2.7)
  paint(g, p.collar, p.gold, 2)
  g.strokeStyle = '#ffef90'
  g.lineWidth = 1.5
  g.stroke(p.gleam)
  g.restore()
}
