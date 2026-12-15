// The stage always spans the full width of the painting, including in a
// letterboxed window. Only the bottom can be cropped. The cat is on the sill.
export function overCat(x, y, touch) {
  const pad = touch ? 16 : 0
  return ((x - 120) / (79 + pad)) ** 2 + ((y - 503) / (54 + pad)) ** 2 <= 1
}

// Keep this gesture separate from Fiber's click handling. The room normally
// resolves actions on pointerdown and intentionally has no pointerup handler.
export function holdFish(canvas, down, { move, drop, click, cancel }) {
  const { pointerId, clientX, clientY } = down
  const touch = down.pointerType === 'touch'
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const rect = canvas.getBoundingClientRect()
  const scale = 1920 / rect.width
  let dragging = false

  function release() {
    listeners.abort()
    delete canvas.dataset.carryingFish
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
  }
  function lost(e) {
    if (e.pointerId === pointerId) cancel()
  }
  function track(e) {
    if (e.pointerId !== pointerId) return
    if (!dragging && Math.hypot(e.clientX - clientX, e.clientY - clientY) >= (touch ? 10 : 5)) dragging = true
    const x = (e.clientX - rect.left) * scale
    const y = (e.clientY - rect.top) * scale
    const near = dragging && overCat(x, y, touch)
    if (dragging) {
      const state = near ? 'near' : 'drag'
      if (canvas.dataset.carryingFish !== state) canvas.dataset.carryingFish = state
      move(x, y, near, touch)
    }
    if (e.type === 'pointerup') {
      release()
      if (dragging) drop(near)
      else click()
    }
  }
  canvas.setPointerCapture(pointerId)
  canvas.addEventListener('pointermove', track, options)
  canvas.addEventListener('pointerup', track, options)
  canvas.addEventListener('pointercancel', lost, options)
  canvas.addEventListener('lostpointercapture', lost, options)
  window.addEventListener('resize', cancel, options)
  return release
}
