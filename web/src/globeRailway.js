import * as THREE from 'three'

const { smoothstep, clamp } = THREE.MathUtils
const RADIUS = 0.245
const TRACK_SCALE = RADIUS / 0.72
const FLOOR = 0.362
const FRONT = -0.312 // towards the camera from the centre of the table globe
const ignoreRay = () => {}

// Reuse the room's geometry, morph pose, textures and compiled material variants.
// Only the miniature's tint and transparency belong to the visit.
function miniature(source) {
  const copy = source.clone()
  const materials = []
  copy.traverse(o => {
    o.name = 'Mini_' + o.name
    o.raycast = ignoreRay
    o.castShadow = o.receiveShadow = false
    if (!o.isMesh) return
    const base = o.material
    const m = o.material = base.clone()
    m.onBeforeCompile = base.onBeforeCompile
    m.customProgramCacheKey = base.customProgramCacheKey
    m.color.multiplyScalar(m.map ? 3.2 : 1.65)
    materials.push(m)
    o.renderOrder = 2 // ahead of the snow and the painted glints of the glass
  })
  return { copy, materials }
}

function glow(parent, map, color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending,
  }))
  s.scale.setScalar(size)
  s.raycast = ignoreRay
  s.renderOrder = 3
  parent.add(s)
  return s
}

// A short ribbon of sparks leads the eye across the room, then back to the
// opposite side of the tree. One buffer and the existing snowflake map.
function createSignal(train, globe, snow) {
  const count = 88
  const geo = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
  const col = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', col)
  const mat = snow.material.clone()
  mat.blending = THREE.AdditiveBlending
  mat.depthTest = false
  mat.size = 0.036
  const trail = new THREE.Points(geo, mat)
  trail.name = 'Railway_Signal'
  trail.frustumCulled = false
  trail.renderOrder = 9
  trail.raycast = ignoreRay
  const tip = glow(trail, mat.map, 0xffc258, 0.106)
  tip.material.depthTest = false
  tip.renderOrder = 10
  const a = train.position.clone(), b = globe.position.clone(), p = new THREE.Vector3()
  function update(u) {
    const back = u > 0.5
    const t = back ? (u - 0.93) / 0.24 : (u + 0.24) / 0.24
    trail.visible = t > 0 && t < 1.25
    if (!trail.visible) return
    a.x = train.position.x + (back ? 0.56 : -0.55)
    a.y = train.position.y + 0.115
    b.y = globe.position.y + 0.585 * globe.scale.y
    for (let i = 0; i < count; i++) {
      const age = i / count
      const x = clamp(t - 0.25 * age, 0, 1)
      const k = back ? 1 - x : x
      // The tree is 3.5 times farther from the camera than the glass.
      p.lerpVectors(a, b, k / (0.286 + 0.714 * k))
      const spread = age * (0.017 + 0.045 * (1 - k))
      p.y += Math.sin(k * Math.PI) * (back ? -0.09 : 0.147) + Math.sin(i * 43 + t * 5) * spread
      p.x += Math.sin(i * 11) * spread
      pos.setXYZ(i, p.x, p.y, p.z)
      const light = smoothstep(x, 0, 0.1) * (1 - smoothstep(x, 0.89, 1)) * (1 - age)
      const value = light * (0.62 + 0.38 * Math.cos(i * 27 + t * 21))
      col.setXYZ(i, value, value * 0.55, value * 0.12)
      if (!i) {
        tip.position.copy(p)
        tip.scale.setScalar(0.043 + 0.11 * (1 - k))
        tip.material.opacity = light
      }
    }
    pos.needsUpdate = col.needsUpdate = true
  }
  return { trail, update, dispose() { geo.dispose(); mat.dispose(); tip.material.dispose() } }
}

export function createGlobeRailway(scene, train, track, { root, points }) {
  const scale = root.scale.clone()
  const shadow = scene.getObjectByName('SnowGlobe_ContactShadow')
  const shadowScale = shadow?.scale.clone()
  const group = new THREE.Group()
  group.name = 'Globe_Railway'
  const rails = miniature(track)
  rails.copy.position.set(0, FLOOR, 0)
  group.add(rails.copy)

  const cars = ['Train_Loco', 'Train_Car', 'Train_Wagon'].map(name => {
    const car = miniature(train.getObjectByName(name))
    car.copy.scale.set(0.54, 0.54, TRACK_SCALE)
    group.add(car.copy)
    return car
  })
  const map = points.material.map
  const lamp = glow(cars[0].copy, map, 0xffc355, 0.21)
  lamp.position.set(0.162, 0.117, 0)
  const steam = Array.from({ length: 5 }, () => glow(group, map, 0xffedd8, 0.05))
  const halo = glow(group, map, 0xffa83e, 0.78)
  halo.position.set(0, 0.56, -0.04)
  const signal = createSignal(train, root, points)

  function hide() {
    group.removeFromParent()
    signal.trail.removeFromParent()
    root.scale.copy(scale)
    shadow?.scale.copy(shadowScale)
  }

  function show(u, reduced) {
    if (u < -0.24 || u >= 1.24) {
      if (group.parent) hide()
      return
    }
    if (!group.parent) {
      root.add(group)
      if (!reduced) scene.add(signal.trail)
    }
    const light = reduced
      ? smoothstep(u, 0, 0.14) * (1 - smoothstep(u, 0.8, 1))
      : smoothstep(u, -0.11, 0.105) * (1 - smoothstep(u, 0.89, 1.105))
    const magnification = reduced ? 1 : 1 + 0.66 * light
    root.scale.copy(scale).multiplyScalar(magnification)
    shadow?.scale.copy(shadowScale).multiplyScalar(magnification)
    if (!reduced) signal.update(u)
    group.visible = light > 0
    if (!group.visible) return

    halo.material.opacity = 0.62 * light
    // Let the steel emerge from the snow. Changing the original opaque
    // track to transparent would compile a new lit shader during the trip.
    // Narrow the ring below the snow to keep even the outer sleepers inside the glass.
    const buried = reduced ? 0 : 1 - light
    rails.copy.position.y = FLOOR - 0.029 * buried
    rails.copy.scale.setScalar(TRACK_SCALE * (1 - 0.13 * buried))
    // Each axle follows the curved rails. The engine rounds the house first.
    const phase = reduced ? 0 : 1 - 2 * u
    const lead = 3.8 * phase * (0.60 + 0.40 * phase * phase) - 0.76
    for (let i = 0; i < cars.length; i++) {
      const { copy, materials } = cars[i]
      const theta = lead + i * 0.76
      const alpha = light * (1 - smoothstep(Math.abs(theta), 2.04, 2.82))
      copy.visible = alpha > 0
      if (!copy.visible) continue
      copy.position.set(RADIUS * Math.sin(FRONT + theta), FLOOR + 0.026 * TRACK_SCALE, RADIUS * Math.cos(FRONT + theta))
      copy.rotation.set(0, Math.PI + FRONT + theta, 0)
      for (const m of materials) m.opacity = alpha
    }
    lamp.material.opacity = light
    for (let i = 0; i < steam.length; i++) {
      const puff = steam[i]
      const age = (i / steam.length + (reduced ? 0 : u * 5)) % 1
      const angle = FRONT + lead - 0.17 + age * 0.75
      const r = RADIUS - 0.05 * age
      puff.position.set(r * Math.sin(angle), 0.52 + age * 0.151, r * Math.cos(angle))
      puff.scale.setScalar(0.041 + 0.082 * age)
      puff.material.opacity = light * (1 - smoothstep(Math.abs(angle - FRONT), 1.7, 2.38)) * (1 - age) * 0.76
    }
  }

  function dispose() {
    hide()
    // All geometry and textures here are borrowed from the room.
    group.traverse(o => o.material?.dispose())
    signal.dispose()
  }

  return { show, hide, dispose }
}
