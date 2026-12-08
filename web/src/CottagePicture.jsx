import { useEffect, useRef } from 'react'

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

export default function CottagePicture({ frame }) {
  const overlay = useRef(null)
  const crackle = useRef(null)
  const raf = useRef(0)
  useEffect(() => {
    const sound = crackle.current
    return () => {
      sound.pause()
      cancelAnimationFrame(raf.current)
      raf.current = 0
    }
  }, [])
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const play = () => {
    if (raf.current) return
    crackle.current.currentTime = 0
    crackle.current.play().catch(error => {
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') console.warn('Cottage crackle:', error)
    })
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
  return <button aria-label="Оживить домик над камином" onClick={play} style={{
    position: 'absolute', background: 'transparent', border: 0, padding: 0, cursor: 'pointer',
    left: (frame.fw - 1917 * scale) / 2 + 1180 * scale - frame.ox,
    top: (frame.fh - 1080 * scale) / 2 - frame.oy,
    width: width * scale, height: height * scale,
    // Keep the horse and lantern in front of the bottom edge clickable.
    clipPath: 'polygon(0 0,100% 0,100% 74%,92% 74%,85% 100%,50% 100%,50% 91%,37% 91%,37% 100%,0 100%)',
  }}>
    <audio ref={crackle} src="sounds/cottage-crackle.wav" preload="auto" />
    <canvas ref={overlay} width={width * 2} height={height * 2}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
  </button>
}
