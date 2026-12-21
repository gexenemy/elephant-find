import { Box3, BufferGeometry, Mesh, Raycaster, Sphere, Vector2, Vector3 } from 'three'
import { aimMitten } from './mittenCursor.js'
import { isTreeCanopy } from './sceneSetup.js'

// The two static tree occluders cover half the room. Their triangles already
// run in roughly spatial order. Test one small bounding sphere per batch
// before doing exact triangle tests. These views never enter the render scene.
const patches = new WeakMap()
export function hoverTargets(scene) {
  const targets = []
  scene.traverse(object => {
    if (!object.isMesh || object.userData.hybrid_role === 'shadow_catcher') return
    const { index, attributes } = object.geometry
    if (!isTreeCanopy(object) || !index || index.count < 3000 || object.userData.hybrid_role !== 'occluder') {
      targets.push(object)
      return
    }
    if (!patches.has(object)) {
      const parts = [], point = new Vector3(), size = 96 * 3
      for (let first = 0; first < index.count; first += size) {
        const end = Math.min(first + size, index.count)
        const box = new Box3()
        for (let j = first; j < end; j++) box.expandByPoint(point.fromBufferAttribute(attributes.position, index.getX(j)))
        const geometry = new BufferGeometry()
        geometry.setAttribute('position', attributes.position)
        geometry.setIndex(index)
        geometry.setDrawRange(first, end - first)
        geometry.boundingBox = box
        geometry.boundingSphere = box.getBoundingSphere(new Sphere())
        const part = new Mesh(geometry, object.material)
        part.name = object.name
        part.userData = object.userData
        part.matrixWorld = object.matrixWorld
        parts.push(part)
      }
      patches.set(object, parts)
    }
    targets.push(...patches.get(object))
  })
  return targets
}

const HOVER_DELAY = 0.055

export function trackHover(gl, camera, scene, paintedAt, pick, petting, checkGlass) {
  const canvas = gl.domElement
  const stage = canvas.closest('.stage')
  const ray = new Raycaster()
  const targets = hoverTargets(scene)
  const ndc = new Vector2()
  const hits = []

  let x, y, button, moveTime, dirty = false, tracking = false, wasMoving = false
  let current = null, age = 0, sincePick = 1

  function select(next) {
    if (next === current) return
    if (current === petting?.root) petting.leave()
    if (age >= HOVER_DELAY) aimMitten(false)
    current = next
    age = 0
  }

  function reset() {
    dirty = tracking = wasMoving = false
    moveTime = null
    petting?.settle()
    select(null)
  }

  function move(event) {
    if (event.pointerType === 'touch' || event.buttons) return reset()
    button = event.target.closest?.('[data-room-object]')
    if (event.target !== canvas && !button) return reset()
    x = event.clientX
    y = event.clientY
    moveTime = event.type === 'pointermove' && event.isPrimary ? event.timeStamp : null
    tracking = dirty = true
  }

  function sample(trip) {
    const rect = canvas.getBoundingClientRect()
    const u = (x - rect.left) / rect.width
    const v = (y - rect.top) / rect.height
    ndc.set(2 * u - 1, 1 - 2 * v)
    ray.setFromCamera(ndc, camera)
    hits.length = 0
    ray.intersectObjects(targets, false, hits)
    const item = pick(hits)
    checkGlass.current?.(!!petting && item?.root === petting.root)
    // Only an open ray can reach the painted books or bulbs. Finished objects
    // still block the pointer, even though their interaction is over.
    if (!item) return paintedAt(x, y) ?? null
    if (item.kind === 'blocked') return null
    const data = item.root.userData
    if (item.kind === 'target' && data.found && !(item.root === trip?.root && trip.ready)) return null
    if (item.kind === 'toy' && data.played && !data.anim_repeat) return null
    // Reuse the exact hit. A stationary pointer can be sampled again as
    // the room animates, but only a new movement can extend the purr.
    if (item.root === petting?.root && moveTime != null) {
      petting.stroke(u * 1920, v * 1920 * rect.height / rect.width, moveTime)
    }
    return item.root
  }

  function update(dt, moving, enabled, trip) {
    if (!tracking) return
    if (!enabled) {
      // Remember the tip so switching back by keyboard needs no mouse movement.
      moveTime = null
      petting?.settle()
      select(null)
      dirty = true
      return
    }
    sincePick += dt
    // Three updates world matrices during rendering, after this frame hook.
    // Recheck the settled pose once even if the last 10 Hz sample was just taken.
    if (wasMoving && !moving) dirty = true
    wasMoving = moving
    if (button) {
      // Painted buttons can become available again under a resting pointer.
      select(button.disabled || button.getAttribute('aria-disabled') === 'true' ? null : button)
    } else if (dirty ? sincePick >= 1 / 30 : moving && sincePick >= 0.1) {
      dirty = false
      sincePick = 0
      select(sample(trip))
      moveTime = null
    }
    if (!current || age >= HOVER_DELAY) return
    // Keep the picked object while it is busy. The tip can light up again
    // when it is ready, even if the player hasn't moved the mouse.
    const data = current.userData
    if (data?.__candleItem && Number.isFinite(data.__candleItem.t)) return
    const cane = data?.__candyItem
    if (cane && (cane.phase !== 'idle' || cane.eaten >= cane.bites)) return
    if (data?.anim_repeat && !data.aura && !data.glow_cycle && !data.candy &&
        data.__actions?.some(action => action.isRunning())) return
    age += Math.min(dt, 0.04)
    if (age >= HOVER_DELAY) aimMitten(true)
  }

  const controller = new AbortController()
  const options = { passive: true, signal: controller.signal }
  stage.addEventListener('pointerover', move, options)
  stage.addEventListener('pointermove', move, options)
  // Recheck the item on release even if the pointer stays at the click point.
  stage.addEventListener('pointerup', move, options)
  stage.addEventListener('pointerleave', reset, options)
  stage.addEventListener('pointercancel', reset, options)
  window.addEventListener('pointerdown', reset, { ...options, capture: true })
  window.addEventListener('blur', reset, options)
  window.addEventListener('resize', reset, options)
  document.addEventListener('visibilitychange', reset, options)
  return {
    update,
    get current() { return current },
    dispose() {
      controller.abort()
      reset()
    },
  }
}
