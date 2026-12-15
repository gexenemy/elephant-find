import { useEffect, useLayoutEffect, useRef } from 'react'
import { prepareSleighMotion } from './sleighMotion.js'
import { PAW_SOUNDS } from './sceneSounds.js'
import { BOX, PANES, windowGlassLayout, windowPaneAt } from './windowGlass.js'
import { FIRST_AT, HIGH_FIVE_SOUND, HOLD, LAST, PRINTS, REPLY_DURATION, STEP } from './highFive.js'
import { highFive, invitation } from './highFiveArt.js'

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

// Rasterize the two gradients once on tiny software canvases. Drawing them
// directly under the window clip can stall the first frame of the streak.
function prepareStar() {
  function part(width, height, x, y) {
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = height * 2
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.scale(2, 2)
    ctx.translate(x, y)
    return ctx
  }

  const tail = part(39, 5, 38, 2.5)
  const streak = tail.createLinearGradient(-37, 0, 0, 0)
  streak.addColorStop(0, 'rgba(152,210,255,0)')
  streak.addColorStop(1, '#ebfaff')
  tail.fillStyle = streak
  tail.beginPath()
  tail.moveTo(-37, 0)
  tail.lineTo(0, -1.25)
  tail.lineTo(0, 1.25)
  tail.fill()

  const head = part(18, 18, 9, 9)
  const halo = head.createRadialGradient(0, 0, 0, 0, 0, 8)
  halo.addColorStop(0, '#fffde2')
  halo.addColorStop(0.2, '#fffccd')
  halo.addColorStop(1, 'rgba(175,223,255,0)')
  head.fillStyle = halo
  head.fillRect(-8, -8, 16, 16)
  return { tail: tail.canvas, head: head.canvas }
}

// A single silver streak passes behind the sash, below the moon. Work in the
// painting's coordinates so both ends stay on the glass at any aspect ratio.
let star
function drawStar(ctx, k, age) {
  star ??= prepareStar()
  const u = age / 1.32
  const x = 52 + 133 * u
  const y = 116 + 102 * u
  const tail = Math.min(1, u * 5)
  ctx.save()
  ctx.scale(k, k)
  ctx.translate(x - BOX.x0, y - BOX.y0)
  ctx.rotate(Math.atan2(102, 133))
  ctx.globalAlpha = Math.min(1, u * 6, (1 - u) * 4) * 0.9
  // Stretch the tail away from the head without distorting the round halo.
  ctx.drawImage(star.tail, -38 * tail, -2.5, 39 * tail, 5)
  ctx.drawImage(star.head, -9, -9, 18, 18)
  ctx.restore()
}

// Alternate paws on the actual panes, starting just above the sleeping cat.
const PAW_FADE_IN = 0.13
let paw, replyClip
function drawPaws(ctx, k, now, paws, audibleFrom) {
  if (!paw) {
    paw = new Path2D('M-9 5 Q-8 2 -5 0 C-3 -5 3 -5 5 0 Q11 5 8 8 C5 11 2 7 0 8 C-3 8 -10 12 -9 5Z')
    for (const [x, y, angle] of [[-9, -4, -0.5], [-3.4, -9, -0.2], [3.4, -9, 0.2], [9, -4, 0.5]]) {
      paw.moveTo(x + 2.65 * Math.cos(angle), y + 2.65 * Math.sin(angle))
      paw.ellipse(x, y, 2.65, 3.8, angle, 0, Math.PI * 2)
    }
  }
  const replyAge = paws.reply === null ? -1 : now - paws.reply
  let sound
  for (let i = paws.reduced ? LAST : 0; i < PRINTS.length; i++) {
    const start = paws.start + FIRST_AT + i * STEP
    const t = now - start
    const final = i === LAST
    const life = final ? HOLD : 1.65
    if (t <= 0 || t >= life) continue
    const [x, y, angle] = PRINTS[i]
    // Only the print fading in can sound. Never replay older steps after a stall.
    if (!paws.reduced && start >= audibleFrom && t < PAW_FADE_IN) sound = PAW_SOUNDS[i]
    if (final && replyAge >= 0.1) continue
    const opacity = Math.min(1, t / PAW_FADE_IN, (life - t) / (final ? .43 : .9))
    ctx.save()
    ctx.translate((x - BOX.x0) * k, (y - BOX.y0) * k)
    ctx.rotate(angle)
    const size = k * (final ? 1.17 : 1)
    ctx.scale(size, size)
    ctx.lineWidth = 1.15
    ctx.globalAlpha = 0.64 * opacity
    ctx.fillStyle = '#b7e5ff'
    ctx.fill(paw)
    ctx.strokeStyle = '#f0faff'
    ctx.globalAlpha = 0.93 * opacity
    ctx.stroke(paw)
    if (final) invitation(ctx, t, paws.reduced)
    ctx.restore()
  }
  if (replyAge >= 0 && replyAge < REPLY_DURATION) {
    const [x, y] = PRINTS[LAST]
    ctx.save()
    ctx.translate((x - BOX.x0) * k, (y - BOX.y0) * k)
    ctx.scale(k, k)
    // The paw reaches from behind the horizontal bar, never across the pane below.
    if (!replyClip) {
      replyClip = new Path2D()
      for (const [px, py] of PANES[windowPaneAt(x, y)]) replyClip.lineTo(px - x, py - y)
      replyClip.closePath()
    }
    ctx.clip(replyClip)
    highFive(ctx, replyAge, paws.reduced)
    ctx.restore()
  }
  return sound
}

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

export default function WindowSnow({ sceneSounds, frame, interactive, links, paws }) {
  useEffect(() => () => sceneSounds.stop('santa-flight.mp3'), [sceneSounds])
  const ref = useRef(null)
  const flakes = useRef(null)
  if (!flakes.current) flakes.current = Array.from({ length: COUNT }, () => newFlake(false))
  const sleigh = useRef(null)
  const drawMovingTeam = useRef(null)
  const flightStart = useRef(null)
  const starStart = useRef(null)
  // Opening a card cancels the invitation without resizing or clearing the snow canvas.
  const activePaws = useRef(null)
  const pawAudioFrom = useRef(Infinity)
  useLayoutEffect(() => {
    if (!paws) return
    function cancel() {
      paws.begin(-Infinity)
      PAW_SOUNDS.forEach(id => sceneSounds.stop(id))
      sceneSounds.stop(HIGH_FIVE_SOUND)
    }
    activePaws.current = paws
    pawAudioFrom.current = performance.now() / 1000
    document.addEventListener('visibilitychange', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      document.removeEventListener('visibilitychange', cancel)
      window.removeEventListener('blur', cancel)
      activePaws.current = null
      cancel()
    }
  }, [paws, sceneSounds])

  useLayoutEffect(() => links?.life.register('star', () => {
    if (flightStart.current !== null) return
    starStart.current = performance.now()
    return () => { starStart.current = null }
  }), [links])

  function launch() {
    if (flightStart.current !== null || !sleigh.current?.naturalWidth) return
    drawMovingTeam.current ??= prepareSleighMotion(sleigh.current)
    flightStart.current = performance.now()
    sceneSounds.play('santa-flight.mp3')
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
      if (starStart.current !== null) {
        const age = (now - starStart.current) / 1000
        if (age >= 1.32) starStart.current = null
        else if (age > 0) drawStar(ctx, k, age)
      }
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
      const trail = activePaws.current
      if (trail?.active(t)) {
        const contact = trail.advance(t)
        const sound = drawPaws(ctx, k, t, trail, pawAudioFrom.current)
        if (sound) {
          pawAudioFrom.current = t
          sceneSounds.play(sound)
        }
        if (contact) sceneSounds.play(HIGH_FIVE_SOUND, { volume: .42 })
      }
      ctx.restore()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [w, h, s, sceneSounds])

  return <>
    <img ref={sleigh} hidden alt="" src="ui/santa-sleigh.webp" />
    {interactive && <button data-room-object="" aria-label="Позвать Санту" onClick={launch} style={{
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
