import { useEffect, useRef } from 'react'
import { prepareSleighMotion } from './sleighMotion.js'
import { BOX, PANES, windowGlassLayout } from './windowGlass.js'

/**
 * Light snow behind the window glass of the painted room, glinting in the moonlight.
 *
 * A small 2D canvas over the painting (under the 3D canvas), placed over the window only.
 * Flakes live in painting pixels (bg is 1917×1080) and are clipped to the six glass panes,
 * so they pass behind the window bars. Pane quads come from tools/window_moon.py (same numbers).
 * URL: ?snow=0 turns it off, ?snowN=85 sets the number of flakes.
 *
 * A click on the moon sends the painted sleigh across the upper panes.
 */
const MOON = [150, 158] // moon centre in the painting
const MOON_HIT = 27 // click radius
const FLIGHT_SECONDS = 4.6
const SLEIGH_WIDTH = 77 // painting pixels

const q = new URLSearchParams(window.location.search)
export const snowEnabled = q.get('snow') !== '0'
const COUNT = Math.max(0, Number(q.get('snowN') ?? 85))

const rnd = (a, b) => a + Math.random() * (b - a)

function drawSleigh(ctx, image, drawMovingTeam, progress, k, reduce) {
  // Start and finish fully behind the jambs. The arc crests just left of the moon.
  const radius = SLEIGH_WIDTH / 2
  const x = reduce ? MOON[0] : BOX.x0 - radius + progress * (BOX.x1 - BOX.x0 + SLEIGH_WIDTH)
  const u = (x - 37) / (180 - 37)
  const y = 176 - 10 * u - 62 * u * (1 - u)
  const height = SLEIGH_WIDTH * image.naturalHeight / image.naturalWidth
  ctx.save()
  ctx.translate((x - BOX.x0) * k, (y - BOX.y0) * k)
  ctx.scale(k, k)
  if (reduce) {
    ctx.globalAlpha = Math.min(1, progress * 6, (1 - progress) * 6)
    ctx.drawImage(image, -radius, -height / 2, SLEIGH_WIDTH, height)
  } else {
    ctx.rotate(0.45 * Math.atan((-72 + 124 * u) / 143))
    drawMovingTeam(ctx, progress * FLIGHT_SECONDS, SLEIGH_WIDTH)
  }
  ctx.restore()
}

function newFlake(atTop) {
  const depth = Math.random() // 0 = far, 1 = near the glass
  return {
    x: rnd(BOX.x0 - 6, BOX.x1 + 6),
    y: atTop ? rnd(BOX.y0 - 20, BOX.y0 - 2) : rnd(BOX.y0, BOX.y1),
    r: 0.6 + depth * 1.2, // radius, painting px
    vy: 5 + depth * 13, // fall speed, px/s
    vx: rnd(-1.2, 0.6),
    sway: rnd(1, 3.5) * (0.5 + depth),
    sw: rnd(0.25, 0.8), // sway frequency, Hz
    ph: rnd(0, Math.PI * 2),
    a: 0.5 + depth * 0.45, // base opacity
    tw: rnd(0.6, 2.2), // twinkle frequency
    tph: rnd(0, Math.PI * 2),
  }
}

export default function WindowSnow({ frame, interactive }) {
  const ref = useRef(null)
  const flakes = useRef(null)
  if (!flakes.current) flakes.current = Array.from({ length: COUNT }, () => newFlake(false))
  const sleigh = useRef(null)
  const drawMovingTeam = useRef(null)
  const bells = useRef(null)
  const flightStart = useRef(null)
  useEffect(() => {
    const sound = bells.current
    return () => sound.pause()
  }, [])

  function launch() {
    if (flightStart.current !== null || !sleigh.current?.naturalWidth) return
    drawMovingTeam.current ??= prepareSleighMotion(sleigh.current)
    flightStart.current = performance.now()
    const sound = bells.current
    sound.currentTime = 0
    sound.play().catch(error => {
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') console.warn('Sleigh bells:', error)
    })
  }

  const { s, offX, offY, left, top, w, h } = windowGlassLayout(frame)

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    cv.width = Math.round(w * dpr)
    cv.height = Math.round(h * dpr)
    const ctx = cv.getContext('2d')
    const k = s * dpr // painting px -> canvas px
    const clip = new Path2D()
    for (const p of PANES) {
      clip.moveTo((p[0][0] - BOX.x0) * k, (p[0][1] - BOX.y0) * k)
      for (let i = 1; i < 4; i++) clip.lineTo((p[i][0] - BOX.x0) * k, (p[i][1] - BOX.y0) * k)
      clip.closePath()
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()

    const draw = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const t = now / 1000
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.save()
      ctx.clip(clip)
      if (flightStart.current !== null) {
        const progress = (now - flightStart.current) / (1000 * FLIGHT_SECONDS)
        if (progress >= 1) flightStart.current = null
        else drawSleigh(ctx, sleigh.current, drawMovingTeam.current, Math.max(0, progress), k, reduce)
      }
      for (const f of flakes.current) {
        if (!reduce) {
          f.y += f.vy * dt
          f.x += f.vx * dt
          if (f.y > BOX.y1 + 4) Object.assign(f, newFlake(true))
        }
        const x = f.x + Math.sin(t * f.sw * 2 * Math.PI + f.ph) * f.sway
        const y = f.y
        // moonlight: flakes near the moon are brighter and glint more often
        const dm = Math.hypot(x - MOON[0], y - MOON[1])
        const moon = Math.exp(-dm / 70)
        const tw = Math.sin(t * f.tw * 2 * Math.PI + f.tph)
        const glint = Math.pow(Math.max(0, tw), 14) * (0.35 + 0.65 * moon) // short bright flashes
        const alpha = Math.min(1, f.a * (0.75 + 0.25 * tw) * (0.85 + 0.5 * moon) + glint * 0.6)
        const cx = (x - BOX.x0) * k
        const cy = (y - BOX.y0) * k
        const r = f.r * k * (1 + glint * 0.35)
        // warm-white near the moon, cool-white elsewhere
        const g = Math.round(238 + 10 * moon)
        const b = Math.round(255 - 20 * moon)
        ctx.fillStyle = `rgba(${Math.round(225 + 30 * moon)},${g},${b},${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(cx, cy, Math.max(r, 0.5), 0, Math.PI * 2)
        ctx.fill()
        if (glint > 0.25 && f.r > 1.1) {
          // tiny four-point sparkle
          const L = r * (2.2 + 3 * glint)
          ctx.strokeStyle = `rgba(255,250,235,${(glint * 0.7).toFixed(3)})`
          ctx.lineWidth = Math.max(0.6, 0.35 * k)
          ctx.beginPath()
          ctx.moveTo(cx - L, cy); ctx.lineTo(cx + L, cy)
          ctx.moveTo(cx, cy - L); ctx.lineTo(cx, cy + L)
          ctx.stroke()
        }
      }
      ctx.restore()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [w, h, s])

  return <>
    <img ref={sleigh} hidden alt="" src="ui/santa-sleigh.webp" />
    <audio ref={bells} preload="auto" src="sounds/santa-flight.mp3" />
    {interactive && <button aria-label="Позвать Санту" onClick={launch} style={{
      position: 'absolute', zIndex: 1, pointerEvents: 'auto', cursor: 'pointer',
      background: 'transparent', border: 0, padding: 0, borderRadius: '50%',
      left: offX + (MOON[0] - MOON_HIT) * s, top: offY + (MOON[1] - MOON_HIT) * s,
      width: MOON_HIT * 2 * s, height: MOON_HIT * 2 * s,
    }} />}
    <canvas
      ref={ref}
      className="window-snow"
      style={{ position: 'absolute', left, top, width: w, height: h, pointerEvents: 'none' }}
    />
  </>
}
