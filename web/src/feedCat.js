import { MathUtils, Vector3 } from 'three'
import { holdFish } from './fishGesture.js'
import { fishBones } from './fishBones.js'

const { smoothstep, lerp } = MathUtils
const now = () => performance.now() / 1000
const ignore = () => {}

export function createFeeding(scene, camera, canvas, cat, onSecret) {
  const fish = scene.getObjectByName('Table_FishPlate_Fish')
  if (!fish || !cat) return null
  const plate = fish.parent
  const hitTest = fish.raycast
  let phase = 'idle', started, releasePointer, carried, bones
  let reduced, shadowDirty = false
  const start = new Vector3(), mouth = new Vector3(), temp = new Vector3()
  let startScale
  const rest = new Vector3()
  const grip = { x: 0, y: 0, near: false, touch: false }
  const feeding = {
    fish, plate, begin, update, cancel, dispose,
    get busy() { return phase !== 'idle' },
  }

  // Use the real mesh with its three shape keys, without letting the mixer,
  // a table shadow or the painted furniture follow it across the room.
  function lift() {
    if (!carried) {
      carried = fish.clone(false)
      carried.name = 'FishInMitten'
      carried.material = fish.material.clone()
      // Material.clone() drops the room's no-shadow-sampling program key.
      // Keep the compiled fish shader on the very first drag.
      carried.material.onBeforeCompile = fish.material.onBeforeCompile
      carried.material.customProgramCacheKey = fish.material.customProgramCacheKey
      carried.castShadow = carried.receiveShadow = false
      carried.raycast = ignore
    }
    fish.getWorldPosition(rest)
    fish.visible = false
    fish.raycast = ignore
    shadowDirty = true
    scene.add(carried)
    phase = 'drag'
    started = now()
  }

  function move(x, y, near, touch) {
    if (phase === 'hold') lift()
    grip.x = x
    grip.y = y
    grip.near = near
    grip.touch = touch
  }

  function drop(near) {
    releasePointer = null
    started = now()
    // A quick swipe can arrive and finish between two rendered frames.
    poseDrag(started)
    start.copy(carried.position)
    startScale = carried.scale.x
    if (near && cat.feed()) {
      phase = 'meal'
      onSecret?.('feed')
      canvas.dataset.feedingCat = ''
      bones ??= fishBones()
      plate.localToWorld(bones.position.set(.007, .074, .003))
      const width = unitsAt(bones.position) * 196
      bones.scale.set(width, width / 4, 1)
    } else if (reduced) cancel()
    else phase = 'return'
  }

  function begin(event, still, click) {
    phase = 'hold'
    reduced = still
    releasePointer = holdFish(canvas, event, {
      move, drop, cancel,
      click() {
        releasePointer = null
        phase = 'idle'
        click()
      },
    })
  }

  function cancel() {
    if (phase === 'idle') return
    releasePointer?.()
    releasePointer = null
    delete canvas.dataset.feedingCat
    if (phase === 'meal') cat.cancelFeed()
    bones?.removeFromParent()
    carried?.removeFromParent()
    if (phase !== 'hold') {
      fish.visible = true
      fish.raycast = hitTest
      shadowDirty = true
    }
    phase = 'idle'
  }

  function unitsAt(position) {
    return -2 * temp.copy(position).applyMatrix4(camera.matrixWorldInverse).z /
      (1920 * camera.projectionMatrix.elements[0])
  }

  // Work in camera space in front of the nearest toy. Match the same
  // horizontal fit as the painting, including a cropped wide window.
  function atPixel(out, x, y) {
    const m = camera.projectionMatrix.elements
    const depth = .82
    out.set((x / 960 - 1 + m[8]) * depth / m[0],
      depth * ((1 + m[9]) / m[5] - y / (960 * m[0])), -depth)
    out.applyMatrix4(camera.matrixWorld)
  }

  function poseDrag(t) {
    const { x, y, near, touch } = grip
    const size = 80 + 98 * smoothstep(x, 170, 1790)
    // Let the tail trail to the right as the pointer reaches the windowsill.
    // Keep the fish below the nose instead of covering the cat's eyes.
    const approach = 1 - smoothstep(Math.hypot(x - 106, y - 500), 55, 140)
    atPixel(carried.position, x + (.12 + .44 * approach) * size,
      y + lerp(touch ? -40 : -14, 14, approach))
    carried.scale.setScalar(unitsAt(carried.position) * size)
    carried.rotation.set(1.05, -.517, lerp(.13, -.22, approach), 'ZXY')
    carried.material.color.copy(fish.material.color).multiplyScalar(near ? 2.4 : 1.8)
    const tail = reduced ? 0 : .27 * Math.sin(t * 11)
    carried.morphTargetInfluences[0] = Math.max(0, tail)
    carried.morphTargetInfluences[1] = Math.max(0, -tail)
    carried.morphTargetInfluences[2] = reduced ? 0 : .2
  }

  function settle(u) {
    carried.position.lerpVectors(start, rest, u)
    carried.scale.setScalar(lerp(startScale, plate.scale.x, u))
    carried.rotation.set(1.05, -.517, .13, 'ZXY')
    carried.quaternion.slerp(plate.quaternion, u)
    carried.material.color.copy(fish.material.color).multiplyScalar(1.8 - .8 * u)
    carried.morphTargetInfluences.fill(0)
  }

  function eat(t) {
    if (t >= 4.65) return cancel()
    if (t < 1.2) {
      cat.mouth(mouth).project(camera)
      const take = reduced ? 0 : smoothstep(t, .76, 1.18)
      const offer = reduced ? 1 : smoothstep(t, 0, .28)
      const x = (1 + mouth.x) * 960
      const m = camera.projectionMatrix.elements
      const y = (1 - mouth.y) * 960 * m[0] / m[5]
      atPixel(carried.position, x + (1 - take) * 3, y + (1 - take) * 4)
      const size = unitsAt(carried.position) * 74 * (1 - take)
      carried.rotation.set(1.05, -.517, reduced ? 0 : -.22 - .16 * take, 'ZXY')
      carried.scale.setScalar(size)
      // Bring the nose of the fish to the actual lip, with the tail outside.
      temp.set(-.4, .05, .22).applyQuaternion(carried.quaternion)
      carried.position.addScaledVector(temp, -size).lerp(start, 1 - offer)
      carried.morphTargetInfluences[0] = reduced ? 0 : .22 * Math.sin(t * 14) ** 2
      carried.morphTargetInfluences[1] = 0
      carried.morphTargetInfluences[2] = take * .7
    } else if (t < 4.05 || reduced) {
      if (carried.parent) carried.removeFromParent()
    } else {
      // Regrow in place. The original fish resumes ownership after the last frame.
      if (!carried.parent) scene.add(carried)
      settle(1)
      const u = smoothstep(t, 4.05, 4.64)
      carried.scale.multiplyScalar(u)
      carried.morphTargetInfluences[2] = Math.sin(Math.PI * u) * .65
      carried.material.color.multiplyScalar(1 + .85 * (1 - u))
    }
    if (t >= 2.15 && canvas.hasAttribute('data-feeding-cat')) delete canvas.dataset.feedingCat
    if (t >= 1.07) {
      if (!bones.parent) scene.add(bones)
      bones.material.opacity = reduced ? 1 : smoothstep(t, 1.07, 1.36) * (1 - smoothstep(t, 3.92, 4.23))
    }
  }

  function update() {
    if (phase === 'drag') poseDrag(now())
    else if (phase === 'meal') eat(now() - started)
    else if (phase === 'return') {
      const u = smoothstep(now() - started, 0, .36)
      if (u === 1) cancel()
      else settle(u)
    }
    const changed = shadowDirty
    shadowDirty = false
    return changed
  }

  function dispose() {
    cancel()
    carried?.material.dispose()
    bones?.material.map.dispose()
    bones?.material.dispose()
    carried = bones = null
  }
  return feeding
}
