import * as THREE from 'three'
import { FIRST, STEP, DURATION } from './midnight.js'

// Another clock face, this time on the tree, from one o'clock to twelve.
// Place the glints just off the paint on the upper edge of each decoration.
const hours = [
  ['Ball2', .062, 11], ['Ball', .084, 42], ['Diamond25', .054, 43],
  ['Gingerbread', .087, 40], ['Toy12', .077, 38], ['Ball19', .058, 34],
  ['Ball14', .047, 31], ['Ball26', .041, 29], ['Cone33', .035, 22],
  ['Heart', .065, 20], ['Star22', .046, 17], ['Ball15', .05, 2],
]

function starlight() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d', { willReadFrequently: true })
  g.translate(64, 64)
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, 64)
  halo.addColorStop(0, '#ffef9f')
  halo.addColorStop(.21, '#ffac28a6')
  halo.addColorStop(.62, '#ff7c1730')
  halo.addColorStop(1, '#ff792000')
  g.fillStyle = halo
  g.fillRect(-64, -64, 128, 128)
  for (const [radius, color] of [[43, '#fffbd4'], [22, '#ffdf76']]) {
    g.fillStyle = color
    g.beginPath()
    for (let i = 0; i < 4; i++) {
      g.moveTo(0, 0)
      g.lineTo(radius, 0)
      g.quadraticCurveTo(4, 4, 0, radius)
      g.rotate(Math.PI / 2)
    }
    g.fill()
    g.rotate(Math.PI / 4)
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

const smooth = THREE.MathUtils.smoothstep

export function createMidnightToys(scene, links, reactions) {
  const slots = []
  let map, origin, wave

  function prepare() {
    map = starlight()
    origin = scene.getObjectByName('Shelf_Clock_Cap').getWorldPosition(new THREE.Vector3())
    for (const [name, below, bulb] of hours) {
      const root = scene.getObjectByName('Tree_' + name + '_Hang')
      const star = new THREE.Sprite(new THREE.SpriteMaterial({
        map, transparent: true, depthTest: false, depthWrite: false,
        toneMapped: false, blending: THREE.AdditiveBlending,
      }))
      star.name = 'Midnight_' + name
      star.raycast = () => {}
      star.renderOrder = 14
      slots.push({ star, root, below, bulb })
    }
  }

  function update(t) {
    if (!map) prepare()
    const last = t - FIRST - 11 * STEP
    const finale = smooth(last, 0, .55) * (1 - smooth(last, .7, 1.95))
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]
      const { star, root, below, bulb } = slot
      const age = t - FIRST - i * STEP
      const side = i % 2 ? 1 : -1
      if (age < 0) {
        // The twelve stars travel together from the pin to the left window.
        // Position along the arc is time-based, including the staggered tail.
        const u = (t - .12 - i * .027) / 1.16
        if (!links || u <= 0 || u >= 1) {
          if (star.parent) star.removeFromParent()
          continue
        }
        const v = smooth(u, 0, 1)
        const spread = Math.sin(Math.PI * u)
        star.position.copy(origin)
        star.position.x -= 5.34 * v
        star.position.y += .44 * v + spread * (.47 * Math.cos(v * 7) + .11 * Math.sin(i * 5))
        star.scale.setScalar(i ? .09 - i * .004 : .255)
        star.material.opacity = (1 - i * .058) * smooth(u, 0, .1) * (1 - smooth(u, .85, 1))
        star.material.rotation = u * 2
      } else {
        if (!slot.lit) {
          slot.lit = true
          if (links && root && age < STEP) {
            slot.stop = reactions.chime(root, side * 13)
            if (i % 3 === 0 || i === 11) {
              links.bulb = bulb
              wave = performance.now() / 1000 - age
              links.waveAt = wave
            }
          }
        }
        if (!root) continue
        root.localToWorld(star.position.set(.03 * side, -below, 0))
        const pulse = links ? smooth(age, 0, .15) * (1 - smooth(age, .17, .82)) : 0
        const glow = links ? .13 + .09 * Math.cos(age * 5) + .45 * finale : .41
        star.material.opacity = smooth(age, 0, .16) * Math.min(1, .9 * pulse + glow)
          * (1 - smooth(t, 11.6, DURATION))
        star.scale.setScalar(links ? .084 + .15 * pulse + .077 * finale : .12)
        star.material.rotation = links ? .18 * side + pulse : .18 * side
      }
      if (!star.parent) scene.add(star)
    }
  }

  function clear() {
    if (links && wave != null && links.waveAt === wave) links.waveAt = -Infinity
    wave = null
    for (const slot of slots) {
      slot.star.removeFromParent()
      slot.stop?.()
      slot.stop = null
      slot.lit = false
    }
  }

  function dispose() {
    clear()
    for (const { star } of slots) star.material.dispose()
    slots.length = 0
    map?.dispose()
    map = null
  }
  return { update, clear, dispose }
}
