import { useEffect, useRef } from 'react'
import { BOX, windowGlassLayout, windowPaneAt } from './windowGlass.js'
import { createFrostTrail } from './windowFrostTrail.js'
import { createWave } from './aurora.js'

const frostArt = new URL('./windowFrost.webp', import.meta.url).href
const STROKE_BREAK_MS = 1250

export default function WindowFrost({ frame, checkGlass, paws, aurora }) {
  const artRef = useRef(null)
  const canvasRef = useRef(null)
  const soundRef = useRef(null)
  const { left, top, w, h } = windowGlassLayout(frame)
  const style = { left, top, width: w, height: h }

  useEffect(() => {
    const art = artRef.current
    const canvas = canvasRef.current
    const stage = canvas.closest('.stage')
    const trail = createFrostTrail(canvas)
    const wave = aurora && createWave()
    const sound = soundRef.current
    sound.volume = 0.26
    const mouse = window.matchMedia('(any-hover: hover) and (any-pointer: fine)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const listeners = new AbortController()
    const options = { signal: listeners.signal, passive: true }
    let bounds, pointer, raf = 0
    let onGlass = false
    let liftedAt = -Infinity

    function draw(now) {
      raf = trail.draw(now) ? requestAnimationFrame(draw) : 0
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw)
    }

    function leaveGlass() {
      art.style.visibility = 'hidden'
      const now = performance.now()
      if (onGlass) liftedAt = now
      onGlass = false
      if (trail.lift(now)) schedule()
    }

    function aim(fromPointer = false, press) {
      if (!press && paws) paws.hovering = false
      const event = press || pointer
      if (!event || (!press && !mouse.matches && event.pointerType !== 'touch')) return leaveGlass()
      // Share the mitten's painted coordinates with the secret on the glass.
      const localX = event.clientX - bounds.left, localY = event.clientY - bounds.top
      if (localX < 0 || localY < 0 || localX >= bounds.width || localY >= bounds.height) {
        wave?.reset()
        return leaveGlass()
      }
      const x = BOX.x0 + localX / bounds.width * (BOX.x1 - BOX.x0)
      const y = BOX.y0 + localY / bounds.height * (BOX.y1 - BOX.y0)
      const pane = windowPaneAt(x, y)
      if (pane < 0) return leaveGlass()
      const now = performance.now()
      if (fromPointer && paws?.aim(x, y, now / 1000, !!press)) {
        wave?.reset()
        if (onGlass) sound.pause()
        leaveGlass()
        if (trail.clearPane(pane)) schedule()
        return
      }
      if (press) return
      if (fromPointer && wave?.point(x, y, now)) aurora.play?.()
      // Crossing the narrow mullions continues the same stroke.
      if (fromPointer && !onGlass && now - liftedAt >= STROKE_BREAK_MS) {
        sound.currentTime = 0
        sound.play().catch(error => {
          if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn('Window frost sound:', error)
        })
      }
      onGlass = true
      if (reduced.matches) {
        art.style.setProperty('--frost-x', localX + 'px')
        art.style.setProperty('--frost-y', localY + 'px')
        art.style.setProperty('--frost-radius', bounds.width * 0.55 + 'px')
        art.style.visibility = 'visible'
      } else {
        trail.touch(x, y, pane, now)
        schedule()
      }
    }

    function leave() {
      wave?.reset()
      if (paws) paws.hovering = false
      if (checkGlass) checkGlass.current = null
      pointer = null
      leaveGlass()
    }
    function resolveGlass(behindCat) {
      checkGlass.current = null
      if (behindCat) {
        sound.pause()
        leave()
      } else aim(true)
    }

    function onMove(event) {
      if (event.target.dataset?.carryingFish) return leave()
      if (event.pointerType === 'touch' && (!wave || !event.isPrimary || event.type !== 'pointermove')) return leave()
      pointer = event
      if (checkGlass) {
        // The bottom of the glass is behind the 3D cat. Wait for the room's
        // next hit test there, keeping unoccluded strokes at pointer speed.
        checkGlass.current = null
        if (!event.buttons && event.target instanceof HTMLCanvasElement &&
            event.clientX >= bounds.left && event.clientX < bounds.right &&
            event.clientY >= bounds.bottom - bounds.height * .15 && event.clientY < bounds.bottom) {
          checkGlass.current = resolveGlass
          return
        }
      }
      aim(true)
    }
    function onPress(event) {
      wave?.reset()
      if (event.button !== 0 || !event.isPrimary || !(event.target instanceof HTMLCanvasElement)) return
      if (paws?.active(performance.now() / 1000)) aim(true, event)
    }
    function onRelease(event) {
      if (event.pointerType === 'touch') leave()
      else wave?.reset()
    }
    function reset() {
      wave?.reset()
      cancelAnimationFrame(raf)
      raf = 0
      trail.clear()
      art.style.visibility = 'hidden'
      onGlass = false
      liftedAt = performance.now()
      sound.pause()
    }
    function blur() {
      if (paws) paws.hovering = false
      if (checkGlass) checkGlass.current = null
      pointer = null
      reset()
    }
    function measure() {
      const next = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.max(1, Math.round(next.width * dpr)), height = Math.max(1, Math.round(next.height * dpr))
      if (bounds && next.left === bounds.left && next.top === bounds.top && next.width === bounds.width &&
          next.height === bounds.height && canvas.width === width && canvas.height === height) return
      bounds = next
      wave?.reset()
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      // Keep old crystals on their pane, and start a fresh stroke if the glass moved under the pointer.
      trail.lift(performance.now())
      aim()
      schedule()
    }
    function onModeChange() {
      reset()
      aim()
    }
    function onViewportChange() {
      // The old pointer belongs to the previous viewport. Don't plant a
      // crystal while the browser is centering the previous room layout.
      leave()
      measure()
    }

    measure()
    if (paws || wave) stage.addEventListener('pointerdown', onPress, options)
    if (wave) stage.addEventListener('pointerup', onRelease, options)
    stage.addEventListener('pointermove', onMove, options)
    stage.addEventListener('pointerenter', onMove, options)
    stage.addEventListener('pointerleave', leave, options)
    stage.addEventListener('pointercancel', leave, options)
    window.addEventListener('blur', blur, options)
    document.addEventListener('visibilitychange', blur, options)
    window.addEventListener('scroll', measure, options)
    window.addEventListener('resize', onViewportChange, options)
    document.addEventListener('fullscreenchange', onViewportChange, options)
    mouse.addEventListener('change', onModeChange, options)
    reduced.addEventListener('change', onModeChange, options)
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    // At fixed width React can change the stage height without resizing the glass.
    observer.observe(stage)
    return () => {
      if (checkGlass) checkGlass.current = null
      listeners.abort()
      observer.disconnect()
      reset()
    }
  }, [checkGlass, paws, aurora])

  return <>
    <audio ref={soundRef} src="sounds/cue-55.mp3" preload="auto" />
    <canvas ref={canvasRef} className="window-frost-trail" aria-hidden="true" style={style} />
    <img ref={artRef} className="window-frost" src={frostArt} alt="" aria-hidden="true"
      draggable={false} style={style} />
  </>
}
