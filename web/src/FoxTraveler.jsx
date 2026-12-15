import { useLayoutEffect, useRef } from 'react'
import { paintKey, paintTraveler } from './foxArt.js'

const width = 168, height = 126
const clamp = t => Math.max(0, Math.min(1, t))
const ease = t => { const x = clamp(t); return x * x * (3 - 2 * x) }
const peak = t => t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0

function glint(g, x, y, size) {
  if (size < .1) return
  g.save()
  g.translate(x, y)
  g.fillStyle = '#fff4af'
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? .26 * size : size
    g.lineTo(r * Math.cos(i * Math.PI / 4), 1.24 * r * Math.sin(i * Math.PI / 4))
  }
  g.fill()
  g.restore()
}

function glow(g, x, y, radius, alpha) {
  const ramp = g.createRadialGradient(x, y, 0, x, y, radius)
  ramp.addColorStop(0, '#ffdc72')
  ramp.addColorStop(.4, '#ffac35aa')
  ramp.addColorStop(1, '#ff872000')
  g.save()
  g.globalAlpha *= alpha
  g.fillStyle = ramp
  g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  g.restore()
}

function shadow(g, y, rx) {
  g.fillStyle = '#210e0b80'
  g.beginPath()
  g.ellipse(3, y, rx, 4, 0, 0, 2 * Math.PI)
  g.fill()
}

function tracks(g, t) {
  for (let i = 0; i < 3; i++) {
    const age = t - i * .12
    const alpha = peak(age / .48)
    if (alpha < .01) continue
    g.save()
    g.translate(12 + i * 18, -9 - i * 7 - (i % 2) * 9)
    g.rotate(.95)
    glow(g, 0, 0, 14, alpha)
    g.globalAlpha = alpha
    g.fillStyle = '#fff4b8'
    g.beginPath()
    g.ellipse(0, 2, 4, 3.2, 0, 0, Math.PI * 2)
    g.fill()
    for (let j = -1; j <= 1; j++) {
      g.beginPath()
      g.ellipse(j * 4, -4 + Math.abs(j), 1.4, 1.9, j * .3, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
}

function drawFox(g, view, reduced, paused) {
  const { spot, age, call, farewell } = view
  const leaving = farewell !== null
  const appear = leaving ? 1 : ease(age / .36)
  const happy = leaving ? ease(farewell / .19) : 0
  const hide = leaving ? ease((farewell - .34) / .42) : 0
  // Rest between short, staggered movements. A tap back at the books wakes him.
  const cycle = paused ? 0 : age % 4.2
  const motion = reduced || leaving ? 0 : peak(cycle / 1.48)
  const attention = leaving ? 0 : Math.max(peak(age / 1.04), peak(call / 1.08))
  g.save()
  g.scale(spot.scale * spot.facing, spot.scale)
  g.globalAlpha = appear * (1 - hide)
  shadow(g, 0, 29)
  if (attention) glow(g, 0, -29, 49, .62 * attention)
  if (!reduced) {
    g.translate(0, (1 - appear) * 15 + hide * 8)
    g.scale(1, 1 - .08 * (1 - appear) - .08 * hide)
  }
  paintTraveler(g, {
    happy,
    tilt: reduced ? 0 : .18 + .6 * motion - .94 * happy - attention,
    swish: motion * Math.sin(cycle * 7) + (reduced ? 0 : happy * .75),
    blink: reduced ? 0 : peak((cycle - .69) / .19),
  })
  if (!reduced && attention) {
    glint(g, -37, -37, 5.2 * attention)
    glint(g, 23, -52, 4.2 * attention)
  }
  g.restore()
  if (leaving && view.direction && !reduced) {
    g.save()
    g.scale(view.direction, 1)
    tracks(g, farewell - .1)
    g.restore()
  }
  if (paused) return null
  if (leaving || age < 1.1 || call < 1.1 || motion > 0) return 0
  return reduced ? null : 4.2 - cycle
}

function drawKey(g, view, reduced, canUnlock) {
  const t = Math.min(view.call, view.age)
  const shine = peak(t / 1.24)
  const land = ease(view.age / .44)
  g.save()
  g.globalAlpha = ease(view.age / .16)
  shadow(g, 9, 29)
  glow(g, -3, 0, 42, .24 + .71 * shine)
  // A pair of new glints signals that the key now has a matching lock.
  const cycle = view.age % 4
  if (canUnlock) {
    const light = reduced ? .7 : peak(cycle / 1.6)
    glow(g, 0, 0, 50, .31 + .45 * light)
    glint(g, -4, -18, 4 + light * 5)
    glint(g, 26, -11, 3 + light * 4)
  }
  if (!reduced) g.translate(0, -16 * (1 - land))
  g.rotate(.21 - (reduced ? 0 : .45 * (1 - land)))
  paintKey(g)
  if (!reduced) {
    glint(g, -25 + 52 * ease(t / 1.16), -2, 11 * shine)
    glint(g, -18, -12, 6 * peak((t - .62) / .73))
    glint(g, 26, -15, 5 * peak((t - .27) / .55))
  }
  g.restore()
  if (t < 1.4) return 0
  if (canUnlock && !reduced) return cycle < 1.6 ? 0 : 4 - cycle
  return null
}

// One small canvas behind real props. Only its position changes between stops.
export default function FoxTraveler({ frame, journey, reduced, sceneSounds, canUnlock, paused }) {
  const ref = useRef(null)
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const density = Math.max(1.5, Math.min(3, scale * window.devicePixelRatio))

  useLayoutEffect(() => {
    const canvas = ref.current
    const g = canvas.getContext('2d', { willReadFrequently: true })
    let timer, raf, anchor
    function stop() {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
    function schedule(delay) {
      timer = setTimeout(() => { raf = requestAnimationFrame(paint) }, delay * 1000)
    }
    function paint() {
      const view = journey.view(performance.now() / 1000)
      g.resetTransform()
      g.clearRect(0, 0, canvas.width, canvas.height)
      if (!view) return
      if (view.wait != null) return schedule(view.wait)
      const pos = view.spot ?? view.key
      if (pos !== anchor) {
        anchor = pos
        canvas.style.left = (frame.fw - 1917 * scale) / 2 + (pos.x - width / 2) * scale + 'px'
        canvas.style.top = (frame.fh - 1080 * scale) / 2 + (pos.y - 98) * scale + 'px'
      }
      g.scale(canvas.width / width, canvas.height / height)
      g.translate(width / 2, 98)
      let delay
      if (view.spot) delay = drawFox(g, view, reduced, paused)
      if (view.key) {
        g.translate(view.key.x - pos.x, view.key.y - pos.y)
        delay = drawKey(g, view, reduced, canUnlock)
      }
      if (delay != null) schedule(delay || .025)
    }
    function redraw() {
      stop()
      if (!document.hidden) paint()
    }
    function visibility() {
      if (document.hidden) sceneSounds.fox.stop()
      redraw()
    }
    journey.redraw = redraw
    document.addEventListener('visibilitychange', visibility)
    redraw()
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      journey.redraw = null
      stop()
    }
  }, [journey, sceneSounds, frame, scale, density, reduced, canUnlock, paused])

  return <canvas className="fox-traveler" ref={ref} aria-hidden="true"
    width={Math.round(width * density)} height={Math.round(height * density)}
    style={{ position: 'absolute', pointerEvents: 'none', width: width * scale, height: height * scale }} />
}
