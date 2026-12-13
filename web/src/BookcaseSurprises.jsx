import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { bookDomino } from './bookDomino.js'
import { bookBookmark } from './bookBookmark.js'
import { bookFox, peekFromBooks } from './bookFox.js'
import { quietPainting } from './roomLife.js'

const rows = [bookDomino, bookBookmark, bookFox]
const left = Math.min(...rows.map(row => row.bounds[0]))
const top = Math.min(...rows.map(row => row.bounds[1]))
const width = Math.max(...rows.map(row => row.bounds[2])) - left
const height = Math.max(...rows.map(row => row.bounds[3])) - top

// The books are painted into the room. Keep their animated layer below the 3D clock and plant.
export default function BookcaseSurprises({ sceneSounds, ref, frame, background, links }) {
  const canvas = useRef(null)
  const active = useRef(new Map())
  const raf = useRef(0)
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const density = Math.min(3, scale * window.devicePixelRatio)

  useLayoutEffect(() => links?.life.register('fox', () => {
    if (active.current.size) return
    return quietPainting(canvas.current, 2.22, (ctx, t) => {
      ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height)
      ctx.translate(-left, -top)
      peekFromBooks(ctx, t)
    })
  }), [links])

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
          if (play.reduced) sceneSounds.stop(play.sound)
          active.current.delete(row)
          continue
        }
        ctx.save()
        row.draw(ctx, t, play.state, background.current, play.reduced)
        ctx.restore()
      }
      if (active.current.size) raf.current = requestAnimationFrame(paint)
    }

    function rowAt(clientX, clientY) {
      if (!background.current?.naturalWidth) return
      const rect = canvas.current.getBoundingClientRect()
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return
      const x = left + (clientX - rect.left) * width / rect.width
      const y = top + (clientY - rect.top) * height / rect.height
      const row = rows.find(candidate => candidate.hit(x, y))
      if (row) return { row, x, y }
    }

    return {
      rowAt,
      press(event) {
        if (event.button !== 0) return
        const hit = rowAt(event.clientX, event.clientY)
        if (!hit) return
        const { row, x, y } = hit
        if (active.current.has(row)) return 'repeat'
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const sound = row === bookDomino ? 'book-domino.wav' : row === bookBookmark ? 'book-ribbon.wav' : 2
        // In the shorter scene the fox appears at the pot at 0.86 s, on the last footfall.
        sceneSounds.play(sound, { offset: row === bookFox && reduced ? 1.84 : 0 })
        const startTime = performance.now()
        if (links && row === bookFox && !reduced) links.foxAt = startTime / 1000
        active.current.set(row, {
          state: row.start(x, y),
          startTime,
          duration: reduced ? row.reducedDuration ?? row.duration : row.duration,
          reduced, sound,
        })
        if (!raf.current) raf.current = requestAnimationFrame(paint)
        return 'hit'
      },
    }
  }, [background, sceneSounds, links])

  useLayoutEffect(() => () => {
    if (links) links.foxAt = -Infinity
  }, [links])

  useLayoutEffect(() => {
    // Both the peek and the run use this small overlay. Choose its context
    // before either draws the fox's clipped paths for the first time.
    canvas.current.getContext('2d', { willReadFrequently: true })
    const playing = active.current
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      for (const id of ['book-domino.wav', 'book-ribbon.wav', 2]) sceneSounds.stop(id)
      playing.clear()
    }
  }, [sceneSounds])

  return (
    <canvas ref={canvas} className="bookcase-art" aria-hidden="true"
      width={Math.max(1, Math.round(width * density))} height={Math.max(1, Math.round(height * density))}
      style={{
        position: 'absolute', pointerEvents: 'none',
        left: (frame.fw - 1917 * scale) / 2 + left * scale,
        top: (frame.fh - 1080 * scale) / 2 + top * scale,
        width: width * scale, height: height * scale,
      }} />
  )
}
