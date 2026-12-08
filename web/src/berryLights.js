import * as THREE from 'three'
import { PALETTE } from './treeLights.jsx'
import patternUrl from './hollyPattern.png'

// The mask wraps around the body in its own coordinates. Its three channels
// follow the original painted greenery, berries and gilding respectively.
const colours = PALETTE.map(([r, g, b]) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace))
const END = 3.8

export function setupBerryLights(scene) {
  const items = new Map()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  scene.traverse((root) => {
    if (!root.userData?.berry_lights) return
    if (root.userData.__berryItem) {
      items.set(root, root.userData.__berryItem)
      return
    }
    const pattern = new THREE.TextureLoader().load(patternUrl)
    pattern.wrapS = THREE.RepeatWrapping
    const uniforms = {
      uPattern: { value: pattern }, uCenter: { value: new THREE.Vector3() },
      uPal: { value: colours }, uLevel: { value: 0 }, uTime: { value: 0 }, uMotion: { value: 1 },
    }
    root.traverse((o) => {
      if (!o.isMesh || !o.material?.emissiveMap) return
      const [x, y, z] = o.userData.berry_center ?? root.userData.berry_center ?? [0, 0, 0]
      uniforms.uCenter.value.set(x, z, -y)
      const mat = o.material.clone()
      mat.emissive.set(0)
      mat.emissiveMap = null
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 hollyPosition;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nhollyPosition = position;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec3 hollyPosition;
            uniform sampler2D uPattern;
            uniform vec3 uCenter, uPal[${colours.length}];
            uniform float uLevel, uTime, uMotion;`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            if (uLevel > 0.0) {
              vec3 q = hollyPosition - uCenter;
              float angle = atan(q.x, q.z);
              vec2 uv = vec2(angle / (2.0 * PI) + 0.5, (q.y + 0.05) / 0.10);
              vec3 paint = texture2D(uPattern, uv).rgb;
              vec3 spill = texture2D(uPattern, uv, 1.5).rgb;

              // From the front sprig the light travels both ways along the belt.
              // Once it has reached a stroke, that stroke stays lit until the fade.
              float travel = abs(angle) / PI + 0.17 * abs(q.y / 0.05);
              float front = uTime - travel;
              float leaves = mix(1.0, smoothstep(0.10, 0.49, front), uMotion);
              float gold = mix(1.0, smoothstep(0.40, 0.93, front), uMotion);
              float berries = mix(1.0, smoothstep(-0.15, 0.18, front), uMotion);
              float glint = uMotion * exp(-12.0 * abs(front - 0.73));

              // Keep the little garland colours on the berries. Its highlights
              // roll over the surface while the leaves and trim remain readable.
              int sector = int(floor(fract(uv.x + 1.0 / 24.0) * 12.0));
              vec3 tint = uPal[sector % ${colours.length}];
              float twinkle = mix(0.5, 0.5 + 0.5 * cos(2.0 * angle - 5.0 * uTime), uMotion);
              vec3 leafLight = vec3(0.45, 3.8, 1.12) * leaves;
              vec3 berryLight = (vec3(0.58, 0.23, 0.08) + 4.7 * tint) * berries * (0.78 + 0.4 * twinkle);
              vec3 goldLight = (vec3(5.1, 2.45, 0.43) + vec3(2.5, 2.0, 1.1) * glint) * gold;
              vec3 ink = paint + 0.14 * spill;
              totalEmissiveRadiance += uLevel * (ink.r * leafLight + ink.g * berryLight + ink.b * goldLight);
            }`)
      }
      mat.customProgramCacheKey = () => 'hollyPatternLights'
      o.material = mat
    })
    const item = { uniforms, t: -1 }
    Object.defineProperty(root.userData, '__berryItem', { value: item, enumerable: false })
    items.set(root, item)
  })

  const pulse = (toy) => {
    const item = items.get(toy)
    if (!item) return true
    item.t = 0
    return !motion.matches
  }
  const update = (dt) => {
    for (const item of items.values()) {
      if (item.t < 0) continue
      item.t += dt
      const { t, uniforms } = item
      uniforms.uTime.value = t
      uniforms.uMotion.value = motion.matches ? 0 : 1
      uniforms.uLevel.value = THREE.MathUtils.smoothstep(t, 0, motion.matches ? 0.45 : 0.18) *
        (1 - THREE.MathUtils.smoothstep(t, 2.65, END))
      if (t >= END) item.t = -1
    }
  }
  scene.userData.__berries = items
  return { pulse, update }
}
