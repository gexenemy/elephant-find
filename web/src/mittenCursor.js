/**
 * The mitten stays still on click. Its embroidered snowflake catches the light,
 * and a small flash and sparks mark the point where its tip touched the scene.
 * The system cursor is hidden only on devices with a fine pointer (mouse); touch screens keep the usual behaviour.
 * ?cursor=0 - the ordinary cursor. Debug: window.__mittenCursor.
 */
const q = new URLSearchParams(window.location.search)
const FINE = window.matchMedia?.('(pointer: fine)').matches ?? true
const ENABLED = q.get('cursor') !== '0' && FINE
const REDUCE = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// frame box in CSS px and the tip (hotspot) inside it: the frames are 149×181, tip at 15.4 % / 14.1 %
const BOX_W = 48
const BOX_H = BOX_W * 181 / 149
const HOT_X = BOX_W * 0.154
const HOT_Y = BOX_H * 0.1414
const GOLD = ['#fff6d6', '#ffe49a', '#ffd067', '#ffbf4d', '#fff']

const rnd = (a, b) => a + Math.random() * (b - a)

let mitten
let restoreSnowflake

export function showFoundStitch() {
  if (!mitten) return
  clearTimeout(restoreSnowflake)
  mitten.classList.add('mc-found')
  restoreSnowflake = setTimeout(() => mitten.classList.remove('mc-found'), 1000)
}

function setup() {
  const root = document.documentElement
  root.classList.add('mc-on')

  const el = document.createElement('div')
  el.className = 'mc mc-hidden'
  el.style.width = `${BOX_W}px`
  el.style.height = `${BOX_H}px`
  el.style.setProperty('--mc-pivot', `${HOT_X}px ${HOT_Y}px`)
  // Only the fabric casts the shadow. The animated embroidery stays outside its filter.
  const fabric = '<img class="mc-f mc-mitten" src="ui/cursor/cursor_mitten_1.webp" alt="" draggable="false">'
  const stitch = '<img class="mc-f mc-found-stitch" src="ui/cursor/cursor_elephant_stitch.webp" alt="" draggable="false">'
  const knit = fabric + stitch
  el.innerHTML = `
    <span class="mc-pose" aria-hidden="true">
      <span class="mc-f mc-base">${fabric}</span>
      ${stitch}
      <span class="mc-heat"><span class="mc-f mc-copper">${knit}</span></span>
      <span class="mc-f mc-thread">${knit}</span>
    </span>`
  document.body.appendChild(el)
  mitten = el
  const thread = el.querySelector('.mc-thread')
  let stitchGlint

  const cv = document.createElement('canvas')
  cv.className = 'mc-fx'
  document.body.appendChild(cv)
  // Prefer a small software surface. The first additive gradient on a GPU canvas
  // can block presentation for several frames, including the intro transition.
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const S = { x: -100, y: -100, parts: [], flashes: [], raf: 0 }
  window.__mittenCursor = S

  // Allow for travel under drag and gravity plus the outer glow. Overlapping
  // clicks share one surface so their light still adds up in the same pixels.
  const radius = 48
  let left, top, right, bottom, dpr
  const fitBurst = (x, y) => {
    x = Math.round(x); y = Math.round(y)
    left = S.raf ? Math.min(left, x - radius) : x - radius
    top = S.raf ? Math.min(top, y - radius) : y - radius
    right = S.raf ? Math.max(right, x + radius) : x + radius
    bottom = S.raf ? Math.max(bottom, y + radius) : y + radius
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    cv.style.left = `${left}px`
    cv.style.top = `${top}px`
    cv.style.width = `${right - left}px`
    cv.style.height = `${bottom - top}px`
    const w = Math.round((right - left) * dpr), h = Math.round((bottom - top) * dpr)
    if (cv.width !== w) cv.width = w
    if (cv.height !== h) cv.height = h
  }

  const place = (x, y) => {
    S.x = x; S.y = y
    el.style.transform = `translate3d(${x - HOT_X}px, ${y - HOT_Y}px, 0)`
    el.classList.remove('mc-hidden')
  }
  const hide = () => el.classList.add('mc-hidden')
  // Aim the light from the centre of the knitted palm toward the bright coals.
  // The hover itself follows the clipped marshmallow button, including its occlusion by UI.
  const aimAtFire = (e) => {
    const hearth = e.target.closest?.('.hearth-hit')
    if (!hearth) return
    const rect = hearth.getBoundingClientRect()
    const dx = rect.left + rect.width * 0.50 - (e.clientX - HOT_X + BOX_W * 0.47)
    const dy = rect.top + rect.height * 0.65 - (e.clientY - HOT_Y + BOX_H * 0.49)
    const length = Math.max(12, Math.hypot(dx, dy))
    const nx = dx / length, ny = dy / length
    el.style.setProperty('--mc-tilt', `rotate(${-10 - 4 * nx}deg) rotateY(${nx * 26}deg) rotateX(${12 - ny * 14}deg)`)
    el.style.setProperty('--mc-lit-edge', `${47 + 23 * nx}% ${49 + 20 * ny}%`)
  }
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return hide()
    aimAtFire(e)
    place(e.clientX, e.clientY)
  }, { passive: true })
  window.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'touch') aimAtFire(e)
  }, { passive: true })
  document.addEventListener('pointerleave', hide)
  document.documentElement.addEventListener('mouseleave', hide)
  window.addEventListener('blur', hide)

  // The stitch stays on the mitten; the flash stays where the click happened.
  const onDown = (e) => {
    if (e.pointerType === 'touch' || e.button > 0) return
    place(e.clientX, e.clientY)
    fitBurst(S.x, S.y)
    stitchGlint?.cancel()
    stitchGlint = thread.animate([{ opacity: 0 }, { opacity: .96, offset: .32 }, { opacity: 0 }],
      { duration: 250, easing: 'ease-out' })
    S.flashes.push({ x: S.x, y: S.y, t: 0, rot: rnd(0, Math.PI) })
    if (!REDUCE) {
      for (let i = 0; i < 9; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(40, 110)
        S.parts.push({ x: S.x, y: S.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60, life: rnd(0.35, 0.65), age: 0, s: rnd(1.6, 2.8), c: GOLD[i % GOLD.length], tw: rnd(10, 18), drag: 4 })
      }
    }
    kick()
  }
  window.addEventListener('pointerdown', onDown, true)

  // ---- effects canvas: runs only while something is alive ----
  const star = (x, y, s, a, col) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s)
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill()
  }
  const glow = (x, y, r, a) => {
    if (a <= 0.003) return
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(255,246,215,${a})`); g.addColorStop(0.35, `rgba(255,200,90,${a * 0.5})`); g.addColorStop(1, 'rgba(255,180,60,0)')
    ctx.globalAlpha = 1; ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  let last = 0
  function kick() {
    if (S.raf) return
    last = performance.now()
    S.raf = requestAnimationFrame(draw)
  }
  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now
    ctx.resetTransform()
    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr)
    ctx.globalCompositeOperation = 'lighter'
    // click flash: warm glow + thin rays, ~0.4 s
    S.flashes = S.flashes.filter((f) => (f.t += dt) < 0.45)
    for (const f of S.flashes) {
      const u = f.t / 0.45
      const k = Math.min(1, f.t / 0.05) * (1 - u) ** 2
      glow(f.x, f.y, 6, 0.85 * k)
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot + f.t * 1.2)
      for (let i = 0; i < 8; i++) {
        const L = (i % 2 ? 10 : 17) * (0.5 + 0.7 * Math.min(1, f.t / 0.15))
        const gr = ctx.createLinearGradient(0, 0, L, 0)
        gr.addColorStop(0, `rgba(255,240,190,${0.7 * k})`); gr.addColorStop(1, 'rgba(255,200,90,0)')
        ctx.fillStyle = gr; ctx.globalAlpha = 1
        ctx.beginPath(); ctx.moveTo(3, -1.2); ctx.lineTo(L, 0); ctx.lineTo(3, 1.2); ctx.closePath(); ctx.fill()
        ctx.rotate(Math.PI / 4)
      }
      ctx.restore()
    }
    // Click sparks.
    S.parts = S.parts.filter((p) => (p.age += dt) < p.life)
    for (const p of S.parts) {
      const drag = Math.exp(-p.drag * dt)
      p.vx *= drag; p.vy = p.vy * drag + p.g * dt
      p.x += p.vx * dt; p.y += p.vy * dt
      const u = p.age / p.life
      const a = Math.min(1, u / 0.12) * (1 - u) ** 1.3
      const tw = 0.6 + 0.4 * Math.sin(p.age * p.tw + p.s * 3)
      const s = p.s * (1 - 0.5 * u) * (0.8 + 0.2 * tw)
      glow(p.x, p.y, s * 3.2, 0.35 * a)
      star(p.x, p.y, s * 1.6, a * tw, p.c)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    if (S.parts.length || S.flashes.length) S.raf = requestAnimationFrame(draw)
    else {
      S.raf = 0
      // Release a large surface left by a quick series of distant clicks.
      if (right - left > radius * 2 || bottom - top > radius * 2) cv.width = cv.height = 0
    }
  }
}

if (ENABLED) {
  if (document.body) setup()
  else window.addEventListener('DOMContentLoaded', setup, { once: true })
}

export const mittenCursorEnabled = ENABLED
