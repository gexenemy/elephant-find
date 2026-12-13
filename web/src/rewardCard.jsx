import { useEffect, useRef, useState } from 'react'
import { preload } from 'react-dom'
import PairsGame from './PairsGame.jsx'
import hearth from './pairs-hearth.webp'

/**
 * Reward for finding every elephant: the New Year greeting card (export/reward_card.jpg).
 *
 * The room dims and blurs, the card flies up from below spinning (its golden back first), turns its face
 * to the player and settles with a little bounce; when it lands a ring of golden sparkles bursts out of it,
 * then a gleam runs across the card. Soft snow and gold glitter keep falling over everything, the card
 * breathes with a warm glow and tilts after the mouse. Esc / «Закрыть» closes it.
 * Preview without finding the elephants: ?reward=1 (opens a moment after loading) or __finder.showReward().
 */
const LAND = 1.25 // s after opening: the card has landed (sparkle burst)

const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return one
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few
  return many
}

function useFx(ref, returning) {
  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let W = 0, H = 0
    const resize = () => {
      W = cv.clientWidth; H = cv.clientHeight
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    }
    resize()
    window.addEventListener('resize', resize)
    const rnd = (a, b) => a + Math.random() * (b - a)
    const snow = Array.from({ length: reduce ? 0 : 90 }, () => ({
      x: Math.random(), y: Math.random(), r: rnd(0.8, 2.6), v: rnd(0.025, 0.07), sw: rnd(0.2, 0.6), ph: rnd(0, 6.3), a: rnd(0.35, 0.85),
    }))
    const glitter = Array.from({ length: reduce ? 0 : 40 }, () => ({
      x: Math.random(), y: Math.random(), v: rnd(0.015, 0.04), tw: rnd(1, 3), ph: rnd(0, 6.3), s: rnd(2, 5),
    }))
    let sparks = []
    let burst = returning
    const t0 = performance.now()
    let last = t0
    let raf = 0
    const star = (x, y, s, a, c) => {
      ctx.globalAlpha = a
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s)
      ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s)
      ctx.fill()
    }
    const draw = (now) => {
      const t = (now - t0) / 1000
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      // burst of golden sparkles from the edge of the card when it lands
      if (!burst && t >= LAND && !reduce) {
        burst = true
        const card = document.querySelector('.reward-card')?.getBoundingClientRect()
        const cx = card ? card.left + card.width / 2 : W / 2
        const cy = card ? card.top + card.height / 2 : H / 2
        const rx = card ? card.width / 2 : 200, ry = card ? card.height / 2 : 140
        for (let i = 0; i < 160; i++) {
          const a = rnd(0, Math.PI * 2)
          const sp = rnd(160, 520)
          sparks.push({
            x: cx + Math.cos(a) * rx * rnd(0.7, 1.02), y: cy + Math.sin(a) * ry * rnd(0.7, 1.02),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(40, 160),
            life: rnd(1.1, 2.2), age: 0, s: rnd(2.5, 7),
            c: ['#ffe9a8', '#ffd36b', '#fff6dc', '#ffb84d', '#ffffff'][i % 5],
          })
        }
      }
      ctx.globalCompositeOperation = 'source-over'
      for (const f of snow) {
        f.y += f.v * dt
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random() }
        const x = (f.x + 0.012 * Math.sin(t * f.sw * 6.28 + f.ph)) * W
        ctx.globalAlpha = f.a * Math.min(1, t / 0.8)
        ctx.fillStyle = '#f4f8ff'
        ctx.beginPath(); ctx.arc(x, f.y * H, f.r, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalCompositeOperation = 'lighter'
      for (const g of glitter) {
        g.y += g.v * dt
        if (g.y > 1.02) { g.y = -0.02; g.x = Math.random() }
        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * g.tw * 6.28 + g.ph), 3)
        star(g.x * W, g.y * H, g.s * (0.5 + tw), 0.75 * tw * Math.min(1, Math.max(0, t - LAND)), '#ffd98a')
      }
      sparks = sparks.filter((p) => (p.age += dt) < p.life)
      for (const p of sparks) {
        const drag = Math.exp(-2.6 * dt)
        p.vx *= drag; p.vy = p.vy * drag + 140 * dt
        p.x += p.vx * dt; p.y += p.vy * dt
        const k = 1 - p.age / p.life
        star(p.x, p.y, p.s * (0.6 + 0.6 * k), Math.min(1, k * 1.6), p.c)
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize) }
  }, [ref, returning])
}

export default function RewardCard({ open, total, onClose, sceneSounds, onPlayPairs }) {
  // Keep the room in reward mode, but unmount the postcard and its animation loops.
  const [entry, setEntry] = useState(null)
  const [saved, setSaved] = useState(null)
  if (!open) return null
  if (entry) return <PairsGame initial={saved} entry={entry} sceneSounds={sceneSounds}
    onExit={round => { setSaved(round); setEntry(null) }} />

  preload(hearth, { as: 'image', fetchPriority: 'low' })
  return <Greeting total={total} onClose={onClose} saved={saved} onPairs={event => {
    onPlayPairs()
    setEntry(event.detail === 0 ? 'keyboard' : 'pointer')
  }} />
}

function Greeting({ total, onClose, saved, onPairs }) {
  const fx = useRef(null)
  const tilt = useRef(null)
  const returning = !!saved
  useFx(fx, returning)

  // Which side faces the player: decided from the card's live transform every frame (backface-visibility alone
  // is not honoured by every renderer - the front was showing mirrored while the card spun).
  useEffect(() => {
    if (returning) return
    let raf = 0
    const tick = () => {
      const card = document.querySelector('.reward-card')
      if (card) {
        const m = getComputedStyle(card).transform
        let front = true
        if (m.startsWith('matrix3d(')) front = parseFloat(m.slice(9).split(',')[10]) >= 0
        card.querySelector('.reward-front').style.visibility = front ? 'visible' : 'hidden'
        card.querySelector('.reward-back').style.visibility = front ? 'hidden' : 'visible'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [returning])

  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && !e.repeat) onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  // the card leans a little after the mouse
  const onMove = (e) => {
    const el = tilt.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`)
    el.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  const onLeave = () => {
    const el = tilt.current
    if (!el) return
    el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg')
  }
  return (
    <div className={returning ? 'reward reward-return' : 'reward'} role="dialog" aria-modal="true"
      aria-label="Новогодняя открытка" onPointerDown={(e) => e.stopPropagation()}>
      <canvas ref={fx} className="reward-fx" />
      <div className="reward-title">
        <span>Ура! Все {total} {plural(total, 'слон найден', 'слона найдены', 'слонов найдены')}!</span>
      </div>
      <div className="reward-stage" onMouseMove={onMove} onMouseLeave={onLeave}>
        <div className="reward-tilt" ref={tilt}>
          <div className="reward-card">
            <div className="reward-face reward-front">
              <img src="reward_card.jpg" alt="С Новым годом!" draggable={false} />
              <div className="reward-shine" />
              <div className="reward-gleam" />
            </div>
            <div className="reward-face reward-back">
              <svg viewBox="-50 -50 100 100" className="reward-flake" aria-hidden="true">
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <g key={a} transform={`rotate(${a})`}>
                    <line x1="0" y1="0" x2="0" y2="-40" />
                    <line x1="0" y1="-16" x2="-9" y2="-25" /><line x1="0" y1="-16" x2="9" y2="-25" />
                    <line x1="0" y1="-28" x2="-7" y2="-35" /><line x1="0" y1="-28" x2="7" y2="-35" />
                  </g>
                ))}
                <circle r="5" />
              </svg>
            </div>
          </div>
        </div>
      </div>
      <div className="reward-actions">
        <button onClick={onClose}>Закрыть</button>
        <button onClick={() => window.location.reload()}>Искать заново</button>
        <button className="primary reward-pairs" autoFocus onClick={onPairs}>
          <svg width="23" height="21" viewBox="0 0 26 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 20 2 6l9-4 1 3" />
            <rect x="10" y="5" width="13" height="17" rx="2.5" transform="rotate(10 16 13)" />
            <path d="m17 9 1 3 2 2-3 1-1 3-1-3-2-2 2-1Z" fill="currentColor" stroke="none" />
          </svg>
          {saved && (saved.moves || saved.open.length) && saved.matched.length < total ? 'Продолжить партию' : 'Найди пару'}
        </button>
      </div>
    </div>
  )
}
