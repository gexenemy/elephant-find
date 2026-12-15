import * as THREE from 'three'

// Left to right in the painting. Each pair hangs at a similar depth, away from the elephants.
const pairs = [
  ['Gingerbread', 'Drop'], ['Heart', 'Ball23'], ['Ball26', 'Ball16'],
  ['FlakeToy', 'Diamond25'], ['Star22', 'SnowToy'], ['WebTech', 'Wood21'],
]

// A local additive rotation keeps the toy on its original hook and leaves the Blender pose intact.
function swing(name, degrees, delay, duration) {
  const times = [], values = []
  for (let i = 0; i <= 36; i++) {
    const u = i / 36
    const angle = THREE.MathUtils.degToRad(degrees) * Math.sin(3 * Math.PI * u) * (1 - u) ** 2
    times.push(delay + duration * u)
    values.push(0, 0, Math.sin(angle / 2), Math.cos(angle / 2))
  }
  return new THREE.QuaternionKeyframeTrack(name + '.quaternion', times, values)
}

function listen(cat) {
  // Cat40Sleep already has a double ear twitch at frames 150–162. Only borrow this bone.
  const tracks = []
  const phase = cat.idle.time
  const ear = cat.idle.getClip().tracks.find(track => track.name === 'Cat40_EarR.quaternion')
  if (ear && (phase < 4.4 || phase > 5.3)) {
    const twitch = ear.clone().trim(5, 5.41).shift(-5)
    THREE.AnimationUtils.makeClipAdditive(new THREE.AnimationClip('Twitch', -1, [twitch]))
    tracks.push(twitch.shift(0.16))
  }
  // A small follow-through of the tail tip. Leave its own large sleeping flick alone.
  if (phase < 7.3 || phase > 9.2) {
    tracks.push(swing('Cat40_Tail3', 12, 0.26, 0.84), swing('Cat40_Tail4', 21, 0.32, 0.84))
  }
  return tracks
}

// Answer the three waves of the gingerbread man's hand, a beat behind him.
// The fish stays on the dish. Its real jump also owns the Arc shape key.
function waveBack() {
  const times = [0], weights = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const start = 0.82 + i * 2 / 3
    // Keep the outward flick shorter, the tip is just 5 px from the edge at 720p.
    for (let j = 0; j <= 16; j++) {
      const u = j / 16
      const bend = Math.sin(2 * Math.PI * u) * (1 - i * 0.12)
      times.push(start + 0.56 * u)
      weights.push(0.7 * Math.max(0, bend), 0.46 * Math.max(0, -bend), 0)
    }
  }
  return new THREE.NumberKeyframeTrack('Table_FishPlate_Fish.morphTargetInfluences', times, weights)
}

// A single lazy swing of the stockinged feet. Leave the torso and waving arm
// for Toy35Kick / Toy35Rock when the player actually presses the doll.
function swingFeet() {
  const times = [], weights = []
  for (let i = 0; i <= 48; i++) {
    const u = i / 48
    const phase = Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI)
    const left = Math.max(0, phase), right = Math.max(0, -phase)
    times.push(u * 1.68)
    weights.push(0.46 * left, 0.29 * right, 0.37 * right, 0.25 * left, 0, 0)
  }
  return new THREE.NumberKeyframeTrack('Shelf_Toy35.morphTargetInfluences', times, weights)
}

export function createRoomInteractions(scene, mixer, links) {
  const neighbours = new Map()
  for (const [left, right] of pairs) {
    const a = scene.getObjectByName('Tree_' + left + '_Hang')
    const b = scene.getObjectByName('Tree_' + right + '_Hang')
    if (a && b) {
      neighbours.set(a, { root: b, sign: 1 })
      neighbours.set(b, { root: a, sign: -1 })
    }
  }
  const cat = scene.userData.__idles?.find(item => item.root.name === 'Window_Cat40_Root')
  const fish = scene.getObjectByName('Table_FishPlate')
  const serving = fish?.getObjectByName('Table_FishPlate_Fish')
  const doll = scene.getObjectByName('Shelf_Toy35_Root')
  const active = new Map()
  let refresh = false

  function play(root, tracks) {
    const clip = new THREE.AnimationClip('Response', -1, tracks, THREE.AdditiveAnimationBlendMode)
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play()
    active.set(root, { action, casts: !!root.getObjectByProperty('castShadow', true) })
  }

  function cancel(root) {
    const item = active.get(root)
    if (!item) return
    refresh ||= item.casts
    mixer.uncacheAction(item.action.getClip())
    active.delete(root)
  }

  function restFeet() {
    if (!doll || active.has(doll) || doll.userData.__actions?.some(a => a.isRunning())) return
    play(doll, [swingFeet()])
    return () => cancel(doll)
  }

  // Only release our own swing. A real click can replace it before midnight ends.
  function chime(root, degrees) {
    if (active.has(root) || root.userData.__actions?.some(a => a.isRunning())) return
    play(root, [swing(root.name, degrees, 0, 1.85)])
    const response = active.get(root)
    return () => { if (active.get(root) === response) cancel(root) }
  }

  function respond(source) {
    if (source === fish) links.fish = fish.userData.__actions.find(a => a.getClip().name === 'FishFlop')
    if (source.name === 'Table_CookiePlate' && serving?.visible && !active.has(fish) &&
        !fish.userData.__actions?.some(a => a.isRunning())) {
      play(fish, [waveBack()])
    }
    if (source.name === 'Elephant_08_Train' && cat && !cat.busy &&
        cat.idle.getEffectiveWeight() >= 0.99 && !cat.root.userData.__actions?.some(a => a.isRunning())) {
      play(cat.root, listen(cat))
    }
    // The two lit outline ornaments sit beside the lower strand of the painted garland.
    if (source.name === 'Tree_Star20_Hang' || source.name === 'Tree_Flake13_Hang') {
      const t = performance.now() / 1000
      if (t - links.waveAt >= 1.65) {
        links.bulb = source.name === 'Tree_Star20_Hang' ? 32 : 37
        links.waveAt = t
      }
    }
    const peer = neighbours.get(source)
    if (!peer || active.has(peer.root) || peer.root.userData.__actions?.some(a => a.isRunning())) return
    play(peer.root, [swing(peer.root.name, peer.sign * 3.8, 0.09, 1.02)])
  }

  function update() {
    if (links.fish && !links.fish.isRunning()) links.fish = null
    let moving = false
    for (const [root, { action, casts }] of active) {
      if (!action.isRunning()) cancel(root)
      else if (casts) moving = true
    }
    const dirty = moving || refresh
    refresh = false
    return dirty
  }

  function dispose() {
    for (const root of active.keys()) cancel(root)
  }

  return { respond, cancel, restFeet, chime, update, dispose, get moving() { return active.size > 0 } }
}
