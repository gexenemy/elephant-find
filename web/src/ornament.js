import * as THREE from 'three'
import { applyBlenderCamera } from './blenderCamera.js'
import { BULBS, PALETTE, bulbLevel } from './treeLights.jsx'

/**
 * Glass ornament on the painted tree (Blender: custom property glass_ornament on the root, the ball is the mesh
 * with material MAT_Orn05_Glass). The hybrid scene has no environment, so a glossy ball would be a flat disc:
 *  1) a tiny procedural "room" (dark walls, warm fireplace on the right, cool window on the left, warm floor)
 *     is baked into an environment map used by the ornament only: that is the glass shine;
 *  2) the nearest garland bulbs are mirrored in the ball as small coloured glints that blink in step with the
 *     2D garland layer (same bulb list, colours and wave as treeLights.jsx).
 * Extras from Blender: ball_center (local, Blender axes), ball_radius (m), px_center / px_radius (painting px).
 */
const N_GLINTS = 7

function roomEnvironment(gl) {
  const scene = new THREE.Scene()
  const add = (color, k, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  scene.background = new THREE.Color(0.012, 0.02, 0.035) // dark blue room
  add([1.0, 0.42, 0.1], 9, 2.2, 1.6, [6, -1.2, 3]) // fireplace: right, low, a bit towards the camera
  add([1.0, 0.5, 0.2], 1.2, 9, 9, [0, -5, 2]) // floor lit by the fire
  add([0.3, 0.5, 1.0], 3.5, 1.4, 2.6, [-6, 1.2, 2.5]) // moonlit window: left
  add([0.9, 0.75, 0.5], 0.5, 8, 5, [0, 1, 8]) // the room behind the camera
  add([0.25, 0.45, 0.15], 0.5, 8, 8, [0, 0, -5]) // the tree behind the ball
  const pmrem = new THREE.PMREMGenerator(gl)
  const tex = pmrem.fromScene(scene, 0.03).texture
  pmrem.dispose()
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose() })
  return tex
}

let glintTexture = null
function getGlintTexture() {
  if (glintTexture) return glintTexture
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.18, 'rgba(255,255,255,0.85)')
  gr.addColorStop(0.45, 'rgba(255,255,255,0.22)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, size, size)
  glintTexture = new THREE.CanvasTexture(c)
  glintTexture.colorSpace = THREE.SRGBColorSpace
  return glintTexture
}

const ornamentSystems = new WeakMap()

// Window light is reflected at about 0.77 of the radius towards the left.
// The two soft arcs curve with the glass. Leave the elephant and paint in
// the middle untouched. All three glints share one small, static texture.
const reflections = new Map([
  ['Elephant_05_Ornament', .52], ['Tree_Ball23', .48], ['Tree_Ball26', .64],
])
function windowReflection() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const data = ctx.createImageData(96, 96)
  const bell = x => Math.exp(-x * x)
  for (let j = 0; j < 96; j++) {
    const y = (j - 47.5) / 48
    for (let i = 0; i < 48; i++) {
      const x = (47.5 - i) / 48
      const r = Math.hypot(x, y)
      const a = Math.atan2(y, x)
      const edge = .78 + .036 * Math.sin(9 * a)
      const g = bell((r - edge) / .084) * bell((a + .31) / .56)
      const v = bell((r - edge + .136) / .106) * bell((a + .04) / .48)
      const glow = bell((r - .7) / .24) * bell((a + .2) / .58)
      const k = (j * 96 + i) * 4
      data.data[k] = 66 * g + 170 * v
      data.data[k + 1] = 244 * g + 72 * v + 75 * glow
      data.data[k + 2] = 174 * g + 242 * v + 92 * glow
      data.data[k + 3] = 255 * Math.max(0, Math.min(1, (.96 - r) / .1))
    }
  }
  ctx.putImageData(data, 0, 0)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

export function setupOrnaments(scene, gl, camera) {
  if (ornamentSystems.has(scene)) return ornamentSystems.get(scene)
  const items = []
  let env = null
  scene.updateMatrixWorld(true)
  if (!camera) return { items, update() {} }
  const paintingCamera = camera.clone(false)
  paintingCamera.matrixWorld.copy(camera.matrixWorld)
  paintingCamera.matrixWorldInverse.copy(camera.matrixWorld).invert()
  applyBlenderCamera(paintingCamera, 1917, 1080)
  scene.traverse((root) => {
    const d = root.userData
    const glass = d.glass_ornament
    const paintedBall = root.isMesh && (/^Tree_Ball\d*$/.test(root.name) || root.name === 'Tree_WebTech')
    if (!glass && !paintedBall) return
    if (glass) {
      env ??= roomEnvironment(gl)
      root.traverse((o) => {
        if (!o.isMesh) return
        o.material = o.material.clone()
        o.material.envMap = env
        if (/Glass/.test(o.material.name)) {
          o.material.envMapIntensity = 0.7 // more than this washes out the elephant mirrored in the ball
          // a glass ball is never black: it glows a little with its own colour (and with the elephant in it)
          o.material.emissiveMap = o.material.map
          o.material.emissive = new THREE.Color(1, 1, 1)
          o.material.emissiveIntensity = 0.5
        } else o.material.envMapIntensity = 1.2
        o.castShadow = false
      })
    }
    const local = new THREE.Vector3()
    let radius
    if (glass) {
      const [x, y, z] = d.ball_center
      local.set(x, z, -y)
      radius = d.ball_radius
    } else {
      root.geometry.computeBoundingBox()
      const box = root.geometry.boundingBox
      radius = (box.max.x - box.min.x) / 2
      box.getCenter(local)
      local.y = box.min.y + radius // exclude the cap and hanging loop
    }
    const centre = root.localToWorld(local.clone())
    const R = radius * root.getWorldScale(new THREE.Vector3()).x
    const roughness = glass ? 0 : root.material.roughness
    const strength = glass ? 0.8 : root.name === 'Tree_WebTech' ? 0.22 : 0.65 * (1 - roughness)
    const view = new THREE.Vector3()
    camera.getWorldPosition(view)
    view.sub(centre).normalize()
    // the bulbs closest to the ball in the painting
    const projected = centre.clone().project(paintingCamera)
    const cx = (projected.x + 1) * 1917 / 2
    const cy = (1 - projected.y) * 1080 / 2
    const near = BULBS.map((b, i) => ({ i, dx: b[0] - cx, dy: b[1] - cy }))
      .map((b) => ({ ...b, dist: Math.hypot(b.dx, b.dy) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, glass ? N_GLINTS : 4)
    const dMin = near[0].dist
    const glints = near.map((b) => {
      // mirror ball: a light in direction L shows where the normal is halfway between L and the view direction.
      // The bulbs hang on the tree around the ball and a little behind it.
      const L = new THREE.Vector3(b.dx, -b.dy, -0.35 * b.dist).normalize()
      const n = L.add(view).normalize()
      const mat = new THREE.SpriteMaterial({
        map: getGlintTexture(), color: new THREE.Color(...PALETTE[b.i % PALETTE.length].map((v) => v / 255)),
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false,
      })
      const sp = new THREE.Sprite(mat)
      sp.name = `${root.name}_Glint_${b.i}`
      sp.raycast = () => {} // never blocks clicks
      sp.renderOrder = 12
      sp.position.copy(centre).addScaledVector(n, R * 1.01) // re-placed every frame in update(): the ball may swing
      scene.add(sp)
      // nearer bulbs: bigger and brighter reflections
      const k = THREE.MathUtils.clamp(dMin / Math.max(0.001, b.dist), 0.35, 1)
      return { sp, i: b.i, k, n, color: mat.color.clone(), warm: 0, size: R * (0.34 + 0.3 * k + roughness * 0.45) }
    })
    items.push({ root, glints, R, local, strength, reflection: reflections.get(root.name) })
  })

  const c = new THREE.Vector3()
  let skyMap
  const gold = new THREE.Color(1, .65, .14)
  const update = (links, aurora, echo) => {
    const reflected = echo?.active ? echo.reflections : null
    const t = performance.now() / 1000 // the garland canvas runs on the same clock (requestAnimationFrame time)
    for (const it of items) {
      c.copy(it.local)
      it.root.localToWorld(c) // follows a swinging ball (the glints stay on the camera side, they do not spin with it)
      if (it.reflection && aurora?.level) {
        if (!it.sky) {
          // Reuse the garland's compiled sprite program, with no change to the ball material.
          const mat = it.glints[0].sp.material.clone()
          skyMap ??= windowReflection()
          mat.map = skyMap
          mat.color.set(0xffffff)
          it.sky = new THREE.Sprite(mat)
          it.sky.raycast = () => {}
          it.sky.name = it.root.name + '_Aurora'
          it.sky.renderOrder = 11
          it.sky.scale.setScalar(2 * it.R)
          scene.add(it.sky)
        }
        it.sky.visible = true
        it.sky.position.copy(c)
        it.sky.material.rotation = .14 * Math.sin(.94 * aurora.time)
        it.sky.material.opacity = it.reflection * aurora.level * (.84 + .16 * Math.cos(1.26 * aurora.time))
      } else if (it.sky?.visible) it.sky.visible = false
      for (const g of it.glints) {
        const I = reflected ? reflected.levels[g.i] : bulbLevel(g.i, t, links)
        const warm = reflected ? reflected.warmth[g.i] : 0
        if (g.warm !== warm) {
          g.sp.material.color.copy(g.color).lerp(gold, warm)
          g.warm = warm
        }
        g.sp.position.copy(c).addScaledVector(g.n, it.R * 1.01)
        g.sp.material.opacity = Math.min(1, (0.1 + 0.9 * I) * (0.45 + 0.55 * g.k) * it.strength)
        g.sp.scale.setScalar(g.size * (0.75 + 0.35 * Math.min(I, 1.4)))
      }
    }
  }
  update()
  const system = { items, update }
  ornamentSystems.set(scene, system)
  return system
}
