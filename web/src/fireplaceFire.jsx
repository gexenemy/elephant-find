import { useEffect, useRef, useState } from 'react'
import { IMG_W, IMG_H, FIRE_BOX, GLOW_BOX, loadFireAssets, drawFire, drawGlow } from './fireCore.js'

/**
 * Live fire in the painted fireplace (on by default; ?fire=0 switches it off).
 *
 * The painted flames are cut out of the painting into sprites (tools/fire_assets.py -> export/fire/);
 * this layer covers them with a clean firebox patch and draws them back alive: the big flame sways,
 * the small tongues rise and dissolve in a loop, sparks fly up into the chimney, and a second canvas
 * (mix-blend-mode: screen) makes the painted warm light around the fireplace breathe.
 * The drawing itself is in fireCore.js (shared with tools/fire_preview.html).
 */
export const fireEnabled = new URLSearchParams(window.location.search).get('fire') !== '0' // on by default; ?fire=0 = the painted still fire

// Both areas use the same painting coordinates as the live flames.
const ROAST_BOX = { x0: 1230, y0: 352, x1: 1630, y1: 672 }
const FLAME_HIT = { x0: 1225, y0: 402, x1: 1427, y1: 602 }

export default function FireplaceFire({ frame, interactive }) {
  const glowRef = useRef(null)
  const fireRef = useRef(null)
  const sizzleRef = useRef(null)
  const [roasting, setRoasting] = useState(false)

  const s = Math.max(frame.fw / IMG_W, frame.fh / IMG_H)
  const offX = (frame.fw - IMG_W * s) / 2
  const offY = (frame.fh - IMG_H * s) / 2
  const rect = (B) => ({
    position: 'absolute', pointerEvents: 'none',
    left: offX + B.x0 * s, top: offY + B.y0 * s, width: (B.x1 - B.x0) * s, height: (B.y1 - B.y0) * s,
  })

  useEffect(() => {
    const gcv = glowRef.current
    const fcv = fireRef.current
    if (!gcv || !fcv) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const size = (cv, B) => {
      cv.width = Math.round((B.x1 - B.x0) * s * dpr)
      cv.height = Math.round((B.y1 - B.y0) * s * dpr)
    }
    size(fcv, FIRE_BOX)
    size(gcv, GLOW_BOX)
    const fc = fcv.getContext('2d')
    const gc = gcv.getContext('2d')
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let dead = false
    loadFireAssets('fire/').then((A) => {
      if (dead) return
      const draw = (now) => {
        const t = now / 1000
        drawFire(fc, A, t, s * dpr)
        drawGlow(gc, A, t, s * dpr)
        if (!reduce) raf = requestAnimationFrame(draw)
      }
      raf = requestAnimationFrame(draw)
    }).catch(() => {}) // no assets -> the painted fire simply stays as it is
    return () => { dead = true; cancelAnimationFrame(raf) }
  }, [s])

  useEffect(() => {
    const sound = sizzleRef.current
    sound.volume = 0.45
    return () => sound.pause()
  }, [])

  function startRoast() {
    if (roasting) return
    setRoasting(true)
    const sound = sizzleRef.current
    // The track's quiet lead-in matches the first 24% of hearth-brown.
    sound.currentTime = 0
    sound.play().catch(error => {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn('Marshmallow sizzle:', error)
    })
  }

  return (
    <>
      <audio ref={sizzleRef} src="sounds/marshmallow-sizzle.mp3" preload="auto" />
      <canvas ref={glowRef} className="fire-glow" style={{ ...rect(GLOW_BOX), mixBlendMode: 'screen' }} />
      <canvas ref={fireRef} className="fire-flames" style={rect(FIRE_BOX)} />
      <div className="hearth-roast" aria-hidden="true" style={rect(ROAST_BOX)}>
        <div className={roasting ? 'hearth-skewer roasting' : 'hearth-skewer'}
          onAnimationEnd={event => {
            if (event.target === event.currentTarget) setRoasting(false)
          }}>
          <span className="hearth-crust" />
        </div>
      </div>
      {interactive && <button type="button" className="hearth-hit" aria-label="Поджарить маршмеллоу"
        style={{ ...rect(FLAME_HIT), pointerEvents: 'auto' }} onClick={startRoast} />}
    </>
  )
}
