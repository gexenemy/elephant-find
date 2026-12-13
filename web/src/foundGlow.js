import * as THREE from 'three'

/**
 * Found elephant: a light golden outline along the elephant's own contour (author 25.11: softer than the old
 * golden flare of the whole elephant). Screen space, so it follows the elephant while it moves (rises from the
 * box, rides the train...):
 *   1. every frame while an effect runs, its part of the scene is drawn into a half-size mask: the found elephant's
 *      meshes white, every other opaque mesh black (so walls of the box, branches, painted-furniture proxies hide
 *      it exactly as on screen), glass / glows / particles left out;
 *   2. a quad over each active region (added on top of the scene, additive) turns the mask edge into a thin soft golden line,
 *      with a faint twinkle and one gentle golden sweep crossing the elephant.
 * Envelope: fades in over 0.45 s, stays soft, fades out; lasts the elephant's own show + ~1.3 s (2.6–4.5 s).
 * Knobs below. Debug: window.__foundGlow.
 */
const PEAK = 0.5 // brightness of the outline at its strongest
const SWEEP = 1.5 // s: the golden sweep crosses the elephant once
const COLOR = new THREE.Color(1.0, 0.84, 0.46) // warm gold (linear values, written as-is)
const R1 = 1.1 // mask texels (half resolution): inner and outer sampling ring -> width of the line
const R2 = 2.4
const PAD = Math.ceil(R2 + 0.5) // furthest mask tap, including linear filtering, in mask texels
const SKIP = /glass|glow|flame|halo|aura|shadow|thread|spark|snow|flake|rays/i

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
  gl_Position = instanceMatrix * vec4(position.xy, 0.0, 1.0);
  vUv = gl_Position.xy * 0.5 + 0.5;
}`
const frag = /* glsl */ `
uniform sampler2D uMask;
uniform vec2 uTexel;
uniform float uTime;
uniform float uSweep;
uniform vec4 uBox;
uniform vec3 uColor;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 c = texture2D(uMask, vUv);
  float b = c.r * 0.25;
  float g = c.g;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a)) * uTexel;
    vec4 s1 = texture2D(uMask, vUv + d * ${R1.toFixed(2)});
    vec4 s2 = texture2D(uMask, vUv + d * ${R2.toFixed(2)});
    b += (s1.r * 0.55 + s2.r * 0.45) * 0.75 / 12.0;
    g = max(g, max(s1.g, s2.g));
  }
  float edge = clamp(4.0 * b * (1.0 - b), 0.0, 1.0);
  edge = edge * edge * (3.0 - 2.0 * edge);
  edge *= 1.0 - 0.55 * c.r; // mostly outside the contour: the elephant itself is hardly tinted
  // one soft diagonal band of brighter gold, from the upper left to the lower right of the elephant
  vec2 q = (vUv - uBox.xy) / max(uBox.zw - uBox.xy, vec2(1e-4));
  float ph = q.x * 0.55 + (1.0 - q.y) * 0.45;
  float band = exp(-pow((ph - (uSweep * 1.5 - 0.25)) / 0.13, 2.0));
  float tw = 0.78 + 0.22 * sin(uTime * 5.0 + hash(floor(gl_FragCoord.xy / 3.0)) * 6.2832);
  float a = edge * g * (0.75 * tw + 0.55 * band);
  gl_FragColor = vec4(uColor * a, a);
}`

export function setupFoundGlow(scene, camera, gl) {
  // StrictMode runs the setup twice: one quad per scene
  if (scene.userData.__foundGlowItem) return scene.userData.__foundGlowItem
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true })
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter
  rt.texture.generateMipmaps = false
  rt.scissorTest = true
  const mats = {} // black blockers per side
  const black = (side) => (mats[side] ??= new THREE.MeshBasicMaterial({ color: 0x000000, side, toneMapped: false }))
  const quad = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, transparent: true, premultipliedAlpha: true,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      uMask: { value: rt.texture }, uTexel: { value: new THREE.Vector2() }, uTime: { value: 0 },
      uSweep: { value: 0 }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uColor: { value: COLOR },
    },
  }), scene.userData.__prepared.targets.length)
  quad.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  quad.count = 0
  quad.name = 'FoundGlow_Quad'
  quad.frustumCulled = false
  quad.renderOrder = 10000
  quad.visible = false
  quad.raycast = () => {}
  scene.add(quad)

  // The scene warm-up uses the original materials. The mask needs separate programs for
  // the linear render target, including the train's morphs and the teddy's moving cloak.
  const compileMask = async () => {
    const probes = new THREE.Group()
    const rigid = new Set()
    scene.traverse((o) => {
      if (!o.isMesh || o === quad) return
      const m = Array.isArray(o.material) ? o.material[0] : o.material
      const mask = black(m?.side ?? THREE.FrontSide)
      if (!o.isSkinnedMesh && !o.morphTargetInfluences) {
        if (rigid.has(mask)) return
        rigid.add(mask)
      }
      const Mesh = o.isSkinnedMesh ? THREE.SkinnedMesh : THREE.Mesh
      probes.add(new Mesh(o.geometry, mask))
    })
    const target = gl.getRenderTarget()
    const shadows = gl.shadowMap.enabled
    try {
      gl.shadowMap.enabled = false
      gl.setRenderTarget(rt)
      // Three queues the programs synchronously. Restore the renderer before waiting for the GPU.
      return gl.compileAsync(probes, camera, scene)
    } finally {
      gl.setRenderTarget(target)
      gl.shadowMap.enabled = shadows
    }
  }

  const effects = []
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  const size = new THREE.Vector2()
  const clear = new THREE.Color()
  const regions = []
  const matrix = new THREE.Matrix4()
  const skinMatrix = new THREE.Matrix4()
  const frustum = new THREE.Frustum()
  const tmpBounds = new THREE.Box3()
  const poseBoxes = new WeakMap()
  let time = 0

  // the elephant itself: meshes named *_Body*; otherwise every mesh of the target except glass, glow, flame, thread
  const elephantMeshes = (target) => {
    const all = []
    target.traverse((o) => { if (o.isMesh) all.push(o) })
    const body = all.filter((o) => /_Body/.test(o.name))
    return body.length ? body : all.filter((o) => !SKIP.test(`${o.name} ${o.material?.name ?? ''}`) && !o.userData.glow)
  }

  // bounding box in the mesh's own space; a skinned mesh (nutcracker) needs its posed box - recomputed on demand
  const meshBox = (m, refresh) => {
    if (m.isSkinnedMesh) { if (refresh || !m.boundingBox) m.computeBoundingBox(); return m.boundingBox }
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    return m.geometry.boundingBox
  }

  const start = (target, life = 3) => {
    const meshes = elephantMeshes(target)
    if (!meshes.length) return
    for (const m of meshes) meshBox(m, true)
    const white = new THREE.MeshBasicMaterial({ toneMapped: false })
    effects.push({ target, meshes: new Set(meshes), white, whites: {}, region: new THREE.Box2(), t: 0, life: Math.min(4.5, Math.max(2.6, life)) })
  }

  const whiteFor = (e, side) => {
    if (!e.whites[side]) { e.whites[side] = e.white.clone(); e.whites[side].side = side }
    return e.whites[side]
  }

  const projectCorners = (bounds, world, out) => {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world)
    for (let k = 0; k < 8; k++) {
      v.set(k & 1 ? bounds.max.x : bounds.min.x, k & 2 ? bounds.max.y : bounds.min.y, k & 4 ? bounds.max.z : bounds.min.z)
      out.expandByPoint(v.applyMatrix4(matrix))
    }
  }

  // Each skinned vertex is a weighted average of points inside the transformed boxes.
  // Targets need projected corners, blockers need a world box shared by all regions this frame.
  const expandSkinBounds = (mesh, out, project) => {
    const { geometry, skeleton } = mesh
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    skeleton.bones.forEach((bone, i) => {
      skinMatrix.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse).multiply(bone.matrixWorld)
        .multiply(skeleton.boneInverses[i]).multiply(mesh.bindMatrix)
      if (project) projectCorners(geometry.boundingBox, skinMatrix, out)
      else out.union(tmpBounds.copy(geometry.boundingBox).applyMatrix4(skinMatrix))
    })
  }

  const poseBounds = (mesh) => {
    if (!poseBoxes.has(mesh)) poseBoxes.set(mesh, new THREE.Box3())
    const bounds = poseBoxes.get(mesh).makeEmpty()
    expandSkinBounds(mesh, bounds, false)
    return bounds.expandByScalar(1e-4)
  }

  const prepareRegions = (w, h, latest) => {
    regions.length = 0
    for (const e of effects) {
      box.makeEmpty()
      for (const m of e.meshes) projectCorners(meshBox(m, false), m.matrixWorld, box)
      if (e === latest) {
        quad.material.uniforms.uBox.value.set(box.min.x * 0.5 + 0.5, box.min.y * 0.5 + 0.5, box.max.x * 0.5 + 0.5, box.max.y * 0.5 + 0.5)
      }
      // Keep the original sweep position. For cropping, also enclose every current bone pose.
      for (const m of e.meshes) {
        if (m.isSkinnedMesh) expandSkinBounds(m, box, true)
      }
      const r = e.region
      r.min.set(Math.max(0, Math.floor((box.min.x + 1) * w / 2) - PAD), Math.max(0, Math.floor((box.min.y + 1) * h / 2) - PAD))
      r.max.set(Math.min(w, Math.ceil((box.max.x + 1) * w / 2) + PAD), Math.min(h, Math.ceil((box.max.y + 1) * h / 2) + PAD))
      // Geometry behind the furthest point of the elephant cannot hide its silhouette.
      r.farZ = Math.min(1, box.max.z + 1e-4)
      if (box.min.z < -1 || box.max.z > 1) {
        r.farZ = 1
        r.min.set(0, 0)
        r.max.set(w, h)
      }
      if (r.min.x >= r.max.x || r.min.y >= r.max.y) continue
      // Overlaps must be composited only once. A union can now meet a third region.
      for (let i = 0; i < regions.length;) {
        if (r.intersectsBox(regions[i])) {
          r.union(regions[i])
          r.farZ = Math.max(r.farZ, regions[i].farZ)
          regions.splice(i, 1)
          i = 0
        } else i++
      }
      regions.push(r)
    }
    quad.count = regions.length
    quad.visible = quad.count > 0
    for (const [i, r] of regions.entries()) {
      matrix.makeScale((r.max.x - r.min.x) / w, (r.max.y - r.min.y) / h, 1)
        .setPosition((r.min.x + r.max.x) / w - 1, (r.min.y + r.max.y) / h - 1, 0)
      quad.setMatrixAt(i, matrix)
    }
    quad.instanceMatrix.needsUpdate = true
  }

  let primeOutline = true
  const update = (dt) => {
    time += dt
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i]
      e.t += dt
      if (e.t >= e.life) {
        e.white.dispose()
        for (const m of Object.values(e.whites)) m.dispose()
        effects.splice(i, 1)
      }
    }
    // Let Three initialise the outline program's uniforms on the first scene render.
    // The initial instance count is zero, so this draws no pixels and starts no effect.
    quad.visible = primeOutline || effects.length > 0
    primeOutline = false
    if (!effects.length) return
    let root = scene
    while (root.parent) root = root.parent

    gl.getDrawingBufferSize(size)
    const w = Math.max(4, Math.round(size.x / 2)), h = Math.max(4, Math.round(size.y / 2))
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    // Keep the sampling rings the same width on screen when the WebGL buffer is capped.
    const nativeDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    const radiusScale = Math.min(1, gl.getPixelRatio() / nativeDpr)
    quad.material.uniforms.uTexel.value.set(radiusScale / w, radiusScale / h)
    quad.material.uniforms.uTime.value = time

    // envelope of each effect -> green channel of its white material (red = mask)
    const owner = new Map()
    const latest = effects[effects.length - 1]
    for (const e of effects) {
      const fin = Math.min(1, e.t / 0.45)
      const fout = 1 - Math.max(0, (e.t - (e.life - 1.3)) / 1.3)
      const env = PEAK * (fin * fin * (3 - 2 * fin)) * Math.max(0, fout) ** 1.5
      for (const side of Object.keys(e.whites)) e.whites[side].color.setRGB(1, env, 0, THREE.LinearSRGBColorSpace)
      e.white.color.setRGB(1, env, 0, THREE.LinearSRGBColorSpace)
      for (const m of e.meshes) owner.set(m, e)
    }
    // the sweep and its box follow the latest find
    quad.material.uniforms.uSweep.value = Math.min(1.2, latest.t / SWEEP)
    root.updateMatrixWorld()
    camera.updateWorldMatrix(true, false)
    prepareRegions(w, h, latest)
    if (!quad.visible) return
    drawMask(root, owner, w, h)
  }

  const rigidIntersects = (o) => {
    if (!frustum.intersectsObject(o)) return false
    if (o.morphTargetInfluences || !o.geometry.boundingBox) return true
    tmpBounds.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
    return frustum.intersectsBox(tmpBounds)
  }

  const drawMask = (root, owner, w, h) => {
    // mask pass: swap materials, hide what must not block, draw, put everything back
    const saved = []
    const maskMeshes = []
    root.traverseVisible((o) => {
      if (o === quad) { saved.push([o, 'visible', true]); return }
      if (o.isPoints || o.isSprite || o.isLine) { saved.push([o, 'visible', true]); return }
      if (!o.isMesh) return
      const e = owner?.get(o)
      const mat = o.material
      const m0 = Array.isArray(mat) ? mat[0] : mat
      if (e) {
        saved.push([o, 'material', mat])
        o.material = whiteFor(e, m0?.side ?? THREE.FrontSide)
        maskMeshes.push([o, o.layers.mask, e.region, null])
        return
      }
      // invisible proxies of the painted furniture (occluder, shadow_catcher) always hide what is behind them
      const blocks = o.userData.hybrid_role ? !o.userData.hit_proxy : m0 && m0.visible !== false && m0.blending === THREE.NormalBlending && m0.opacity > 0.9 &&
        !(m0.alphaTest > 0) && !SKIP.test(`${o.name} ${m0.name}`) && !o.userData.glow && !o.userData.glass &&
        !o.userData.globe_glass && !o.userData.hit_proxy
      if (!blocks) { saved.push([o, 'visible', true]); return }
      saved.push([o, 'material', mat])
      o.material = black(m0.side ?? THREE.FrontSide)
      // Setting layers on an off-region mesh keeps its children eligible. Posed skins can outgrow their rest sphere.
      if (owner && o.frustumCulled && !o.isInstancedMesh) {
        const pose = o.isSkinnedMesh ? poseBounds(o) : null
        maskMeshes.push([o, o.layers.mask, null, pose])
      }
    })
    for (const [o, k] of saved) if (k === 'visible') o.visible = false
    const prevTarget = gl.getRenderTarget()
    gl.getClearColor(clear)
    const prevAlpha = gl.getClearAlpha()
    const prevShadows = gl.shadowMap.enabled
    const prevBg = root.background
    const autoScene = root.matrixWorldAutoUpdate
    const autoCamera = camera.matrixWorldAutoUpdate
    try {
      root.background = null
      gl.shadowMap.enabled = false
      gl.setClearColor(0x000000, 0)
      // Even compiled programs query attributes and uniforms on their first draw.
      // Initialise them once in the 4x4 target before the first find, without starting an effect.
      if (!owner) {
        gl.setRenderTarget(rt)
        gl.render(root, camera)
        return
      }
      // update() already refreshed the scene and camera for this pose. Reuse them for every mask pass.
      root.matrixWorldAutoUpdate = camera.matrixWorldAutoUpdate = false
      for (const r of regions) {
        // Clear a second border: the outermost composite pixels can sample past the current quad into last frame's mask.
        const x = Math.max(0, r.min.x - PAD), y = Math.max(0, r.min.y - PAD)
        const rw = Math.min(w, r.max.x + PAD) - x, rh = Math.min(h, r.max.y + PAD) - y
        rt.scissor.set(x, y, rw, rh)
        gl.setRenderTarget(rt)
        // Use the narrow frustum just for culling. The original projection keeps mask samples on the same pixel grid.
        // Remap the clip depth interval [-1, farZ] to [-1, 1] for the WebGL frustum test.
        matrix.set(
          w / rw, 0, 0, (w - 2 * x - rw) / rw,
          0, h / rh, 0, (h - 2 * y - rh) / rh,
          0, 0, 2 / (1 + r.farZ), (1 - r.farZ) / (1 + r.farZ),
          0, 0, 0, 1,
        ).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem)
        for (const [o, layers, region, pose] of maskMeshes) {
          const draws = region ? r.intersectsBox(region) : pose ? frustum.intersectsBox(pose) : rigidIntersects(o)
          o.layers.mask = draws ? layers : 0
        }
        gl.clear(true, true, false)
        gl.render(root, camera)
      }
    } finally {
      root.matrixWorldAutoUpdate = autoScene
      camera.matrixWorldAutoUpdate = autoCamera
      for (const [o, layers] of maskMeshes) o.layers.mask = layers
      gl.setRenderTarget(prevTarget)
      gl.setClearColor(clear, prevAlpha)
      gl.shadowMap.enabled = prevShadows
      root.background = prevBg
      for (const [o, k, val] of saved) o[k] = val
    }
  }

  // the elephant's box on screen in client (CSS) pixels - the pollen of foundFx.jsx is born around it
  const screenBox = (target) => {
    const r = gl.domElement.getBoundingClientRect()
    const bb3 = new THREE.Box3()
    camera.updateWorldMatrix(true, false)
    for (const m of elephantMeshes(target)) {
      m.updateWorldMatrix(true, false)
      projectCorners(meshBox(m, true), m.matrixWorld, bb3)
    }
    if (bb3.isEmpty()) return null
    return {
      x0: r.left + (bb3.min.x * 0.5 + 0.5) * r.width, x1: r.left + (bb3.max.x * 0.5 + 0.5) * r.width,
      y0: r.top + (0.5 - bb3.max.y * 0.5) * r.height, y1: r.top + (0.5 - bb3.min.y * 0.5) * r.height,
    }
  }

  const item = { start, update, screenBox, compileMask, warmMask: () => drawMask(scene), effects, quad, rt }
  Object.defineProperty(scene.userData, '__foundGlowItem', { value: item, enumerable: false, configurable: true })
  window.__foundGlow = item
  return item
}
