import { memo, useEffect, useRef, useState } from 'react'
import { fireEnabled } from './fireplaceFire.jsx'
import { flicker } from './fireCore.js'
import PairsCat from './PairsCat.jsx'
import './pairsHearth.css'

// Coordinates in the 1672 × 941 painting, following the two loops of wire.
const bulbs = [
  [252, 27, 8], [155, 51, 6], [91, 30, 11], [38, 118, 6],
  [101, 124, 11], [64, 202, 6], [71, 262, 9], [0, 231, 9],
]
const steady = new URLSearchParams(location.search).get('lights') === 'steady'
const crackle = 'pairs-fire.mp3'

// A flame is anchored behind the log. The base, bend and tip move with
// different delays so a curl travels upwards as the hot gas rises.
function tongue(ctx, time, x, y, width, height, phase, paint) {
  const t = time * 4.2 + phase
  const h = height * (1 + .14 * Math.sin(t) + .09 * Math.sin(1.71 * t + phase))
  const bend = width * .55 * Math.sin(t + 1.8)
  const tip = width * (.64 * Math.sin(t + .2) + .29 * Math.sin(t * 2.2))
  const neck = width * (.55 + .15 * Math.cos(t * 1.3))
  ctx.fillStyle = paint
  ctx.beginPath()
  ctx.moveTo(x - width, y)
  ctx.bezierCurveTo(x - width * 1.4, y - h * .32, x + bend - neck, y - h * .36, x + bend - neck, y - h * .58)
  ctx.bezierCurveTo(x + bend - neck, y - h * .74, x + tip - width * .4, y - h * .83, x + tip, y - h)
  ctx.bezierCurveTo(x + tip - width * .2, y - h * .81, x + bend + neck, y - h * .74, x + bend + neck, y - h * .56)
  ctx.bezierCurveTo(x + bend + neck, y - h * .38, x + width * 1.4, y - h * .31, x + width, y)
  ctx.fill()
}

function paintFire(canvas) {
  // Prefer software rasterization for this small clipped strip. Cold GPU
  // setup for the moving gradients can block the whole deal on first entry.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  // Only this narrow strip of the hearth needs to change. Draw in artwork pixels.
  ctx.setTransform(1.5, 0, 0, 1.5, -1524 * 1.5, 0)
  const log = new Path2D('M1548 252 L1593 220 L1672 308 V28 H1548 Z')
  const haze = ctx.createRadialGradient(1662, 183, 4, 1662, 183, 130)
  haze.addColorStop(0, '#fa6703')
  haze.addColorStop(.63, '#d54102a1')
  haze.addColorStop(1, '#cf330000')
  const amber = ctx.createLinearGradient(0, 90, 0, 260)
  amber.addColorStop(0, '#ff7703bd')
  amber.addColorStop(.55, '#ffb312e6')
  amber.addColorStop(1, '#ffd24a')
  const gold = ctx.createLinearGradient(0, 130, 0, 260)
  gold.addColorStop(0, '#ffb913db')
  gold.addColorStop(1, '#fff293')
  return t => {
    ctx.clearRect(1524, 0, 148, 444)
    const heat = flicker(t)
    ctx.save()
    ctx.clip(log)
    ctx.fillStyle = haze
    ctx.fillRect(1548, 28, 124, 280)
    tongue(ctx, t, 1652, 296, 36, 200 + heat * 22, 0, amber)
    tongue(ctx, t, 1615, 247, 25, 115, 3.2, amber)
    tongue(ctx, t, 1671, 313, 24, 178, 7.8, gold)
    tongue(ctx, t, 1584, 250, 16, 62, 1.9, gold)
    tongue(ctx, t, 1637, 282, 27, 142, 1.2, gold)
    tongue(ctx, t, 1654, 298, 20, 98 + heat * 23, 4.1, '#fff6b8db')
    tongue(ctx, t, 1614, 253, 14, 53, 5.2, '#fff298')
    ctx.restore()

    ctx.fillStyle = '#ffdb69'
    for (let i = 0; i < 10; i++) {
      const age = (t / (1.72 + (i % 4) * .27) + i * .618) % 1
      const x = 1620 + 34 * Math.sin(i * 7.8) - age * 32 + 11 * Math.sin(8 * age + i)
      const y = 273 - (i % 3) * 32 - age * (156 + 45 * Math.cos(i))
      ctx.globalAlpha = .9 * Math.sin(Math.PI * age)
      ctx.beginPath()
      ctx.ellipse(x, y, 1.15, 2.7, .45 * Math.sin(i + age * 6), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

function Fire({ sceneSounds }) {
  const ref = useRef(null)
  // The hearth stays audible when the picture is still or cropped. Start
  // on the first visible frame, once per visit even under StrictMode.
  useEffect(() => {
    let start
    function syncSound() {
      cancelAnimationFrame(start)
      if (document.hidden) sceneSounds.stop(crackle)
      else start = requestAnimationFrame(() => {
        sceneSounds.play(crackle, { loop: true, volume: .095 })
      })
    }
    syncSound()
    document.addEventListener('visibilitychange', syncSound)
    return () => {
      cancelAnimationFrame(start)
      document.removeEventListener('visibilitychange', syncSound)
      sceneSounds.stop(crackle, .48)
    }
  }, [sceneSounds])

  useEffect(() => {
    const canvas = ref.current
    const draw = paintFire(canvas)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false, frame = 0, last = 0
    function tick(now) {
      if (now - last >= 32) {
        draw(now / 1000)
        last = now
      }
      frame = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (canvas.isConnected && visible && !reduce.matches && !document.hidden) frame = requestAnimationFrame(tick)
      else canvas.getContext('2d').clearRect(1524, 0, 148, 444)
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(canvas)
    reduce.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      reduce.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(frame)
    }
  }, [])
  return <canvas className="pairs-fire" width={222} height={666} ref={ref} aria-hidden="true" />
}

// Match the painting's max() dimensions in pairs.css. The 41/40 entrance
// scale needs whole device pixels on both axes to avoid a cold raster stall.
// Only the entrance depends on this choice. Resizing must not restart it.
function canZoomOnEntry() {
  const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr } = window
  const width = Math.max(w, 1.64 * h) * dpr
  const height = Math.max(h, .49 * w) * dpr
  return width % 40 === 0 && height % 40 === 0
}

export default memo(function PairsHearth({ catRef, sceneSounds }) {
  const [zoom] = useState(canZoomOnEntry)
  return (
    <div className={zoom ? 'pairs-hearth' : 'pairs-hearth fade-only'}>
      {fireEnabled && <Fire sceneSounds={sceneSounds} />}
      {!steady && bulbs.map(([x, y, r], i) => (
        <i key={i} className="pairs-bulb" style={{
          left: x / 1672 * 100 + '%', top: y / 941 * 100 + '%',
          width: r * 12 / 1672 * 100 + '%', animationDelay: (i * .53 - 5) + 's',
          backgroundPositionX: i / (bulbs.length - 1) * 100 + '%',
        }} />
      ))}
      <PairsCat ref={catRef} sceneSounds={sceneSounds} />
    </div>
  )
})
