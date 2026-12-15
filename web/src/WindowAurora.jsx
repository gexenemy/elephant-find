import { useLayoutEffect, useRef } from 'react'
import { BOX, PANES, windowGlassLayout } from './windowGlass.js'
import { AURORA_SOUND, DURATION, intensity } from './aurora.js'
import { DURATION as MIDNIGHT } from './midnight.js'
import { drawMidnightSky } from './midnightSky.js'

const WIDTH = BOX.x1 - BOX.x0
const HEIGHT = 248 // only the sky, down to the mountain ridge
const software = { willReadFrequently: true }

function layer(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', software)
}

// Preserve the moon and the fine silhouette of the painted fir. Use a single
// read of the small crop, in the same coordinates as the snow and frost.
function skyMask(image) {
  const ctx = layer(WIDTH, HEIGHT)
  const glass = new Path2D()
  for (const pane of PANES.slice(0, 4)) {
    glass.moveTo(...pane[0])
    for (const p of pane) glass.lineTo(...p)
    glass.closePath()
  }
  ctx.translate(-BOX.x0, -BOX.y0)
  ctx.clip(glass)
  ctx.drawImage(image, 0, 0)
  const mask = ctx.getImageData(0, 0, WIDTH, HEIGHT)
  const pixels = mask.data
  for (let y = BOX.y0, i = 0; y < BOX.y0 + HEIGHT; y++) {
    for (let x = BOX.x0; x < BOX.x1; x++, i += 4) {
      if (!pixels[i + 3]) continue
      const blue = pixels[i + 2]
      const tree = y > 178 && x < 111 ? Math.min((blue - 124) / 30, (blue - pixels[i] - 60) / 40) : 1
      const moon = (Math.hypot(x - 150, y - 158) - 19) / 10
      const horizon = (311 + Math.abs(x - 148) * .23 - y) / 34
      pixels[i + 3] *= Math.max(0, Math.min(1, tree, moon, horizon))
    }
  }
  ctx.putImageData(mask, 0, 0)
  return ctx.canvas
}

// Each sheet is seen edge-on. Store one colour profile per ray, with
// a bright lower edge, a soft halo below it and long, fading rays above.
function ray(stops) {
  const ctx = layer(1, 256)
  const ramp = ctx.createLinearGradient(0, 0, 0, 256)
  for (const [at, color] of stops) ramp.addColorStop(at, color)
  ctx.fillStyle = ramp
  ctx.fillRect(0, 0, 1, 256)
  const values = ctx.getImageData(0, 0, 1, 256).data
  for (let k = 0; k < values.length; k += 4) {
    const alpha = values[k + 3] / 255
    values[k] *= alpha
    values[k + 1] *= alpha
    values[k + 2] *= alpha
  }
  return values
}

function prepareSky(image) {
  const green = ray([[0, '#4b5cfe00'], [.28, '#694fff18'], [.52, '#20bbb940'],
    [.73, '#09f388b2'], [.82, '#21ff98df'], [.845, '#81ffbceb'], [.88, '#0fef8060'], [1, '#23edb200']])
  const violet = ray([[0, '#674eff00'], [.35, '#7355ff29'], [.65, '#954bfea0'],
    [.79, '#bf60ffd8'], [.84, '#dfa6ffef'], [.89, '#b657ff60'], [1, '#683cff00']])
  const sky = layer(WIDTH * 2, HEIGHT * 2)
  sky.scale(2, 2)
  const night = sky.createLinearGradient(0, 0, 0, HEIGHT)
  night.addColorStop(0, '#040d28f0')
  night.addColorStop(.64, '#031333ee')
  night.addColorStop(1, '#28317844')
  sky.fillStyle = night
  sky.fillRect(0, 0, WIDTH, HEIGHT)
  for (let i = 1; i < 53; i++) {
    const x = (97 * i) % WIDTH, y = 9 + (i * 43.6) % 204
    sky.fillStyle = i % 4 ? '#b9dcffa0' : '#fffee7'
    sky.beginPath()
    sky.arc(x, y, .35 + (i % 5) * .14, 0, 2 * Math.PI)
    sky.fill()
  }
  sky.globalCompositeOperation = 'destination-in'
  sky.drawImage(skyMask(image), 0, 0)
  const frame = sky.getImageData(0, 0, WIDTH * 2, HEIGHT * 2)
  return { green, violet, frame, background: frame.data.slice() }
}

// Rasterise into one reusable buffer. Skewing hundreds of separate strips
// with drawImage would stall the main thread.
function curtain(frame, ray, t, violet) {
  const { sin, cos } = Math
  const { width, height, data } = frame
  const tilt = violet ? -.085 : .12
  const breeze = sin(t * .81)
  for (let i = -32; i < width + 32; i++) {
    const x = i * .5
    const fold = .083 * x + 1.33 * sin(t * .68 + .039 * x) + (violet ? 3 : 0)
    const u = x + 7 * sin(fold)
    const edge = violet
      ? 174 + 24 * cos(.035 * u + 1.15 * breeze) + 10 * sin(fold)
      : 102 + 40 * sin(.031 * u - 1 + .68 * breeze) + 13 * sin(fold + .67) + .27 * u
    const shimmer = .52 + .19 * sin(fold * 4 + t) + .15 * sin(.56 * i + 2.6 * cos(.15 * i) - t)
      + .14 * cos(1.35 * i + 2 * sin(.37 * i) + .8 * t)
    const size = (violet ? 94 : 121) + 25 * sin(fold - .62 * t) + 45 * shimmer
    const wave = .5 + .5 * sin(.053 * u - 1.17 * t)
    const ridge = (.5 - .5 * cos(fold)) ** 4
    const light = (violet ? .76 : 1) * (.67 + .33 * shimmer) * (.53 + .32 * wave + .43 * ridge)
    const top = 2 * (edge - .84 * size)
    const end = Math.min(height, top + 2 * size)
    const step = 128 / size
    for (let j = Math.max(0, Math.ceil(top)); j < end; j++) {
      const col = i + Math.round(tilt * (j - 240))
      if (col < 0 || col >= width) continue
      const k = (j * width + col) * 4
      const p = Math.floor((j - top) * step) * 4
      data[k] += ray[p] * light
      data[k + 1] += ray[p + 1] * light
      data[k + 2] += ray[p + 2] * light
    }
  }
}

function draw(ctx, art, time) {
  art.frame.data.set(art.background)
  curtain(art.frame, art.violet, time, true)
  curtain(art.frame, art.green, time, false)
  ctx.putImageData(art.frame, 0, 0)
}

export default function WindowAurora({ frame, background, aurora, reduced, sceneSounds, onSecret }) {
  const ref = useRef(null)
  const { left, top, w, s } = windowGlassLayout(frame)
  useLayoutEffect(() => {
    const canvas = ref.current
    let ctx, art, raf = 0, start, previous, fireworks = false
    function stop() {
      if (!raf) return
      cancelAnimationFrame(raf)
      raf = 0
      aurora.level = 0
      canvas.style.opacity = '0'
      ctx.clearRect(0, 0, WIDTH, HEIGHT)
      if (!fireworks) sceneSounds.stop(AURORA_SOUND)
      fireworks = false
    }
    function tick(now) {
      const t = Math.max(0, (now - start) / 1000)
      if (t >= (fireworks ? MIDNIGHT : DURATION)) return stop()
      const opacity = fireworks ? Math.min(1, t / 1.35, (MIDNIGHT - t) / 1.4) : intensity(t)
      aurora.level = fireworks ? 0 : opacity
      aurora.time = reduced ? 2 : t
      if (opacity !== 1 || canvas.style.opacity !== '1') canvas.style.opacity = String(opacity)
      // The sky moves slowly. Keep the 3D layer independent of its cadence.
      if (previous === null || (!reduced && now - previous >= 32)) {
        if (fireworks) drawMidnightSky(ctx, art, t, reduced)
        else draw(ctx, art, aurora.time)
        previous = now
      }
      raf = requestAnimationFrame(tick)
    }
    function begin(now, celebrate) {
      if (raf || document.hidden || !background.current?.naturalWidth) return
      start = now
      fireworks = celebrate
      previous = null
      if (!fireworks) {
        sceneSounds.play(AURORA_SOUND, { volume: .42 })
        onSecret?.('aurora')
      }
      ctx ??= canvas.getContext('2d', software)
      ctx.setTransform(2, 0, 0, 2, 0, 0)
      art ??= prepareSky(background.current)
      raf = requestAnimationFrame(tick)
    }
    aurora.play = () => begin(performance.now(), false)
    aurora.fireworks = seconds => {
      stop()
      begin(seconds * 1000, true)
    }
    aurora.clearFireworks = () => { if (fireworks) stop() }
    document.addEventListener('visibilitychange', stop)
    window.addEventListener('blur', stop)
    return () => {
      document.removeEventListener('visibilitychange', stop)
      window.removeEventListener('blur', stop)
      aurora.play = aurora.fireworks = aurora.clearFireworks = null
      stop()
    }
  }, [aurora, background, reduced, sceneSounds, onSecret])
  return <canvas ref={ref} className="window-aurora" aria-hidden="true"
    width={WIDTH * 2} height={HEIGHT * 2}
    style={{ position: 'absolute', pointerEvents: 'none', left, top, width: w, height: HEIGHT * s, opacity: 0 }} />
}
