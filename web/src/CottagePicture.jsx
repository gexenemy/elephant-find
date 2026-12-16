import { useEffect, useLayoutEffect, useRef } from 'react'
import { quietPainting } from './roomLife.js'

// Coordinates in the visible 287 × 105 portion of the painting.
const width = 287, height = 105
const panes = new Path2D(
  'M85.4 72 L90.6 71.8 L90.5 77.5 L85.3 77.6 Z ' +
  'M93 71.8 L98 71.7 L98 77.5 L93 77.5 Z ' +
  'M85.3 79.4 L90.5 79.3 L90.5 84.9 L85.3 84.8 Z ' +
  'M93 79.4 L98 79.2 L98 84.7 L93 84.9 Z')

function drawSmoke(ctx, time) {
  // Successive soft wisps follow the curve of the smoke already painted in the sky.
  const lifetime = 2.45
  for (let i = 0; i < 17; i++) {
    const age = (time - i * 0.18) / lifetime
    if (age <= 0 || age >= 1) continue
    const radius = 2.4 + 5.2 * age
    const x = 74.4 + 18 * age * age + (0.6 + 2.2 * age) * Math.sin(age * 9 + i * 0.43)
    const y = 24.5 - age * 29
    const mist = ctx.createRadialGradient(x, y, 0, x, y, radius)
    mist.addColorStop(0, 'rgba(249,215,179,0.65)')
    mist.addColorStop(0.5, 'rgba(228,202,192,0.3)')
    mist.addColorStop(1, 'rgba(212,193,192,0)')
    ctx.globalAlpha = Math.sin(Math.PI * age) ** 0.8
    ctx.fillStyle = mist
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
}

// A passer-by briefly interrupts the lamplight, behind the painted window bars.
function passWindow(ctx, t) {
  ctx.scale(2, 2)
  ctx.clip(panes)
  const lit = Math.min(1, t / 0.56, (3 - t) / 0.88)
  const u = Math.max(0, Math.min(1, (t - 0.48) / 1.86))
  ctx.fillStyle = '#ffdb81'
  ctx.globalAlpha = 0.52 * lit
  ctx.fillRect(84, 70, 16, 16)
  const x = 80 + 24 * u
  const y = 76.5 + 0.48 * Math.cos(6 * Math.PI * u)
  ctx.globalAlpha = 0.72 * lit
  ctx.fillStyle = '#613320'
  ctx.beginPath()
  ctx.ellipse(x, y, 2.18, 2.6, -0.15, 0, 2 * Math.PI)
  ctx.moveTo(x + 4.3, y + 7)
  ctx.ellipse(x, y + 7, 4.3, 5.2, 0, 0, 2 * Math.PI)
  ctx.fill()
}

export default function CottagePicture({ sceneSounds, frame, links }) {
  const overlay = useRef(null)
  const raf = useRef(0)
  useLayoutEffect(() => links?.life.register('cottage', () => {
    if (!raf.current) return quietPainting(overlay.current, 3, passWindow)
  }), [links])
  useEffect(() => {
    return () => {
      sceneSounds.stop('cottage-crackle.wav')
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [sceneSounds])
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const play = () => {
    if (raf.current) return
    sceneSounds.play('cottage-crackle.wav')
    const ctx = overlay.current.getContext('2d')
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    const start = performance.now()
    const tick = now => {
      const t = (now - start) / 1000
      ctx.clearRect(0, 0, width, height)
      if (t >= 5.4) {
        raf.current = 0
        return
      }
      drawSmoke(ctx, t)
      const fade = Math.min(1, t / 0.55, (5.4 - t) / 1.15)
      ctx.globalAlpha = fade * (0.31 + 0.16 * Math.sin(t * 4.3) + 0.07 * Math.sin(t * 8.1))
      ctx.fillStyle = '#fff1aa'
      ctx.fill(panes)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  return <button data-room-object="" aria-label="Оживить картину над камином" onClick={play} style={{
    position: 'absolute', background: 'transparent', border: 0, padding: 0, cursor: 'pointer',
    left: (frame.fw - 1917 * scale) / 2 + 1180 * scale - frame.ox,
    top: (frame.fh - 1080 * scale) / 2 - frame.oy,
    width: width * scale, height: height * scale,
    // Keep the horse and lantern in front of the bottom edge clickable.
    clipPath: 'polygon(0 0,100% 0,100% 74%,92% 74%,85% 100%,50% 100%,50% 91%,37% 91%,37% 100%,0 100%)',
  }}>
    <canvas ref={overlay} width={width * 2} height={height * 2}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
  </button>
}
