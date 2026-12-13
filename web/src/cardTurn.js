// Backface visibility alone can show a mirrored picture in the embedded browser.
// Follow only the entrance turn. Both the idle pose and the flight to the drawer face forward.
export function trackCardTurn(element, turn, faces = element) {
  let frame, showingBack = false
  function showBack(back) {
    if (showingBack === back) return
    showingBack = back
    faces.classList.toggle('show-back', back)
  }
  function tick() {
    const state = turn.playState
    if (state === 'finished' || state === 'idle') return showBack(false)
    const matrix = getComputedStyle(element).transform
    showBack(matrix.startsWith('matrix3d(') && parseFloat(matrix.slice(9).split(',')[10]) < 0)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(frame)
    showBack(false)
  }
}
