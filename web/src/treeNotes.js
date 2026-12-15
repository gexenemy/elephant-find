import * as THREE from 'three'

// Height below the hook in model units, nearest bulb on the wire, side for
// the little note. The attachment point moves with the player's own swings.
const places = {
  Tree_Heart_Hang: [0.119, 20, -1],
  Tree_Star22_Hang: [0.082, 18, -1],
  Tree_Deer_Hang: [0.114, 17, 1],
  Tree_Ball14_Hang: [0.075, 30, -1],
  Tree_Ball19_Hang: [0.093, 34, 1],
  Tree_Star20_Hang: [0.074, 21, 1],
  Tree_FlakeToy_Hang: [0.122, 38, 1],
  Tree_Ball23_Hang: [0.080, 19, -1],
  Tree_Ball2_Hang: [0.096, 11, 1],
  Tree_Ball15_Hang: [0.087, 2, 1],
}

function texture(draw) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  draw(c.getContext('2d', { willReadFrequently: true }))
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function paintNote(g) {
  const gold = g.createLinearGradient(36, 16, 77, 110)
  gold.addColorStop(0, '#ffdc61')
  gold.addColorStop(0.35, '#fffddd')
  gold.addColorStop(0.7, '#ffcc51')
  gold.addColorStop(1, '#fff3ac')
  g.fillStyle = gold
  g.strokeStyle = '#9b4b1a'
  g.lineWidth = 5
  g.lineJoin = 'round'
  g.shadowColor = '#ffae20'
  g.shadowBlur = 12
  const path = new Path2D('M57 80 L57 17 Q58 10 65 15 C74 29 111 32 91 67 C90 48 73 47 67 42 L67 91 C67 110 29 119 27 100 C25 87 43 78 57 80Z')
  g.stroke(path)
  g.fill(path)
  g.fillStyle = '#ffffcf'
  for (const [x, y, r] of [[37, 45, 12], [89, 84, 9], [27, 61, 4]]) {
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, d = i % 2 ? 0.26 * r : r
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.24)
    }
    g.closePath()
    g.fill()
  }
}

function paintLight(g) {
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  glow.addColorStop(0, '#fff3a8b8')
  glow.addColorStop(0.42, '#ffb7378c')
  glow.addColorStop(0.64, '#ff982c40')
  glow.addColorStop(1, '#ff8b1800')
  g.fillStyle = glow
  g.fillRect(0, 0, 128, 128)
}

function sprite(map, name, blending) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending,
  }))
  s.name = name
  s.raycast = () => {}
  s.renderOrder = 14
  return s
}

const envelope = (t, duration) => t <= 0 || t >= duration ? 0
  : t < 0.055 ? t / 0.055 : ((duration - t) / (duration - 0.055)) ** 2

export function createTreeNotes(scene, links) {
  let noteMap, lightMap, next = 0, active = false, finish = -Infinity
  const slots = []
  function strike(name, at, last) {
    const toy = scene.getObjectByName(name)
    if (!toy) return
    const [below, bulb, side] = places[name]
    if (!slots[next]) {
      noteMap ??= texture(paintNote)
      lightMap ??= texture(paintLight)
      slots.push({
        note: sprite(noteMap, 'Tree_MusicalNote', THREE.NormalBlending),
        light: sprite(lightMap, 'Tree_MusicalGlow', THREE.AdditiveBlending),
      })
    }
    const previous = slots[(next + 3) % 4]
    const slot = slots[next]
    next = (next + 1) % 4
    // Repeated notes fan out on either side of the same ornament.
    const direction = links && previous?.toy === toy && at - previous.at < 0.6 ? -previous.side : side
    Object.assign(slot, { toy, at, below, bulb, side: direction, last })
    if (!slot.note.parent) scene.add(slot.note, slot.light)
    active = true
    if (links) links.songWave = wave
    if (last) finish = at
  }

  function wave(i, t) {
    let peak = 0
    for (const slot of slots) {
      const distance = Math.abs(i - slot.bulb)
      if (distance > 4) continue
      peak = Math.max(peak, (1 - 0.16 * distance) * envelope(t - slot.at - distance * 0.026, 0.4))
    }
    return Math.max(peak, envelope(t - finish - (43 - i) * 0.017, 0.47))
  }

  function update(now) {
    if (!active) return
    let visible = false
    for (const slot of slots) {
      const { toy, at, below, side, last, note, light } = slot
      if (!note.parent) continue
      const t = Math.max(0, now - at)
      const u = t / (last ? 1.18 : 0.72)
      if (u >= 1) {
        scene.remove(note, light)
        continue
      }
      visible = true
      toy.localToWorld(light.position.set(0, -below, 0))
      light.scale.setScalar(last ? 0.34 : 0.265)
      light.material.opacity = (last ? 1 : 0.77) * envelope(t, last ? 1.05 : 0.48)
      note.position.copy(light.position)
      note.position.x += side * (0.067 + (links ? 0.035 * Math.sin(Math.PI * u) : 0))
      note.position.y += 0.048 + (links ? 0.096 * u : 0)
      note.scale.setScalar(last ? 0.094 : 0.08)
      note.material.rotation = -side * (links ? 0.28 * Math.sin(Math.PI * u) : 0.14)
      note.material.opacity = Math.min(1, u * 10) * (1 - THREE.MathUtils.smoothstep(u, 0.38, 1))
    }
    if (!visible && now - finish > 1.21) clear()
  }

  function clear() {
    if (!active) return
    for (const slot of slots) {
      scene.remove(slot.note, slot.light)
      slot.at = -Infinity
    }
    if (links) links.songWave = null
    finish = -Infinity
    active = false
  }

  function dispose() {
    clear()
    for (const { note, light } of slots) {
      note.material.dispose()
      light.material.dispose()
    }
    noteMap?.dispose()
    lightMap?.dispose()
    noteMap = lightMap = null
    slots.length = next = 0
  }

  return { strike, update, clear, dispose }
}
