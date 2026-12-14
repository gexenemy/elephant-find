import { AdditiveAnimationBlendMode, AnimationClip, Euler, MathUtils, Quaternion, QuaternionKeyframeTrack } from 'three'

const PURR = 'cat-purr.mp3'
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

// The middle pose lifts the chin. Sample either side of it as the cat
// nuzzles the mitten, keeping the sleeping clip in charge of breathing.
function petPose() {
  const turn = (x, y, z) => new Quaternion().setFromEuler(new Euler(
    MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z),
  )).toArray()
  return new AnimationClip('Cat40Pet', 1, [
    new QuaternionKeyframeTrack('Cat40_Head.quaternion', [0, .5, 1], [
      ...turn(-8, -9, 8), ...turn(-10, -3, 0), ...turn(-8, 6, -8),
    ]),
    new QuaternionKeyframeTrack('Cat40_Tail3.quaternion', [0], turn(0, 0, -11)),
    new QuaternionKeyframeTrack('Cat40_Tail4.quaternion', [0], turn(0, 0, -17)),
  ], AdditiveAnimationBlendMode)
}

export function createCatPetting(scene, mixer, sounds, heart) {
  const root = scene.getObjectByName('Window_Cat40_Root')
  if (!root) return null
  let action, anchor, timer
  let weight = 0, lean = 0

  function leave() {
    anchor = null
  }

  function settle() {
    leave()
    if (!timer) return
    clearTimeout(timer)
    timer = null
    heart.current?.classList.remove('purring')
    sounds.stop(PURR, document.hidden ? 0 : .24)
  }

  // Distances are in the original illustration's pixels. A quick pass by
  // the window or a little mouse jitter over the sleeping cat is not a rub.
  function stroke(x, y, time) {
    if (document.hidden || root.userData.__actions?.some(a => a.isRunning())) return
    if (!anchor || time - anchor.time > 400) {
      anchor = { x, y, time }
      sounds.preload(PURR)
      return
    }
    const dx = x - anchor.x
    if (!timer && time - anchor.time < 60) return
    if (Math.hypot(dx, y - anchor.y) < (timer ? 2 : 10)) return
    anchor = { x, y, time }
    if (!timer) {
      action ??= mixer.clipAction(petPose())
      if (!weight) action.time = .5
      action.paused = true
      action.play()
      heart.current?.classList.add('purring')
      sounds.play(PURR, { loop: true, volume: .14 })
    }
    lean = MathUtils.clamp(lean + dx / 32, -1, 1)
    clearTimeout(timer)
    timer = setTimeout(settle, 1150)
  }

  function update(dt) {
    if (!timer && !weight) return
    const target = reduce.matches ? .32 : 1
    weight = MathUtils.damp(weight, timer ? target : 0, timer ? 10 : 8, dt)
    if (!timer && weight < .005) {
      action.stop()
      weight = lean = 0
      return
    }
    action.time = MathUtils.damp(action.time, reduce.matches ? .5 : .5 + lean * .5, 9, dt)
    action.setEffectiveWeight(weight)
  }

  function dispose() {
    settle()
    if (action) mixer.uncacheAction(action.getClip())
    action = null
    weight = lean = 0
  }

  return { root, stroke, leave, settle, update, dispose }
}
