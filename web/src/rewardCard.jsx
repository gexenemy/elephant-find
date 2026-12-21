import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { trackCardTurn } from './cardTurn.js'
import PairsGame from './PairsGame.jsx'
import PostcardWriting from './PostcardWriting.jsx'
import { bindPostcardDepth } from './postcardDepth.js'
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
 * Preview after starting the game with ?reward=1 (flag) or ?reward=2 (flight).
 */
const LAND = 1.25 // s after opening: the card has landed (sparkle burst)
const elephantsCard = 'reward_card.jpg?v=d64ceb6d6591'
const pairsCard = 'reward_pairs.jpg'
const riderPrint = { backgroundImage: `url("${elephantsCard}")` }
// Share one clock between the moving flag, the print underneath and the pen.
const stepStart = 1680
const stepDuration = 2900
const stepStyle = {
  '--step-start': stepStart + 'ms', '--step-duration': stepDuration + 'ms',
}
const ornaments = [
  { name: 'mushroom', src: new URL('./postcard-sprig.webp', import.meta.url).href },
  { name: 'bauble', src: new URL('./postcard-bauble.webp', import.meta.url).href },
]
// Both cards keep the 1920 × 1280 print for the moving cutouts. Limit only
// the masks and background patches to 960 × 640 to reduce first-frame work.
const branches = {
  src: elephantsCard,
  mask: new URL('./postcard-riders-mask-960.webp', import.meta.url).href,
  patch: new URL('./postcard-riders-fir-960.webp', import.meta.url).href,
  extras: ornaments.map(item => item.src),
}
const flight = {
  src: pairsCard,
  mask: new URL('./postcard-flight-mask-960.webp', import.meta.url).href,
  patch: new URL('./postcard-flight-sky-960.webp', import.meta.url).href,
  cover: new URL('./postcard-flight-cover-480.webp?no-inline', import.meta.url).href,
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
    const { mask, patch } = art
    const batch = { mask, patch }
    layers.current = batch
    Promise.all([decodeArt(mask, true), decodeArt(patch), ...(art.extras ?? []).map(src => decodeArt(src))])
      .then(images => { batch.images = images }, () => { layers.current = null })
    // Hover alone needs this tighter mask. It must never hold up the flight.
    if (art.cover) decodeArt(art.cover, true).then(image => { batch.cover = image }, () => {})
  }, [print, reduce, open, requested, art])

  return { print, layers, retry: () => setPrint(null) }
}

export default function RewardCard({ open, prepare, total, onClose, sceneSounds, entry, onPairs, onExitPairs,
  unlocked, onCelebrate, prepareFlight, onFlight, onShown, onMeet }) {
  // Keep the room paused across transitions, with only one dialog mounted.
  const [saved, setSaved] = useState(null)
  const exitPairs = useCallback((round, destination) => {
    const won = round.matched.length === total
    setSaved(won ? null : round)
    onExitPairs(destination, won)
  }, [onExitPairs, total])

  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion)
  const art = usePostcardArt(branches, prepare, open, reduce)
  // A direct preview skips the matching game, which normally warms the flight.
  const preparePairs = !!entry || (prepare && unlocked)
  const pairsArt = usePostcardArt(flight, preparePairs, open && unlocked, reduce)
  useEffect(() => {
    if ((preparePairs || (open && unlocked)) && !reduce && onFlight) prepareFlight()
  }, [open, preparePairs, unlocked, reduce, onFlight, prepareFlight])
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
    onShown={onShown} onMeet={onMeet} bells={sceneSounds.bells}
    bell={sceneSounds.postcardBell} firstArt={art} pairsArt={pairsArt} reduce={reduce} onFlight={onFlight} />
}

function PostcardPlayback({ card, art, second, bell, onFlight, onLanded }) {
  const [phase, setPhase] = useState('turning')
  const { layers } = art
  // The town must be empty from the first glimpse of the face. If the
  // cutouts arrive late, keep the printed riders in place for this opening.
  const [canFly] = useState(() => second && !!layers.current?.images &&
    (CSS.supports('mask-image', 'url("")') || CSS.supports('-webkit-mask-image', 'url("")')))
  useEffect(() => {
    let active = true
    const turn = card.current.getAnimations().find(a => a.animationName === 'reward-fly')
    // The first print can still pick up its cutouts during the turn.
    Promise.resolve(turn?.finished).then(() => {
      if (active) setPhase((second ? canFly : layers.current?.images) ? 'playing' : 'writing')
    }, () => { if (active) setPhase('done') })
    return () => { active = false }
  }, [card, layers, second, canFly])
  // The invitation can unlock before or after the turn. Only this playback
  // knows when the sky has actually faded, including on repeat openings.
  useEffect(() => {
    if (!second || phase === 'turning' || phase === 'playing') return
    // A print without cutouts still gets time for the handwriting after the turn.
    let timer
    if (phase === 'writing') timer = setTimeout(() => onLanded(true), 6000)
    else onLanded(true)
    return () => {
      clearTimeout(timer)
      onLanded(false)
    }
  }, [second, phase, onLanded])
  if (phase === 'done') return null
  const playing = phase === 'playing'
  function finishFlight() {
    setPhase(layers.current?.cover ? 'settled' : 'done')
  }
  return <>
    <PostcardWriting second={second} writing={phase !== 'turning'}
      delay={!second && playing ? stepStart : 0} duration={second ? lastLanding : stepDuration}
      heartPrint={riderPrint} />
    {canFly && <PostcardFlight art={art} phase={phase} onFlight={onFlight} onFinish={finishFlight} />}
    {!second && playing && <PostcardMoment bell={bell} layers={layers} />}
  </>
}

function usePostcardDepth(settled) {
  const layer = useRef(null)
  useEffect(() => {
    const el = layer.current
    if (settled) return bindPostcardDepth(el.closest('.reward-stage'), el)
  }, [settled])
  return layer
}

function PostcardMoment({ bell, layers, returning = false }) {
  const [settled, setSettled] = useState(returning)
  const moment = usePostcardDepth(settled)

  useEffect(() => {
    if (settled) return
    document.addEventListener('visibilitychange', bell.stop)
    return () => {
      document.removeEventListener('visibilitychange', bell.stop)
      bell.stop()
    }
  }, [bell, settled])

  function onSwing(event) {
    if (document.hidden || event.animationName !== 'postcard-sway') return
    const swing = event.currentTarget.getAnimations().find(a => a.animationName === event.animationName)
    if (swing?.playState !== 'running') return
    const { delay, duration } = swing.effect.getTiming()
    bell.play(duration / 1000, (swing.currentTime - delay) / 1000)
  }

  const { mask, patch } = layers.current
  return (
    <div ref={moment} className="postcard-moment" style={stepStyle} aria-hidden="true">
      {ornaments.map(({ name, src }) => (
        <div key={name} className={`postcard-branch postcard-${name}`} style={{ '--cutout': `url("${src}")` }}>
          <div className="postcard-toy" />
        </div>
      ))}
      <div className="postcard-fir" style={{ backgroundImage: `url("${patch}")` }}>
        <div className="postcard-riders" style={{ '--silhouette': `url("${mask}")` }}>
          <div className="postcard-flag" style={riderPrint}>
            {!settled && <PostcardWriting writing delay={stepStart} duration={stepDuration} heartPrint={riderPrint} />}
          </div>
          <div className="postcard-trim postcard-pompom" style={riderPrint} />
          <div className="postcard-trim postcard-fringe-a" style={riderPrint} />
          <div className="postcard-trim postcard-fringe-b" style={riderPrint} />
          <div className="postcard-trim postcard-bell" style={riderPrint} onAnimationStart={onSwing} />
          <div className="postcard-figures" style={riderPrint} />
        </div>
      </div>
      {!settled && <>
        {Array.from({ length: 6 }, (_, index) => <i className="postcard-bulb" key={index} />)}
        <span className="postcard-finial" onAnimationEnd={() => setSettled(true)} />
      </>}
    </div>
  )
}

// Each piece leaves the mouth of the sack at a pose of flight-bound
// (40% through 85%, one pose every 180 ms). Coordinates in the 1920×1280 print.
const trail = [
  // crop x/y/w/h, sack x/y, rise, spin, travel (ms), horizontal easing, parallax (print pixels)
  [244, 900, 128, 120, 445, 501, 95, -49, 1170, 0.55, 18],
  [384, 920, 72, 92, 523, 449, 80, 68, 1230, 0.72, 10],
  [332, 748, 108, 120, 596, 417, 140, 34, 1170, 0.55, 22],
  [512, 836, 144, 128, 662, 396, 50, -53, 1190, 1.1, 32],
  [436, 576, 104, 120, 720, 380, 170, 56, 1410, 0.49, 14],
  [480, 716, 88, 44, 771, 364, 95, -72, 1110, 0.38, 21],
  [660, 652, 120, 136, 816, 348, 50, 41, 1170, 1.1, 31],
  [608, 524, 128, 128, 854, 328, 155, -40, 930, 0.51, 25],
  [644, 400, 60, 80, 886, 310, 170, 65, 930, 0.38, 18],
  [728, 264, 96, 108, 911, 296, 80, -38, 750, 0.55, 28],
]

const parcelStart = index => 1440 + index * 180
const lastLanding = Math.max(...trail.map((parcel, i) => parcelStart(i) + parcel[8]))

function PostcardFlight({ art, phase, onFlight, onFinish }) {
  const settled = phase === 'settled'
  const layer = usePostcardDepth(settled)
  const stopMusic = useRef(null)
  useLayoutEffect(() => {
    if (!onFlight || settled) return
    function stop() {
      stopMusic.current?.()
      stopMusic.current = null
    }
    document.addEventListener('visibilitychange', stop)
    return () => {
      document.removeEventListener('visibilitychange', stop)
      stop()
    }
  }, [onFlight, settled])

  function startMusic(event) {
    if (!onFlight || document.hidden || event.animationName !== 'flight-paper') return
    const paper = event.currentTarget.getAnimations().find(a => a.animationName === 'flight-paper')
    if (paper?.playState === 'running') stopMusic.current = onFlight(paper.currentTime / 1000)
  }

  // The pen stops with the parcels. Let the sky dissolve and the music
  // finish on their own timeline before handing control to parallax.
  function finishPaper(event) {
    if (event.animationName === 'flight-paper') onFinish()
  }

  const { mask, patch } = art.layers.current
  if (phase === 'turning') return <div className="postcard-flight" aria-hidden="true" style={{ backgroundImage: `url("${patch}")` }} />
  // CSS resolves a relative url() in a variable against the built stylesheet
  // in assets/. Use the absolute URL of the already decoded print.
  return (
    <div ref={layer} className={settled ? 'postcard-flight settled' : 'postcard-flight flying'}
      aria-hidden="true"
      style={{ '--print': `url("${art.print.src}")`, '--silhouette': `url("${mask}")`,
        '--sky': `url("${patch}")`, '--cover': `url("${flight.cover}")` }}>
      {!settled && <div className="flight-sky" onAnimationStart={startMusic} onAnimationEnd={finishPaper} />}
      {trail.map(([x, y, w, h, sx, sy, rise, spin, ms, drift, depth], i) => (
        <div key={x} className="flight-cut flight-parcel" style={{
          '--x': x, '--y': y, '--w': w, '--h': h,
          '--from-x': (sx - x - w / 2) * 100 / w + '%',
          '--from-y': (sy - y - h / 2) * 100 / h + '%',
          '--rise': rise * 100 / h + '%', '--spin': spin + 'deg', '--drift': drift,
          '--delay': parcelStart(i) + 'ms', '--duration': ms + 'ms', '--depth': depth,
        }} />
      ))}
      <div className="flight-team">
        <div className="flight-cut flight-pompom" />
        <div className="flight-cut flight-bell" />
        <div className="flight-cut flight-body" />
      </div>
      <i className="flight-moon" />
      <i className="flight-star" />
      <i className="flight-clock" />
    </div>
  )
}

function Greeting({ total, onClose, saved, unlocked, onPairs, bell, firstArt, pairsArt, reduce, onFlight,
  onShown, onMeet, bells }) {
  const card = useRef(null)
  const tilt = useRef(null)
  const playButton = useRef(null)
  const meetButton = useRef(null)
  const autoPlayFocus = useRef(!!saved)
  const [second, setSecond] = useState(unlocked && !saved)
  const returning = !!saved
  const resume = saved && (saved.moves > 0 || saved.open.length > 0)
  const art = second ? pairsArt : firstArt
  const waiting = !art.print
  const tower = useRef(null)
  const [landed, setLanded] = useState(false)
  const [lit, setLit] = useState(false)
  const [offer, setOffer] = useState(false)
  const readyForWish = second && !waiting && !!onMeet
  const showLight = readyForWish && (reduce || landed)
  const invite = showLight && offer
  useEffect(() => {
    if (waiting) return
    // Count a visible face, not a pending image, preview shortcut or a win on the board.
    let active = true
    const turn = card.current.getAnimations().find(a => a.animationName === 'reward-fly')
    Promise.resolve(turn?.finished).then(() => {
      if (active) onShown(second)
    }, () => {})
    return () => { active = false }
  }, [waiting, second, onShown, reduce])

  useEffect(() => {
    if (!showLight) return
    let light, title
    function illuminate() {
      setLit(true)
      if (!document.hidden) bells.answer([14, 21, 26], {}, .16)
      title = setTimeout(() => setOffer(true), 1450)
    }
    if (reduce) light = setTimeout(illuminate, 2000)
    else illuminate()
    return () => {
      clearTimeout(light)
      clearTimeout(title)
      setLit(false)
      setOffer(false)
      bells.stop()
    }
  }, [showLight, reduce, bells])

  useLayoutEffect(() => {
    // Follow the primary action only if the player kept our initial focus.
    if (invite && autoPlayFocus.current && document.activeElement === playButton.current) {
      meetButton.current.focus({ preventScroll: true })
    }
  }, [invite])

  useLayoutEffect(() => {
    if (reduce && tilt.current) {
      for (const prop of ['--rx', '--ry', '--gx', '--gy']) tilt.current.style.removeProperty(prop)
    }
  }, [reduce])

  const leave = useCallback(() => {
    if (!second || !onMeet || !tower.current) return onClose()
    const rect = tower.current.getBoundingClientRect()
    onMeet({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
  }, [second, onMeet, onClose])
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
    const key = (e) => { if (e.key === 'Escape' && !e.repeat) leave() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [leave])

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
      <div className="reward-title" aria-live="polite">
        {invite ? <span className="wish-title">Кажется, пора загадывать желание…</span> : <span>{title}</span>}
      </div>
      <div className="reward-stage" onMouseMove={reduce ? undefined : onMove} onMouseLeave={reduce ? undefined : onLeave}>
        <div className="reward-tilt" ref={tilt}>
          <div className="reward-card reward-paper" ref={card}>
            <div className="reward-face reward-front">
              <img src={second ? pairsCard : elephantsCard} draggable={false}
                alt={second ? 'С Новым годом! Слон верхом на горном козле летит над зимним городом' :
                  'С Новым годом! Среди еловых ветвей слон верхом на горном козле держит жёлтый флаг'} />
              {!reduce && (!returning || second) &&
                <PostcardPlayback key={second} card={card} art={art} second={second} bell={bell}
                  onFlight={onFlight} onLanded={setLanded} />}
              {!reduce && returning && !second && art.layers.current?.images &&
                <PostcardMoment returning bell={bell} layers={art.layers} />}
              {readyForWish && <i ref={tower} className={lit ? 'wish-tower lit' : 'wish-tower'} aria-hidden="true" />}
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
          autoPlayFocus.current = !invite
          const primary = invite ? meetButton : playButton
          primary.current.focus({ preventScroll: true })
        }
      }}>
        <button ref={meetButton} onClick={leave} className={invite ? 'primary wish-button' : undefined}>
          {invite ? 'Встретить Новый год' : 'В комнату'}
        </button>
        {!second && <button onClick={() => window.location.reload()}>Искать заново</button>}
        {switchCard}
        <button className={invite ? 'reward-pairs' : 'primary reward-pairs'} ref={playButton} autoFocus={returning}
          onBlur={() => { autoPlayFocus.current = false }} onClick={onPairs}>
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
