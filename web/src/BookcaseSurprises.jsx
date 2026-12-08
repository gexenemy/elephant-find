import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { bookDomino } from './bookDomino.js'
import { bookBookmark } from './bookBookmark.js'
import { bookFox } from './bookFox.js'

const rows = [bookDomino, bookBookmark, bookFox]
const left = Math.min(...rows.map(row => row.bounds[0]))
const top = Math.min(...rows.map(row => row.bounds[1]))
const width = Math.max(...rows.map(row => row.bounds[2])) - left
const height = Math.max(...rows.map(row => row.bounds[3])) - top

// The books are painted into the room. Keep their animated layer below the 3D clock and plant.
export default function BookcaseSurprises({ ref, frame, background }) {
  const canvas = useRef(null)
  const knocks = useRef(null)
  const rustle = useRef(null)
  const footsteps = useRef(null)
  const active = useRef(new Map())
  const raf = useRef(0)
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const density = Math.min(3, scale * window.devicePixelRatio)

  useImperativeHandle(ref, () => {
    function paint(now) {
      raf.current = 0
      const el = canvas.current
      const ctx = el.getContext('2d')
      const sx = el.width / width
      const sy = el.height / height
      ctx.setTransform(sx, 0, 0, sy, -left * sx, -top * sy)
      ctx.clearRect(left, top, width, height)
      for (const [row, play] of active.current) {
        const t = (now - play.startTime) / 1000
        if (t >= play.duration) {
          if (play.reduced) play.sound?.pause()
          active.current.delete(row)
          continue
        }
        ctx.save()
        row.draw(ctx, t, play.state, background.current, play.reduced)
        ctx.restore()
      }
      if (active.current.size) raf.current = requestAnimationFrame(paint)
    }

    return {
      press(event) {
        if (event.button !== 0 || !background.current?.naturalWidth) return
        const rect = canvas.current.getBoundingClientRect()
        const x = left + (event.clientX - rect.left) * width / rect.width
        const y = top + (event.clientY - rect.top) * height / rect.height
        const row = rows.find(candidate => candidate.hit(x, y))
        if (!row || active.current.has(row)) return
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const sound = row === bookDomino ? knocks.current : row === bookBookmark ? rustle.current : footsteps.current
        // In the shorter scene the fox appears at the pot at 0.86 s, on the last footfall.
        sound.currentTime = row === bookFox && reduced ? 1.84 : 0
        sound.play().catch(error => {
          if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn('Bookcase sound:', error)
        })
        active.current.set(row, {
          state: row.start(x, y),
          startTime: performance.now(),
          duration: reduced ? row.reducedDuration ?? row.duration : row.duration,
          reduced, sound,
        })
        if (!raf.current) raf.current = requestAnimationFrame(paint)
      },
    }
  }, [background])

  useLayoutEffect(() => {
    const playing = active.current
    const sounds = [knocks.current, rustle.current, footsteps.current]
    footsteps.current.volume = 0.42
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      playing.clear()
      for (const sound of sounds) sound.pause()
    }
  }, [])

  return <>
    <audio ref={knocks} src="sounds/book-domino.wav" preload="auto" />
    <audio ref={rustle} src="sounds/book-ribbon.wav" preload="auto" />
    <audio ref={footsteps} src="sounds/cue-02.mp3" preload="auto" />
    <canvas ref={canvas} className="bookcase-art" aria-hidden="true"
      width={Math.max(1, Math.round(width * density))} height={Math.max(1, Math.round(height * density))}
      style={{
        position: 'absolute', pointerEvents: 'none',
        left: (frame.fw - 1917 * scale) / 2 + left * scale,
        top: (frame.fh - 1080 * scale) / 2 + top * scale,
        width: width * scale, height: height * scale,
      }} />
  </>
}
