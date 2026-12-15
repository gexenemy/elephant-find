import {
  AdditiveAnimationBlendMode, AnimationClip, CanvasTexture, Euler, MathUtils, Quaternion,
  QuaternionKeyframeTrack, Sprite, SpriteMaterial, SRGBColorSpace, VectorKeyframeTrack,
} from 'three'

const PURR = 'cat-purr.mp3'
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
const MEAL = 3.45

// Keep the original SVG paths, but rasterize once on a small software surface.
// The first animated SVG over the glass can otherwise stall presentation.
export function paintCatHeart(canvas) {
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.setTransform(4, 0, 0, 4, -64 * 4, -7 * 4)
  c.clearRect(64, 7, 49, 43)
  const heart = new Path2D('M88 46C79 38 62 29 69 17Q76 7 88 17Q101 5 108 18C114 30 95 41 88 46Z')
  c.fillStyle = '#eb4444'
  c.fill(heart)
  c.strokeStyle = '#ffdb8d'
  c.lineWidth = 2.6
  c.stroke(heart)
  c.strokeStyle = '#fff4d2'
  c.lineCap = 'round'
  c.lineWidth = 3.2
  c.stroke(new Path2D('M74 23Q75 17 81 19'))
}

function turn(x, y, z) {
  return new Quaternion().setFromEuler(new Euler(
    MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z),
  )).toArray()
}

// The middle pose lifts the chin. Sample either side of it as the cat
// nuzzles the mitten, keeping the sleeping clip in charge of breathing.
function petPose() {
  return new AnimationClip('Cat40Pet', 1, [
    new QuaternionKeyframeTrack('Cat40_Head.quaternion', [0, .5, 1], [
      ...turn(-8, -9, 8), ...turn(-10, -3, 0), ...turn(-8, 6, -8),
    ]),
    new QuaternionKeyframeTrack('Cat40_Tail3.quaternion', [0], turn(0, 0, -11)),
    new QuaternionKeyframeTrack('Cat40_Tail4.quaternion', [0], turn(0, 0, -17)),
  ], AdditiveAnimationBlendMode)
}

// From the sleeping pose, look up and to the right at the lower window pane.
// The hidden lids' Y scales drive the visible eye covers in catEyelids.js.
function birdPose() {
  return new AnimationClip('Cat40WatchBird', 5, [
    new QuaternionKeyframeTrack('Cat40_Head.quaternion', [0], turn(-28, 4, -5)),
    // Keep the chin close to the chest as the neck turns above the paws.
    new VectorKeyframeTrack('Cat40_Head.position', [0], [-.016, -.045, -.023]),
    ...['L', 'R'].map(side => new VectorKeyframeTrack(
      'Window_Cat40_Lid' + side + '.scale', [0, 2.1, 2.2, 2.36],
      [0, -.9995, 0,  0, -.9995, 0,  0, 0, 0,  0, -.9995, 0],
    )),
  ], AdditiveAnimationBlendMode)
}

// Two short sniffs, a bite and a little head roll with each lick. The underlying
// sleep or wake clip keeps its own breathing, ears and place in the loop.
function feedingPose(awake) {
  const tracks = [
    new QuaternionKeyframeTrack('Cat40_Head.quaternion',
      [0, .28, .4, .53, .64, .77, .92, 1.08, 1.22, 1.47, 1.68, 1.89, 2.15, 2.65, MEAL],
      [
        ...turn(-9, 3, 0), ...turn(-13, 4, 0), ...turn(-8, 3, 1), ...turn(-13, 3, 1),
        ...turn(-8, 2, 0), ...turn(-12, 2, 0), ...turn(-4, 2, 0), ...turn(-10, 0, 0),
        ...turn(-6, 0, 0), ...turn(-17, -4, 6), ...turn(-12, -1, 0), ...turn(-16, 3, -6),
        ...turn(-11, 0, 0), ...turn(-13, -2, 4), ...turn(-7, 0, 1),
      ]),
    new VectorKeyframeTrack('Cat40_Head.position', [0, .3, .5, .76, .93, 1.36, 2.1], [
      0, 0, 0,  0, 0, .02,  0, 0, .01,  0, 0, .024,  0, -.006, .032,  0, 0, 0,  0, 0, 0,
    ]),
    new QuaternionKeyframeTrack('Cat40_Tail4.quaternion', [0, 1.2, 1.62, 2.45, 3.3], [
      ...turn(0, 0, 0), ...turn(0, 0, -6), ...turn(0, 0, -23), ...turn(0, 0, -10), ...turn(0, 0, -17),
    ]),
  ]
  // Cat40Wake already controls both lids.
  if (!awake) for (const side of ['L', 'R']) {
    tracks.push(new VectorKeyframeTrack('Window_Cat40_Lid' + side + '.scale',
      [0, .25, .75, .99], [0, 0, 0,  0, -.68, 0,  0, -.68, 0,  0, 0, 0]))
  }
  return new AnimationClip('Cat40Feed', MEAL, tracks, AdditiveAnimationBlendMode)
}

// The painted muzzle is part of the skinned mesh. Keep the little pink curl
// fixed at the lip on the head bone and pivot it up to either side of the nose.
function makeTongue() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const color = c.createLinearGradient(46, 8, 46, 85)
  color.addColorStop(0, '#ffa298')
  color.addColorStop(.55, '#f06065')
  color.addColorStop(1, '#ac3642')
  const tip = new Path2D('M20 76 C18 52 4 9 44 8 C87 6 79 48 73 75 Q48 92 20 76Z')
  c.strokeStyle = '#722c28'
  c.lineWidth = 7
  c.stroke(tip)
  c.fillStyle = color
  c.fill(tip)
  c.fillStyle = '#b83c45'
  c.fill(new Path2D('M47 22 Q39 34 48 68 Q49 42 47 22Z'))
  c.fillStyle = '#ffdbbf'
  c.fill(new Path2D('M24 28 Q27 14 41 16 Q32 20 24 28Z'))
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const tongue = new Sprite(new SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }))
  tongue.name = 'Cat40_Tongue'
  tongue.raycast = () => {}
  tongue.renderOrder = 14
  tongue.center.set(.5, .19)
  tongue.position.set(.02, .216, .273)
  return tongue
}

export function createCatPetting(scene, mixer, sounds, heart) {
  const root = scene.getObjectByName('Window_Cat40_Root')
  if (!root) return null
  const idle = scene.userData.__idles?.find(item => item.root === root)?.idle
  const head = root.getObjectByName('Cat40_Head')
  let meal, tongue
  let action, anchor, timer, watching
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
    if (meal || document.hidden || root.userData.__actions?.some(a => a.isRunning())) return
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

  function updatePetting(dt) {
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

  function mouth(out) {
    return head.localToWorld(out.set(.02, .216, .273))
  }

  function feed() {
    if (meal || !head || document.hidden) return false
    settle()
    sounds.preload(PURR)
    const awake = root.userData.__actions?.some(a => a.isRunning())
    const pose = mixer.clipAction(feedingPose(awake))
    pose.paused = true
    pose.play()
    meal = { pose, start: performance.now() / 1000, purring: false }
    return true
  }

  function cancelFeed() {
    if (!meal) return
    mixer.uncacheAction(meal.pose.getClip())
    tongue?.removeFromParent()
    if (meal.purring) {
      heart.current?.classList.remove('purring')
      sounds.stop(PURR, document.hidden ? 0 : .24)
    }
    meal = null
  }

  function updateFeed() {
    const t = performance.now() / 1000 - meal.start
    if (t >= MEAL || document.hidden) return cancelFeed()
    const reduced = reduce.matches
    const amount = MathUtils.smoothstep(t, 0, .25) * (1 - MathUtils.smoothstep(t, 2.85, MEAL))
    meal.pose.time = reduced ? 2.15 : t
    meal.pose.setEffectiveWeight(amount * (reduced ? .32 : 1))
    const u = (t - 1.22) / .42
    if (!reduced && u > 0 && u < 2) {
      tongue ??= makeTongue()
      if (!tongue.parent) head.add(tongue)
      const progress = u % 1
      const sweep = Math.sin(progress * Math.PI)
      tongue.scale.set(.068 * Math.sqrt(sweep), .085 * sweep, 1)
      tongue.material.rotation = (u < 1 ? 1 : -1) * (1.2 * progress - .15)
    } else tongue?.removeFromParent()
    if (t >= 1.4 && !meal.purring) {
      meal.purring = true
      heart.current?.classList.add('purring')
      sounds.play(PURR, { loop: true, volume: .14 })
    }
  }

  function update(dt, look) {
    updatePetting(dt)
    const eating = !!meal
    if (eating) updateFeed()
    if (!look || !idle) {
      if (!watching) return eating
      mixer.uncacheAction(watching.getClip())
      watching = null
    } else {
      // Yield to a stroke or the normal wake-up without restarting either one.
      watching ??= mixer.clipAction(birdPose()).play()
      watching.setEffectiveWeight(look * (1 - weight) * idle.getEffectiveWeight() * (1 - (meal?.pose.weight ?? 0)))
    }
    return true
  }

  function dispose() {
    cancelFeed()
    if (tongue) {
      tongue.material.map.dispose()
      tongue.material.dispose()
      tongue = null
    }
    settle()
    if (action) mixer.uncacheAction(action.getClip())
    if (watching) mixer.uncacheAction(watching.getClip())
    action = watching = null
    weight = lean = 0
  }

  return {
    root, stroke, leave, settle, update, dispose, mouth, feed, cancelFeed,
    get feeding() { return !!meal },
    get canFeed() { return !!head && !meal && !document.hidden },
  }
}
