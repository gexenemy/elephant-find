// Both postcards measure the fixed stage after the illustration settles.
// CSS eases each plane and stops at rest.
export function bindPostcardDepth(stage, moment) {
  const axis = n => Math.max(-1, Math.min(1, n * 2 - 1)).toFixed(4)
  const entryMs = 320
  const followMs = 65
  let enteredAt = null
  function move(event) {
    if (event.pointerType !== 'mouse') return
    const r = stage.getBoundingClientRect()
    // The tilt and its parallax layers inherit the same easing duration.
    enteredAt ??= event.timeStamp
    const remaining = Math.max(0, 1 - (event.timeStamp - enteredAt) / entryMs)
    const duration = followMs + (entryMs - followMs) * remaining ** 2
    stage.style.setProperty('--postcard-follow', Math.round(duration) + 'ms')
    moment.style.setProperty('--look-x', axis((event.clientX - r.left) / r.width))
    moment.style.setProperty('--look-y', axis((event.clientY - r.top) / r.height))
    moment.classList.add('looking')
  }
  function reset() {
    enteredAt = null
    moment.classList.remove('looking')
    stage.style.removeProperty('--postcard-follow')
    moment.style.removeProperty('--look-x')
    moment.style.removeProperty('--look-y')
  }

  moment.classList.add('has-depth')
  stage.addEventListener('pointermove', move)
  stage.addEventListener('pointerleave', reset)
  stage.addEventListener('pointercancel', reset)
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', reset)
  return () => {
    stage.removeEventListener('pointermove', move)
    stage.removeEventListener('pointerleave', reset)
    stage.removeEventListener('pointercancel', reset)
    window.removeEventListener('blur', reset)
    document.removeEventListener('visibilitychange', reset)
    reset()
    moment.classList.remove('has-depth')
  }
}
