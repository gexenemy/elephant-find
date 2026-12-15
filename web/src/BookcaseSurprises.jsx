import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { bookDomino } from './bookDomino.js'
import { bookBookmark } from './bookBookmark.js'
import { bookFox, peekFromBooks } from './bookFox.js'
import { quietPainting } from './roomLife.js'
import GoldCabinet from './GoldCabinet.jsx'
import { onShelf, revealTime, shelf } from './secretShelf.js'

const rows = [bookDomino, bookBookmark, bookFox]
const left = Math.min(...rows.map(row => row.bounds[0]))
const top = Math.min(...rows.map(row => row.bounds[1]))
const width = Math.max(...rows.map(row => row.bounds[2])) - left
const height = Math.max(...rows.map(row => row.bounds[3])) - top

// The books are painted into the room. Keep their animated layer below the 3D clock and plant.
export default function BookcaseSurprises({ sceneSounds, ref, frame, background, links, journey,
  openedAt, onUnlock, onInspect }) {
  const canvas = useRef(null)
  const active = useRef(new Map())
  const raf = useRef(0)
  const peek = useRef({})
  const scale = Math.max(frame.fw / 1917, frame.fh / 1080)
  const density = Math.min(3, scale * window.devicePixelRatio)

  useLayoutEffect(() => links?.life.register('fox', () => {
    if (active.current.size || journey?.traveling) return
    return quietPainting(canvas.current, 2.22, (ctx, t) => {
      ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height)
      ctx.translate(-left, -top)
      peekFromBooks(ctx, t, peek.current)
    })
  }), [links, journey])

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

    function rowAt(clientX, clientY, touch = false) {
      if (!background.current?.naturalWidth) return
      const rect = canvas.current.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = left + (clientX - rect.left) * width / rect.width
      const y = top + (clientY - rect.top) * height / rect.height
      if (journey) {
        const now = performance.now()
        const pad = touch ? Math.min(20, 8 * width / rect.width) : 0
        if (openedAt !== null && onShelf(x, y)) return { row: shelf }
        if (openedAt === null && journey.hit(x, y, now / 1000, pad)) return { row: journey }
        // The ambient peek is cleared on pointerdown in capture. Keep its last
        // visible position for the hit test of that same press.
        const pose = active.current.get(bookFox)?.state ?? (now - peek.current.time < 100 ? peek.current : null)
        if (journey.step <= 0 && pose && pose.right - pose.left > 5 &&
            x >= pose.left - pad && x <= pose.right + pad && Math.abs(y - pose.y) <= 16 + pad) {
          return { row: journey, runnerX: (pose.left + pose.right) / 2 }
        }
      }
      if (x < left || x > left + width || y < top || y > top + height) return
      const row = rows.find(candidate => candidate.hit(x, y))
      if (row) return { row, x, y }
    }

    return {
      rowAt,
      press(event) {
        if (event.button !== 0) return
        const hit = rowAt(event.clientX, event.clientY, event.pointerType === 'touch')
        if (!hit) return
        const { row, x, y } = hit
        const startTime = performance.now()
        const now = startTime / 1000
        if (row === shelf) {
          if (now - openedAt < revealTime) return 'repeat'
          onInspect()
          return 'bell'
        }
        if (row === journey) {
          if (journey.hasKey && onUnlock) {
            if (active.current.delete(bookBookmark)) sceneSounds.stop('book-ribbon.wav')
            onUnlock(now)
            return 'bell'
          }
          if (journey.hasKey) return journey.rustle(now) ? 'hit' : 'repeat'
          const index = journey.meet(now, hit.runnerX)
          if (index == null) return 'repeat'
          if (active.current.delete(bookFox)) {
            sceneSounds.stop(2)
            if (links) links.foxAt = -Infinity
          }
          sceneSounds.fox.meet(index)
          return 'bell'
        }
        if (row === bookFox && journey?.traveling && journey.step > 0) {
          return journey.rustle(now) ? 'hit' : 'repeat'
        }
        if (active.current.has(row)) return 'repeat'
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const sound = row === bookDomino ? 'book-domino.wav' : row === bookBookmark ? 'book-ribbon.wav' : 2
        // In the shorter scene the fox appears at the pot at 0.86 s, on the last footfall.
        sceneSounds.play(sound, { offset: row === bookFox && reduced ? 1.84 : 0 })
        const duration = reduced ? row.reducedDuration ?? row.duration : row.duration
        if (row === bookFox) {
          if (links && !reduced) links.foxAt = now
          journey?.run(now + duration)
        }
        active.current.set(row, {
          state: row.start(x, y),
          startTime,
          duration,
          reduced, sound,
        })
        if (!raf.current) raf.current = requestAnimationFrame(paint)
        return 'hit'
      },
    }
  }, [background, sceneSounds, links, journey, openedAt, onUnlock, onInspect])

  useLayoutEffect(() => () => {
    if (links) links.foxAt = -Infinity
  }, [links])

  useLayoutEffect(() => {
    if (!journey) return
    const playing = active.current
    return () => {
      if (playing.delete(bookFox)) sceneSounds.stop(2)
      sceneSounds.fox.stop()
      if (journey.traveling) journey.settle(performance.now() / 1000)
    }
  }, [journey, sceneSounds])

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

  return <>
    <canvas ref={canvas} className="bookcase-art" aria-hidden="true"
      width={Math.max(1, Math.round(width * density))} height={Math.max(1, Math.round(height * density))}
      style={{
        position: 'absolute', pointerEvents: 'none',
        left: (frame.fw - 1917 * scale) / 2 + left * scale,
        top: (frame.fh - 1080 * scale) / 2 + top * scale,
        width: width * scale, height: height * scale,
      }} />
    {journey && openedAt !== null &&
      <GoldCabinet frame={frame} openedAt={openedAt} reduced={!links} background={background} />}
  </>
}
