import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { preload } from 'react-dom'
import { trackCardTurn } from './cardTurn.js'
import PairsGame from './PairsGame.jsx'
import hearth from './pairs-hearth.webp'
import back from './pairs-back.webp'
import cat from './pairs-cat.webp'
import lights from './pairs-lights.webp'

/**
 * The room and the matching game each unlock a New Year postcard.
 *
 * The room dims and blurs, the card flies up from below spinning (its golden back first), turns its face
 * to the player and settles with a little bounce; when it lands a ring of golden sparkles bursts out of it,
 * then a gleam runs across the card. Soft snow and gold glitter keep falling over everything, the card
 * breathes with a warm glow and tilts after the mouse. Esc returns to the room.
 * Preview without finding the elephants: ?reward=1 (opens a moment after loading) or __finder.showReward().
 */
const LAND = 1.25 // s after opening: the card has landed (sparkle burst)
const elephantsCard = 'reward_card.jpg?v=d64ceb6d6591'
const pairsCard = 'reward_pairs.jpg'

const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return one
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few
  return many
}

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const reducedMotion = () => motion.matches
function subscribeMotion(update) {
  motion.addEventListener('change', update)
  return () => motion.removeEventListener('change', update)
}

function RewardEffects({ returning }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let W = 0, H = 0
    const resize = () => {
      W = cv.clientWidth; H = cv.clientHeight
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    }
    resize()
    window.addEventListener('resize', resize)
    const rnd = (a, b) => a + Math.random() * (b - a)
    const snow = Array.from({ length: 90 }, () => ({
      x: Math.random(), y: Math.random(), r: rnd(0.8, 2.6), v: rnd(0.025, 0.07), sw: rnd(0.2, 0.6), ph: rnd(0, 6.3), a: rnd(0.35, 0.85),
    }))
    const glitter = Array.from({ length: 40 }, () => ({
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
      if (!burst && t >= LAND) {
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
  }, [returning])
  return <canvas ref={ref} className="reward-fx" />
}

export default function RewardCard({ open, allFound, total, onClose, sceneSounds, entry, onPairs, onExitPairs, unlocked }) {
  // Keep the room paused across transitions, with only one dialog mounted.
  const [saved, setSaved] = useState(null)
  const exitPairs = useCallback((round, destination) => {
    const won = round.matched.length === total
    setSaved(won ? null : round)
    onExitPairs(destination, won)
  }, [onExitPairs, total])

  // Keep the four image resources reachable after decode(), including when
  // the player closes the postcard and enters via the room shortcut instead.
  const boardArt = useRef(null)
  useEffect(() => {
    if (!open || entry || boardArt.current) return
    boardArt.current = [hearth, back, cat, lights].map(src => {
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = src
      image.decode().catch(() => {}) // The normal CSS and SVG loads still work if decoding fails.
      return image
    })
  }, [open, entry])

  if (allFound) preload(elephantsCard, { as: 'image' })
  if (!open) return null
  if (entry) {
    preload(pairsCard, { as: 'image', fetchPriority: 'low' })
    return <PairsGame initial={saved} entry={entry} sceneSounds={sceneSounds} onExit={exitPairs} />
  }

  return <Greeting total={total} onClose={onClose} saved={saved} unlocked={unlocked} onPairs={onPairs} />
}

function Greeting({ total, onClose, saved, unlocked, onPairs }) {
  const card = useRef(null)
  const tilt = useRef(null)
  const playButton = useRef(null)
  const [second, setSecond] = useState(unlocked && !saved)
  const returning = !!saved
  const resume = saved && (saved.moves > 0 || saved.open.length > 0)
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion)

  useLayoutEffect(() => {
    if (returning || reduce) return
    // The glow (reward-breathe) continues indefinitely after the turn.
    const el = card.current
    const turn = el.getAnimations().find(a => a.animationName === 'reward-fly')
    if (turn) return trackCardTurn(el, turn)
  }, [returning, reduce])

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
      {!reduce && <RewardEffects returning={returning} />}
      <div className="reward-title">
        <span>{second ? 'Все пары найдены!' :
          `Ура! Все ${total} ${plural(total, 'слон найден', 'слона найдены', 'слонов найдены')}!`}</span>
      </div>
      <div className="reward-stage" onMouseMove={onMove} onMouseLeave={onLeave}>
        <div className="reward-tilt" ref={tilt}>
          <div className="reward-card" ref={card}>
            <div className="reward-face reward-front">
              <img src={second ? pairsCard : elephantsCard} draggable={false}
                alt={second ? 'С Новым годом! Слонёнок на козлике летит над зимним городом' :
                  'С Новым годом! Слонёнок с флажком на козлике среди ёлочных игрушек'} />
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
      <div className="reward-actions" onAnimationEnd={event => {
        if (event.target === event.currentTarget && document.activeElement === document.body) {
          playButton.current.focus({ preventScroll: true })
        }
      }}>
        <button onClick={onClose}>В комнату</button>
        {!second && <button onClick={() => window.location.reload()}>Искать заново</button>}
        {unlocked && <button onClick={() => setSecond(!second)}>
          {second ? 'Первая открытка' : 'Вторая открытка'}
        </button>}
        <button className="primary reward-pairs" ref={playButton} autoFocus={returning} onClick={onPairs}>
          <svg width="23" height="21" viewBox="0 0 26 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 20 2 6l9-4 1 3" />
            <rect x="10" y="5" width="13" height="17" rx="2.5" transform="rotate(10 16 13)" />
            <path d="m17 9 1 3 2 2-3 1-1 3-1-3-2-2 2-1Z" fill="currentColor" stroke="none" />
          </svg>
          {resume ? 'Продолжить партию' : unlocked ? 'Сыграть ещё' : 'Найди пару'}
        </button>
      </div>
    </div>
  )
}
