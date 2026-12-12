import { useEffect, useLayoutEffect, useRef } from 'react'

// Coordinates in the 69 × 88 print, taken from the room painting.
const width = 69, height = 88
const head = new Path2D('M34 14 Q39 4 48 4 Q56 4 60 11 L65 16 L61 18 L61 22 Q57 25 52 24 Q45 22 40 19 Z')
const wing = new Path2D('M46 23 Q42 32 38 36 Q30 43 20 47 L6 54 L5 52 Q12 40 19 32 Q25 23 34 19 Q42 16 46 23 Z')

function canvas() {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

function cutout(source, path) {
  const layer = canvas()
  const ctx = layer.getContext('2d')
  ctx.clip(path)
  ctx.drawImage(source, 0, 0)
  return layer
}

function prepareBird(image) {
  const base = canvas()
  // Only the small working canvas needs CPU pixels. Avoid waiting for the GPU to read them back.
  const ctx = base.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 886, 174, width, height, 0, 0, width, height)
  const face = cutout(base, head)
  const feathers = cutout(base, wing)
  // Extend nearby paper and plumage into the narrow strips revealed by each moving part.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill(head)
  ctx.fill(wing)
  ctx.restore()
  const pixels = ctx.getImageData(0, 0, width, height)
  const data = pixels.data
  const neighbours = [-4, 4, -4 * width, 4 * width]
  for (;;) {
    const previous = data.slice()
    let filled = 0
    for (let i = 0; i < data.length; i += 4) {
      if (previous[i + 3] === 255) continue
      const adjacent = neighbours.map(d => i + d).filter(j => previous[j + 3] === 255)
      if (!adjacent.length) continue
      for (let c = 0; c < 3; c++) {
        data[i + c] = adjacent.reduce((sum, j) => sum + previous[j + c], 0) / adjacent.length
      }
      data[i + 3] = 255
      filled++
    }
    if (!filled) break
  }
  ctx.putImageData(pixels, 0, 0)
  return { base, face, feathers }
}

function drawPart(ctx, part, x, y, angle, scaleX = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scaleX, 1)
  ctx.drawImage(part, -x, -y)
  ctx.restore()
}

function ease(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

function drawBird(ctx, parts, turn, flap) {
  ctx.drawImage(parts.base, 0, 0)
  drawPart(ctx, parts.feathers, 40, 23, flap)
  drawPart(ctx, parts.face, 46, 20, -0.24 * turn, 1 - 0.15 * turn)
}

export default function BullfinchPicture({ sceneSounds, frame, background, active }) {
  useEffect(() => () => sceneSounds.stop('bullfinch.wav'), [sceneSounds])
  const output = useRef(null)
  const parts = useRef(null)
  const raf = useRef(0)
  // Prepare the crop when the painting loads, before the intro gives control to the player.
  // Use the same canvas and composite for the resting pose and every moving frame.
  // Switching between the scaled room image and a scaled crop changes pixel sampling.
  useLayoutEffect(() => {
    const image = background.current
    if (!image) return
    const init = () => {
      parts.current = prepareBird(image)
      drawBird(output.current.getContext('2d'), parts.current, 0, 0)
    }
    if (image.complete && image.naturalWidth) init()
    else image.addEventListener('load', init, { once: true })
    return () => {
      image.removeEventListener('load', init)
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [background])
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080) // .bg uses object-fit: cover
  const play = () => {
    if (raf.current || !parts.current) return
    sceneSounds.play('bullfinch.wav')
    const ctx = output.current.getContext('2d')
    const start = performance.now()
    const tick = now => {
      const t = (now - start) / 1000
      if (t >= 1.75) {
        drawBird(ctx, parts.current, 0, 0)
        raf.current = 0
        return
      }
      const turn = ease(t / 0.38) * (1 - ease((t - 1.12) / 0.63))
      const flap = (delay, duration) => Math.sin(Math.PI * ease((t - delay) / duration)) ** 2
      drawBird(ctx, parts.current, turn, 0.37 * flap(0.35, 0.55) + 0.23 * flap(0.90, 0.47))
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  return <button hidden={!active} disabled={!active} aria-label="Оживить снегиря" onClick={play} style={{
    position: 'absolute', background: 'transparent', border: 0, padding: 0, cursor: 'pointer',
    left: (frame.fw - 1917 * scale) / 2 + 876 * scale - frame.ox,
    top: (frame.fh - 1080 * scale) / 2 + 164 * scale - frame.oy,
    width: 90 * scale, height: 108 * scale,
  }}>
    <canvas ref={output} width={width} height={height} style={{
      position: 'absolute', left: 10 * scale, top: 10 * scale, width: width * scale, height: height * scale,
    }} />
  </button>
}
