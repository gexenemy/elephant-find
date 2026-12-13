import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import atlas from './pairs-cat.webp'

// Each piece keeps the original SVG origin. The last two numbers are the
// top left of its crop in the shared 2× texture, in viewBox units.
const pieces = {
  shadow: [1, 74, 304, 210, 0, 0],
  body: [71, 26, 207, 179, 0, 210],
  rim: [123, 28, 145, 64, 0, 389],
  hip: [100, 74, 162, 144, 304, 145],
  tail: [102, 110, 183, 145, 304, 0],
  paws: [33, 131, 118, 87, 363, 289],
  chin: [18, 153, 160, 48, 145, 406],
  ear: [-24, -53, 54, 65, 363, 376],
  head: [18, 75, 156, 117, 207, 289],
  closed: [46, 129, 103, 17, 305, 441],
  happy: [46, 127, 103, 17, 189, 454],
  eye: [-15, -16, 30, 32, 305, 406],
  pupil: [-10, -11, 20, 22, 466, 376],
  brows: [51, 113, 91, 11, 292, 458],
  mouth: [86, 158, 22, 20, 466, 398],
  nose: [4, 142, 189, 35, 0, 454],
  heart: [64, 7, 49, 43, 417, 376],
  star: [-12, -15, 24, 30, 335, 406],
}

function Part({ name }) {
  const [x, y, w, h, u, v] = pieces[name]
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`${u} ${v} ${w} ${h}`} overflow="hidden" aria-hidden="true">
      <image href={atlas} width="488" height="489" />
    </svg>
  )
}

function Eye({ x }) {
  return (
    <g transform={`translate(${x} 135)`}>
      <Part name="eye" />
      <g className="nap-pupil"><Part name="pupil" /></g>
    </g>
  )
}

const asleep = { mood: 'sleep' }
const purr = 'cat-purr.mp3'

// The windowsill cat tucked up by the hearth. The paws stay planted as the
// shoulders rise. Each ear turns about its base and the tail pivots at the hip.
export default function PairsCat({ ref, sceneSounds }) {
  const svg = useRef(null)
  const stroke = useRef(null)
  const timer = useRef()
  const [{ mood, pair }, setReaction] = useState(asleep)

  function settleAfter(ms) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      stroke.current = null
      setReaction(asleep)
    }, ms)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { sceneSounds.preload(purr) }, [sceneSounds])

  // Only the second card turning over can signal success. Restoring a saved
  // board (including one with eleven pairs) must never wake the cat.
  useImperativeHandle(ref, () => ({
    cheer(count, last, index) {
      if (document.hidden || !svg.current.getClientRects().length) return
      stroke.current = null
      svg.current.style.setProperty('--look-up', (-3 + Math.floor(index / 6)) + 'px')
      setReaction({ mood: last ? 'win' : 'pair', pair: count })
      settleAfter(last ? 2800 : 1350)
    },
  }))

  useEffect(() => {
    // Following the mitten extends the same pose and the same breath.
    if (mood === 'pet' && !document.hidden) {
      sceneSounds.play(purr, { loop: true, volume: .14 })
      function hush() {
        if (!document.hidden) return
        sceneSounds.stop(purr)
        clearTimeout(timer.current)
        stroke.current = null
        setReaction(asleep)
      }
      document.addEventListener('visibilitychange', hush)
      return () => {
        document.removeEventListener('visibilitychange', hush)
        sceneSounds.stop(purr, .24)
      }
    }
    if (mood !== 'win') return
    // Let the chime land first. Only the final pair gets a meow.
    const voice = setTimeout(() => {
      if (!document.hidden) sceneSounds.play('cat_meow.mp3', { volume: .32 })
    }, 350)
    return () => { clearTimeout(voice); sceneSounds.stop('cat_meow.mp3') }
  }, [mood, sceneSounds])

  function pet(x = 100) {
    const lean = Math.max(-1, Math.min(1, (x - 110) / 95))
    svg.current.style.setProperty('--pet-x', 9 * lean + 'px')
    svg.current.style.setProperty('--pet-roll', 5 + 9 * lean + 'deg')
    if (mood !== 'pet') setReaction({ mood: 'pet' })
    settleAfter(1150)
  }
  function move(e) {
    if (!e.isPrimary) return
    const box = svg.current.getBoundingClientRect()
    const x = (e.clientX - box.left) * 300 / box.width
    const y = (e.clientY - box.top) * 290 / box.height
    const prev = stroke.current
    if (!prev || prev.id !== e.pointerId || e.timeStamp - prev.time > 400) {
      stroke.current = { id: e.pointerId, x, y, time: e.timeStamp }
      return
    }
    // Measure displacement in the cat's viewBox. Hover and tiny hand jitter
    // don't count, and once petting, the head follows the mitten more closely.
    if (Math.hypot(x - prev.x, y - prev.y) < (mood === 'pet' ? 3 : 24)) return
    stroke.current = { id: e.pointerId, x, y, time: e.timeStamp }
    pet(x)
  }
  function endStroke() { stroke.current = null }

  return (
    <svg ref={svg} className="pairs-cat" data-mood={mood} viewBox="0 0 300 290" fill="none"
      strokeLinecap="round" strokeLinejoin="round" role="button" aria-label="Погладить кота" tabIndex={0}
      onPointerEnter={move} onPointerMove={move} onPointerLeave={endStroke} onPointerCancel={endStroke}
      onClick={() => { if (mood !== 'pet') pet() }}
      onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        if (!e.repeat) pet()
      }}>
      <Part name="shadow" />
      <g className="nap-breath">
        <Part name="body" />
        <g className="nap-rim"><Part name="rim" /></g>
      </g>
      <Part name="hip" />
      <g className="nap-tail"><Part name="tail" /></g>
      <Part name="paws" />
      <g className="nap-chin" opacity=".72"><Part name="chin" /></g>
      <g className="nap-nod">
        <g className="nap-face">
          <g transform="translate(52 106) rotate(2)">
            <g className="nap-ear-left"><Part name="ear" /></g>
          </g>
          <g transform="translate(139 104) scale(-1 1)">
            <g className="nap-ear-right"><Part name="ear" /></g>
          </g>
          <Part name="head" />
          <g className="nap-closed"><Part name="closed" /></g>
          <g className="nap-happy"><Part name="happy" /></g>
          <g className="nap-eyes"><Eye x={64} /><Eye x={130} /></g>
          <Part name="brows" />
          <g className="nap-meow"><Part name="mouth" /></g>
          <Part name="nose" />
        </g>
      </g>
      {mood === 'pet' && <g className="nap-love"><Part name="heart" /></g>}
      {pair && <g key={pair} className="nap-stars">
        <g transform="translate(44 24)"><Part name="star" /></g>
        <g transform="translate(73 12) scale(.6)"><Part name="star" /></g>
        {mood === 'win' && <g transform="translate(116 14)"><Part name="star" /></g>}
      </g>}
      {/* Keep the stroke target still while the cat leans into the gesture. */}
      <path className="nap-fur" d="M26 133L34 64Q39 51 79 83L106 77C174-8 277 31 277 136Q306 257 145 252Q98 251 108 211Q32 223 35 175Q20 161 26 133Z" />
    </svg>
  )
}
