// One quiet moment at a time. Each layer owns its drawing and returns a way to
// interrupt it. Nothing is scheduled during the intro, a find or a card.
export function createRoomLife() {
  const scenes = new Map()
  let bag = []
  let last
  let stop

  function register(name, start) {
    scenes.set(name, start)
    return () => {
      if (last === name) interrupt()
      scenes.delete(name)
    }
  }

  function interrupt() {
    stop?.()
    stop = null
  }

  function play() {
    interrupt()
    // Visit each part of the room once before repeating, even across a card reveal.
    if (!bag.length) bag = [...scenes.keys()]
    if (!bag.length) return
    const choices = bag.length > 1 ? bag.filter(name => name !== last) : bag
    last = !last && bag.includes('star') ? 'star' : choices[Math.floor(Math.random() * choices.length)]
    bag.splice(bag.indexOf(last), 1)
    stop = scenes.get(last)?.()
  }

  function listen() {
    let timer
    const listeners = new AbortController()
    const options = { signal: listeners.signal, capture: true }
    function pause() {
      clearTimeout(timer)
      interrupt()
    }
    function schedule() {
      if (!document.hidden && document.hasFocus()) timer = setTimeout(next, 7000 + Math.random() * 3000)
    }
    function defer() {
      pause()
      schedule()
    }
    function next() {
      if (document.hidden || !document.hasFocus()) return
      if (document.querySelector('.fpanel.open')) return defer()
      play()
      schedule()
    }
    // Let the player look around with the cursor. A press takes precedence
    // before either a 3D raycast or a painted button receives the event.
    window.addEventListener('pointerdown', pause, options)
    for (const event of ['pointerup', 'pointercancel', 'click', 'keydown']) {
      window.addEventListener(event, defer, options)
    }
    // Only the window losing focus should suspend the room, not a button losing focus.
    window.addEventListener('blur', pause, { signal: listeners.signal })
    window.addEventListener('focus', defer, { signal: listeners.signal })
    document.addEventListener('visibilitychange', defer, options)
    defer()
    return () => {
      listeners.abort()
      pause()
    }
  }

  return { register, listen }
}

// Borrow an otherwise empty artwork layer, preserving its scale and clipping.
export function quietPainting(canvas, duration, draw) {
  const ctx = canvas.getContext('2d')
  const start = performance.now()
  let raf = requestAnimationFrame(tick)
  function render(t) {
    ctx.save()
    ctx.resetTransform()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (t < duration) draw(ctx, t)
    ctx.restore()
  }
  function tick(now) {
    const t = Math.max(0, (now - start) / 1000)
    render(t)
    raf = t < duration ? requestAnimationFrame(tick) : 0
  }
  return () => {
    if (!raf) return
    cancelAnimationFrame(raf)
    render(duration)
  }
}
