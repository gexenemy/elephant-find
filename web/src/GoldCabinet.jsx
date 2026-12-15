import { useLayoutEffect, useRef } from 'react'
import { paintKey } from './foxArt.js'
import { keyPosition } from './foxJourney.js'
import { shelf, revealTime } from './secretShelf.js'
import goldElephant from './gold-elephant.svg?inline'

const { x, y, width, height } = shelf
const split = 45 // seam between two of the painted spines
function ease(t) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

// The two halves of the book row slide into the sides of the cabinet.
function doors(g, background, t, reduced) {
  const open = ease((t - .92) / .6)
  if (open < 1) {
    if (reduced) {
      g.globalAlpha = 1 - open
      g.drawImage(background, x, y, width, height, 0, 0, width, height)
    } else {
      const left = split * open, right = (width - split) * open
      g.drawImage(background, x, y, split, height, -left, 0, split, height)
      g.drawImage(background, x + split, y, width - split, height, split + right, 0, width - split, height)
      g.fillStyle = '#eba84c'
      g.globalAlpha = Math.sin(open * Math.PI)
      g.fillRect(split - left - 1, 0, 1, height)
      g.fillRect(split + right, 0, 1, height)
    }
  }
  g.globalAlpha = .68 * (1 - ease((t - 1.4) / .35)) * open
  g.fillStyle = '#100a12'
  g.fillRect(0, 0, width, height)
  if (t >= 1.1) return
  const turn = ease((t - .58) / .24)
  g.globalAlpha = ease((t - .15) / .3) * (1 - ease((t - .84) / .25))
  g.translate(split, 50)
  const gleam = g.createRadialGradient(0, 0, 12, 0, 0, 34)
  gleam.addColorStop(0, '#ffb52eaa')
  gleam.addColorStop(1, '#ff931400')
  g.fillStyle = gleam
  g.fillRect(-34, -34, 68, 68)
  g.fillStyle = '#3a1d16'
  g.strokeStyle = '#ffcb5b'
  g.lineWidth = 2
  g.beginPath()
  g.arc(0, 0, 14, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.fillStyle = '#ffda73'
  g.beginPath()
  g.arc(0, -3, 4.2, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.moveTo(0, -6)
  g.lineTo(-4, 8)
  g.lineTo(4, 8)
  g.fill()
  g.globalAlpha *= ease((t - .42) / .16)
  if (!reduced) g.rotate(-.25 + 1.57 * turn)
  g.translate(-16, 0)
  g.scale(.68, .68)
  paintKey(g)
}

// Rasterize small gradients once rather than painting SVG paths and CSS
// gradients in the compositor on the first frame of the animation.
const software = { willReadFrequently: true }
function light(dot) {
  const g = dot.getContext('2d', software)
  const glow = g.createRadialGradient(38, 38, 0, 38, 38, 38)
  glow.addColorStop(0, '#fffbd4')
  glow.addColorStop(.14, '#fffbd4')
  glow.addColorStop(.23, '#ffd65f')
  glow.addColorStop(.53, '#ff941673')
  glow.addColorStop(1, '#ff941600')
  g.fillStyle = glow
  g.fillRect(0, 0, 76, 76)
}

// The dots move in painting pixels, without a canvas the size of the room.
function trace(dots, t) {
  for (let i = 0; i < dots.length; i++) {
    const u = (t - i * .023) / .59
    const dot = dots[i]
    if (u < 0 || u >= 1) {
      dot.style.visibility = 'hidden'
      continue
    }
    const a = ease(u)
    const dx = (keyPosition.x - x - split) * (1 - a)
    const dy = (keyPosition.y - y - 50) * (1 - a) - Math.sin(Math.PI * a) * (138 + 2 * i)
    dot.style.visibility = 'visible'
    dot.style.transform = `translate(${dx}px,${dy}px) scale(${1 - i * .09})`
  }
}

export default function GoldCabinet({ frame, openedAt, background, reduced }) {
  const figure = useRef(null)
  const overlay = useRef(null)
  const trail = useRef(null)
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  useLayoutEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = figure.current
      canvas.getContext('2d', software).drawImage(image, 0, 0, canvas.width, canvas.height)
    }
    image.src = goldElephant
    return () => { image.onload = null }
  }, [])
  useLayoutEffect(() => {
    const canvas = overlay.current
    const g = canvas.getContext('2d', software)
    const dots = trail.current.children
    if (!reduced && performance.now() / 1000 - openedAt < 1) {
      trail.current.hidden = false
      for (const dot of dots) light(dot)
    }
    let raf
    function paint() {
      const t = performance.now() / 1000 - openedAt
      if (!reduced && t < 1) trace(dots, t)
      else trail.current.hidden = true
      g.setTransform(3, 0, 0, 3, 0, 0)
      g.clearRect(0, 0, width, height)
      g.save()
      doors(g, background.current, t, reduced)
      g.restore()
      if (t >= revealTime && !reduced) {
        for (let i = 0; i < 9; i++) {
          const age = (t - revealTime - i * .095) / .72
          if (age <= 0 || age >= 1) continue
          g.save()
          const angle = 2.4 * i
          const r = Math.sin(age * Math.PI) * 5
          g.translate(47 + 35 * Math.cos(angle), 46 + 35 * Math.sin(angle))
          g.fillStyle = '#fff9b3'
          g.beginPath()
          for (let k = 0; k < 8; k++) {
            const size = k % 2 ? .24 * r : r
            g.lineTo(size * Math.cos(k * Math.PI / 4), size * Math.sin(k * Math.PI / 4))
          }
          g.fill()
          g.restore()
        }
      }
      if (t < (reduced ? 1.8 : 3.2)) raf = requestAnimationFrame(paint)
      else canvas.style.display = 'none'
    }
    paint()
    return () => cancelAnimationFrame(raf)
  }, [openedAt, reduced, background])

  return <div className="gold-cabinet" aria-hidden="true" style={{
    position: 'absolute', width, height, transformOrigin: '0 0', transform: `scale(${scale})`,
    left: (frame.fw - 1917 * scale) / 2 + x * scale,
    top: (frame.fh - 1080 * scale) / 2 + y * scale,
  }}>
    <canvas className="gold-figure" ref={figure} width={3 * width} height={3 * height} style={{ width, height }} />
    <canvas ref={overlay} width={3 * width} height={3 * height}
      style={{ position: 'absolute', inset: 0, width, height }} />
    <div ref={trail}>{Array.from({ length: 10 }, (_, i) =>
      <canvas key={i} width="76" height="76" style={{ position: 'absolute', left: split - 19, top: 31,
        width: 38, height: 38, willChange: 'transform' }} />
    )}</div>
  </div>
}
