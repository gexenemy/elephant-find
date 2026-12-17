import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { trackCardTurn } from './cardTurn.js'
import PairsGame from './PairsGame.jsx'
import hearth from './pairs-hearth.webp'
import back from './pairs-back.webp'
import cat from './pairs-cat.webp'
import lights from './pairs-lights.webp'
import './postcardMoment.css'
import './postcardFlight.css'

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
const riderPrint = { backgroundImage: `url("${elephantsCard}")` }
const ornaments = [
  { name: 'mushroom', src: new URL('./postcard-sprig.webp', import.meta.url).href },
  { name: 'bauble', src: new URL('./postcard-bauble.webp', import.meta.url).href },
]
const branches = {
  src: elephantsCard,
  mask: new URL('./postcard-riders-mask-960.webp', import.meta.url).href,
  patch: new URL('./postcard-riders-fir-960.webp', import.meta.url).href,
  highDpi: {
    mask: new URL('./postcard-riders-mask.webp', import.meta.url).href,
    patch: new URL('./postcard-riders-fir.webp', import.meta.url).href,
  },
  extras: ornaments.map(item => item.src),
}
// Keep the full-resolution print. The flight mask and sky are small enough
// to rasterize on the first frame even on high-DPI displays.
const flight = {
  src: pairsCard,
  mask: new URL('./postcard-flight-mask-960.webp', import.meta.url).href,
  patch: new URL('./postcard-flight-sky-960.webp', import.meta.url).href,
}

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

async function decodeArt(src, mask = false) {
  const image = new Image()
  image.fetchPriority = 'low'
  // CSS mask-image uses anonymous CORS. Match its request to avoid a second
  // fetch right as the riders become visible.
  if (mask) image.crossOrigin = 'anonymous'
  image.src = src
  await image.decode()
  return image
}

function usePostcardArt(art, prepare, open, reduce) {
  // Keep the decoded images alive across openings. Download the print first so
  // the optional cutouts never compete with it on a slow connection.
  const [print, setPrint] = useState(null)
  const layers = useRef(null)
  const requested = prepare || open
  // A failed background request gets another chance when the card is opened.
  useEffect(() => {
    if (open) setPrint(previous => previous === false ? null : previous)
  }, [open])

  useEffect(() => {
    if (!requested || print !== null) return
    let active = true
    decodeArt(art.src).then(
      image => { if (active) setPrint(image) },
      () => { if (active) setPrint(false) },
    )
    return () => { active = false }
  }, [requested, print, art])

  useEffect(() => {
    if (!requested || !print || reduce || layers.current) return
    const { mask, patch } = window.devicePixelRatio > 1 && art.highDpi ? art.highDpi : art
    const batch = { mask, patch }
    layers.current = batch
    Promise.all([decodeArt(mask, true), decodeArt(patch), ...(art.extras ?? []).map(src => decodeArt(src))])
      .then(images => { batch.images = images }, () => { layers.current = null })
  }, [print, reduce, open, requested, art])

  return { print, layers, retry: () => setPrint(null) }
}

export default function RewardCard({ open, prepare, total, onClose, sceneSounds, entry, onPairs, onExitPairs,
  unlocked, onCelebrate, prepareFlight, onFlight }) {
  // Keep the room paused across transitions, with only one dialog mounted.
  const [saved, setSaved] = useState(null)
  const exitPairs = useCallback((round, destination) => {
    const won = round.matched.length === total
    setSaved(won ? null : round)
    onExitPairs(destination, won)
  }, [onExitPairs, total])

  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion)
  const art = usePostcardArt(branches, prepare, open, reduce)
  const pairsArt = usePostcardArt(flight, !!entry, open && unlocked, reduce)
  useEffect(() => {
    if (open && (entry || unlocked) && !reduce && onFlight) prepareFlight()
  }, [open, entry, unlocked, reduce, onFlight, prepareFlight])
  const showing = open && !entry && !!(unlocked && !saved ? pairsArt.print : art.print)
  useEffect(() => {
    if (showing) return onCelebrate?.()
  }, [showing, onCelebrate])

  // Keep the four image resources reachable after decode(), including when
  // the player closes the postcard and enters via the room shortcut instead.
  const boardArt = useRef(null)
  useEffect(() => {
    if (!showing || boardArt.current) return
    boardArt.current = [hearth, back, cat, lights].map(src => {
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = src
      image.decode().catch(() => {}) // The normal CSS and SVG loads still work if decoding fails.
      return image
    })
  }, [showing])

  if (!open) return null
  if (entry) {
    return <PairsGame initial={saved} entry={entry} sceneSounds={sceneSounds} onExit={exitPairs} />
  }

  return <Greeting total={total} onClose={onClose} saved={saved} unlocked={unlocked} onPairs={onPairs}
    bell={sceneSounds.postcardBell} firstArt={art} pairsArt={pairsArt} reduce={reduce} onFlight={onFlight} />
}

function usePostcardPlayback(card, layers) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    let active = true
    const turn = card.current.getAnimations().find(a => a.animationName === 'reward-fly')
    // Sample once at landing. Late layers can animate the next opening, never
    // interrupt reading the static card with a delayed swing and chime.
    Promise.resolve(turn?.finished).then(() => {
      if (active && layers.current?.images) setPlaying(true)
    }, () => {}) // The entrance was cancelled by closing the card or reducing motion.
    return () => { active = false }
  }, [card, layers])
  return [playing, setPlaying]
}

function PostcardMoment({ card, bell, layers }) {
  const [playing, setPlaying] = usePostcardPlayback(card, layers)
  useEffect(() => {
    if (!playing) return
    document.addEventListener('visibilitychange', bell.stop)
    return () => {
      document.removeEventListener('visibilitychange', bell.stop)
      bell.stop()
    }
  }, [playing, bell])

  function onSwing(event) {
    if (document.hidden || event.animationName !== 'postcard-sway') return
    const swing = event.currentTarget.getAnimations().find(a => a.animationName === event.animationName)
    if (swing?.playState !== 'running') return
    const { delay, duration } = swing.effect.getTiming()
    bell.play(duration / 1000, (swing.currentTime - delay) / 1000)
  }

  if (!playing) return null
  const { mask, patch } = layers.current
  return (
    <div className="postcard-moment" aria-hidden="true">
      {ornaments.map(({ name, src }) => (
        <div key={name} className={`postcard-branch postcard-${name}`} style={{ '--cutout': `url("${src}")` }}>
          <div className="postcard-toy" />
        </div>
      ))}
      <div className="postcard-fir" style={{ backgroundImage: `url("${patch}")` }}>
        <div className="postcard-riders" style={{ '--silhouette': `url("${mask}")` }}>
          <div className="postcard-grip">
            <div className="postcard-flag" style={riderPrint} />
          </div>
          <div className="postcard-trim postcard-pompom" style={riderPrint} />
          <div className="postcard-trim postcard-fringe-a" style={riderPrint} />
          <div className="postcard-trim postcard-fringe-b" style={riderPrint} />
          <div className="postcard-trim postcard-bell" style={riderPrint} onAnimationStart={onSwing} />
          <div className="postcard-figures" style={riderPrint} />
        </div>
      </div>
      <i className="postcard-bulb" />
      <i className="postcard-bulb" />
      <i className="postcard-bulb" onAnimationEnd={() => setPlaying(false)} />
    </div>
  )
}

// One piece of the original print for each gift and striped sweet. Positions
// and dimensions are in the 1920 × 1280 illustration, independent of DPR.
const trail = [
  // x, y, width, height, delay, spin
  [644, 400, 60, 80, .93, -23],
  [608, 524, 128, 128, 1.14, 14],
  [660, 652, 120, 136, 1.36, -12],
  [436, 592, 104, 96, 1.59, 17],
  [480, 716, 88, 44, 1.82, -24],
]

function PostcardFlight({ card, art, onFlight }) {
  const [playing, setPlaying] = usePostcardPlayback(card, art.layers)
  const stopMusic = useRef(null)
  useLayoutEffect(() => {
    if (!playing || !onFlight) return
    function stop() {
      stopMusic.current?.()
      stopMusic.current = null
    }
    document.addEventListener('visibilitychange', stop)
    return () => {
      document.removeEventListener('visibilitychange', stop)
      stop()
    }
  }, [playing, onFlight])

  function startMusic(event) {
    if (!onFlight || document.hidden || event.animationName !== 'flight-paper') return
    const paper = event.currentTarget.getAnimations().find(a => a.animationName === 'flight-paper')
    if (paper?.playState === 'running') stopMusic.current = onFlight(paper.currentTime / 1000)
  }

  if (!playing) return null
  const { mask, patch } = art.layers.current
  // CSS resolves a relative url() in a variable against the built stylesheet
  // in assets/. Use the absolute URL of the already decoded print.
  return (
    <div className="postcard-flight" aria-hidden="true" onAnimationStart={startMusic}
      style={{ '--print': `url("${art.print.src}")`, '--silhouette': `url("${mask}")`, backgroundImage: `url("${patch}")` }}
      onAnimationEnd={event => { if (event.target === event.currentTarget) setPlaying(false) }}>
      <div className="flight-team">
        <div className="flight-cut flight-pompom" />
        <div className="flight-cut flight-bell" />
        <div className="flight-cut flight-body" />
      </div>
      {trail.map(([x, y, w, h, delay, spin]) => (
        <div key={x} className="flight-cut flight-parcel" style={{
          '--x': x, '--y': y, '--w': w, '--h': h, '--delay': delay + 's', '--spin': spin + 'deg',
        }} />
      ))}
      <i className="flight-moon" />
      <i className="flight-star" />
      <i className="flight-clock" />
    </div>
  )
}

function Greeting({ total, onClose, saved, unlocked, onPairs, bell, firstArt, pairsArt, reduce, onFlight }) {
  const card = useRef(null)
  const tilt = useRef(null)
  const playButton = useRef(null)
  const [second, setSecond] = useState(unlocked && !saved)
  const returning = !!saved
  const resume = saved && (saved.moves > 0 || saved.open.length > 0)
  const art = second ? pairsArt : firstArt
  const waiting = !art.print
  const title = second ? 'Все пары найдены!' : `Ура! Все ${total} ${plural(total, 'слон найден', 'слона найдены', 'слонов найдены')}!`
  const switchCard = unlocked && <button onClick={() => setSecond(!second)}>
    {second ? 'Первая открытка' : 'Вторая открытка'}
  </button>

  useLayoutEffect(() => {
    if (returning || reduce || waiting) return
    // The glow (reward-breathe) continues indefinitely after the turn.
    const el = card.current
    const turn = el.getAnimations().find(a => a.animationName === 'reward-fly')
    if (turn) return trackCardTurn(el, turn)
  }, [returning, reduce, waiting])

  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && !e.repeat) onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  // The room is already paused. Keep Escape and both exits available even
  // if the connection drops before the illustration arrives.
  if (waiting) return (
    <div className="reward reward-return" role="dialog" aria-modal="true" aria-label="Новогодняя открытка">
      <div className="reward-title"><span>{title}</span></div>
      <div className="reward-title" role="status">
        <span>{art.print === false ? 'Не удалось загрузить открытку' : 'Загружаем открытку…'}</span>
      </div>
      <div className="reward-actions">
        <button onClick={onClose}>В комнату</button>
        {art.print === false && <button className="primary" onClick={art.retry}>Попробовать ещё раз</button>}
        {switchCard}
        <button onClick={onPairs}>{resume ? 'Продолжить партию' : 'Найди пару'}</button>
      </div>
    </div>
  )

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
        <span>{title}</span>
      </div>
      <div className="reward-stage" onMouseMove={onMove} onMouseLeave={onLeave}>
        <div className="reward-tilt" ref={tilt}>
          <div className="reward-card reward-paper" ref={card}>
            <div className="reward-face reward-front">
              <img src={second ? pairsCard : elephantsCard} draggable={false}
                alt={second ? 'С Новым годом! Слон верхом на горном козле летит над зимним городом' :
                  'С Новым годом! Среди еловых ветвей слон верхом на горном козле держит жёлтый флаг'} />
              {!second && !reduce && !returning && <PostcardMoment card={card} bell={bell} layers={art.layers} />}
              {second && !reduce && <PostcardFlight card={card} art={art} onFlight={onFlight} />}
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
        {switchCard}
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
