/**
 * The tip twinkles over an interactive object. A click leaves gold sparks where
 * the mitten touched the room, with a brighter burst when the decor responds.
 * The system cursor is hidden only on devices with a fine pointer (mouse); touch screens keep the usual behaviour.
 * ?cursor=0 - the ordinary cursor. Debug: window.__mittenCursor.
 */
const q = new URLSearchParams(window.location.search)
const FINE = window.matchMedia?.('(pointer: fine)').matches ?? true
const ENABLED = q.get('cursor') !== '0' && FINE

// frame box in CSS px and the tip (hotspot) inside it: the frames are 149×181, tip at 15.4 % / 14.1 %
const BOX_W = 48
const BOX_H = BOX_W * 181 / 149
const HOT_X = BOX_W * 0.154
const HOT_Y = BOX_H * 0.1414
const GOLD = ['#fff6d6', '#ffe49a', '#ffd067', '#ffbf4d', '#fff']

const rnd = (a, b) => a + Math.random() * (b - a)

let mitten
let restoreSnowflake
let press
let aim

export function aimMitten(active) {
  aim?.(active)
}

// Only the room waits for the game's hit test. Controls, the
// intro and the found-cards panel retain the original cursor treatment.
export function roomPointer(e) {
  return e.target.closest?.('[data-room-object], canvas') && e.target.closest('.stage[data-tactile]')
}

export function pressMitten(e, kind) {
  if (e.pointerType !== 'touch') press?.(e.clientX, e.clientY, kind)
}

export function showFoundStitch() {
  if (!mitten) return
  clearTimeout(restoreSnowflake)
  mitten.classList.add('mc-found')
  restoreSnowflake = setTimeout(() => mitten.classList.remove('mc-found'), 1000)
}

function star(ctx, x, y, s, a, col) {
  ctx.globalAlpha = Math.max(0, Math.min(1, a))
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.moveTo(x, y - s)
  ctx.quadraticCurveTo(x, y, x + s, y)
  ctx.quadraticCurveTo(x, y, x, y + s)
  ctx.quadraticCurveTo(x, y, x - s, y)
  ctx.quadraticCurveTo(x, y, x, y - s)
  ctx.fill()
}

function setup() {
  const root = document.documentElement
  root.classList.add('mc-on')

  const el = document.createElement('div')
  el.className = 'mc mc-hidden'
  el.style.width = `${BOX_W}px`
  el.style.height = `${BOX_H}px`
  el.style.setProperty('--mc-x', `${HOT_X}px`)
  el.style.setProperty('--mc-y', `${HOT_Y}px`)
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
    </span>
    <canvas class="mc-tip" width="48" height="48" aria-hidden="true"></canvas>`
  document.body.appendChild(el)
  mitten = el
  const thread = el.querySelector('.mc-thread')
  const pose = el.querySelector('.mc-pose')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduce = motion.matches
  let stitchGlint, squeeze

  // One tiny surface follows the cursor. Avoid creating three animated
  // compositor layers on the first hover. No trail or timer after leaving.
  const tip = el.querySelector('.mc-tip').getContext('2d', { willReadFrequently: true })
  tip.setTransform(2, 0, 0, 2, 24, 24)
  let tipFrame = 0, tipStart = 0
  function ember(x, y, u, color) {
    const k = Math.sin(Math.PI * Math.min(1, u / 0.78))
    star(tip, x, y + 2 - 7 * u, 1 + 1.8 * k, k * k, color)
  }
  function shimmer(now) {
    const t = Math.max(0, now - tipStart)
    const pulse = reduce ? 0.72 : 0.5 + 0.5 * Math.sin(t * 0.0056 + 0.4)
    tip.clearRect(-12, -12, 24, 24)
    star(tip, 0, 0, 2.6 + 1.65 * pulse, 0.55 + 0.45 * pulse, '#fffbe3')
    if (reduce) return
    ember(4.5, -3.5, (t / 1230 + 0.07) % 1, '#ffe797')
    ember(-6.5, 2.5, (t / 1410 + 0.6) % 1, '#ffce63')
    tipFrame = requestAnimationFrame(shimmer)
  }
  aim = active => {
    el.classList.toggle('mc-aim', active)
    cancelAnimationFrame(tipFrame)
    if (!active) return
    tipStart = performance.now()
    shimmer(tipStart)
  }

  const cv = document.createElement('canvas')
  cv.className = 'mc-fx'
  document.body.appendChild(cv)
  // Prefer a small software surface. The first additive gradient on a GPU canvas
  // can block presentation for several frames, including the intro transition.
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  const S = { x: -100, y: -100, parts: [], flashes: [], raf: 0 }
  window.__mittenCursor = S
  motion.addEventListener('change', event => {
    reduce = event.matches
    if (el.classList.contains('mc-aim')) aim(true)
    if (!reduce) return
    squeeze?.cancel()
    // The pending effects frame clears any sparks already on the canvas.
    S.parts.length = 0
  })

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

  // The original nine sparks for the background and controls. A responding
  // object gets a denser fan and a wider pool of light at the same point.
  const burst = (x, y, hit) => {
    // Distant successive taps shouldn't allocate a screen-sized canvas.
    if (S.raf && (x < right - 240 || x > left + 240 || y < bottom - 240 || y > top + 240)) {
      cancelAnimationFrame(S.raf)
      S.raf = 0
      S.parts.length = S.flashes.length = 0
    }
    fitBurst(x, y)
    if (S.flashes.length >= 4) S.flashes.shift()
    const rot = rnd(0, Math.PI)
    S.flashes.push({ x, y, t: 0, rot, hit })
    if (!reduce) {
      const count = hit ? 15 : 9
      const step = 2 * Math.PI / count
      for (let i = 0; i < count; i++) {
        const a = hit ? rot + step * (i + rnd(-0.3, 0.3)) : rnd(0, Math.PI * 2)
        const sp = hit ? rnd(70, 155) : rnd(40, 110)
        S.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60,
          life: rnd(0.35, 0.65), age: hit ? 0.012 : 0, s: hit ? rnd(2.2, 3.6) : rnd(1.6, 2.8),
          c: GOLD[i % GOLD.length], tw: rnd(10, 18), drag: 4 })
      }
      if (S.parts.length > 36) S.parts.splice(0, S.parts.length - 36)
    }
    kick()
  }

  // The stitch stays on the mitten; the flash stays where the click happened.
  const onDown = (e) => {
    if (e.pointerType === 'touch' || e.button > 0) return
    place(e.clientX, e.clientY)
    if (roomPointer(e) || e.target.closest?.('.click-comparison')) return
    stitchGlint?.cancel()
    stitchGlint = thread.animate([{ opacity: 0 }, { opacity: .96, offset: .32 }, { opacity: 0 }],
      { duration: 250, easing: 'ease-out' })
    burst(S.x, S.y, false)
  }
  window.addEventListener('pointerdown', onDown, true)

  press = (x, y, kind) => {
    const miss = kind === 'miss'
    // Scale around the tip independently of the hearth's perspective and tilt.
    squeeze?.cancel()
    if (!reduce) {
      squeeze = pose.animate([
        { scale: '1', easing: 'ease-out' },
        { scale: miss ? '0.97' : '0.91', offset: 0.24, easing: 'cubic-bezier(.2,.8,.25,1)' },
        { scale: miss ? '1' : '1.013', offset: 0.72, easing: 'ease-in-out' },
        { scale: '1' },
      ], { duration: miss ? 115 : 178 })
    }
    stitchGlint?.cancel()
    if (!miss) {
      stitchGlint = thread.animate([{ opacity: 0.65 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }],
        { duration: 165, easing: 'ease-out' })
    }
    // Finds have their own pollen and outline. Keep busy repeats quiet.
    if (miss || kind === 'hit') burst(x, y, !miss)
  }

  // ---- effects canvas: runs only while something is alive ----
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
      if (reduce) {
        glow(f.x, f.y, f.hit ? 12 : 7, (f.hit ? 0.84 : 0.55) * (1 - u) ** 3)
        continue
      }
      const k = Math.min(1, f.t / 0.05) * (1 - u) ** 2
      if (f.hit) {
        glow(f.x, f.y, 22 + 12 * u, 0.75 * (1 - u) ** 3)
        star(ctx, f.x, f.y, 7 + 3 * u, 0.95 * (1 - u) ** 3, '#fff8d7')
      }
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
      star(ctx, p.x, p.y, s * 1.6, a * tw, p.c)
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
