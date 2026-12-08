import { MathUtils, TextureLoader } from 'three'
import lettersUrl from './webTechLetters.png'

const effects = new WeakMap()

// The two-channel mask follows the lettering on the front of the sphere:
// red is the painted strokes, green is the soft light they cast on the lacquer.
export function setupWebTechGlow(scene) {
  const mesh = scene.getObjectByName('Tree_WebTech')
  if (!mesh) return null
  if (effects.has(mesh)) return effects.get(mesh)
  const { material, geometry } = mesh
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const uniforms = {
    wtHeight: { value: max.y - min.y },
    wtBottom: { value: min.y },
    wtLight: { value: 0 },
    wtTime: { value: 0 },
    wtMotion: { value: 1 },
    wtLetters: { value: new TextureLoader().load(lettersUrl) },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wtPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwtPosition = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 wtPosition;
        uniform float wtHeight, wtBottom, wtLight, wtTime, wtMotion;
        uniform sampler2D wtLetters;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (wtLight > 0.0) {
          float height = (wtPosition.y - wtBottom) / wtHeight;
          float longitude = atan(wtPosition.x, wtPosition.z);
          vec2 uv = vec2((longitude + 0.64) / 1.28, (height - 0.22) / 0.36);
          vec2 lettering = texture2D(wtLetters, uv).rg;

          // Each row has its own width; the light reaches the last stroke of Web
          // just as it picks up the first stroke of Tech below.
          float topRow = step(0.408, height);
          float along = (longitude + mix(0.516, 0.416, topRow)) / mix(1.040, 0.844, topRow);
          float front = (wtTime - mix(0.72, 0.0, topRow)) / 0.72 - along;
          float lit = mix(1.0, smoothstep(-0.09, 0.09, front), wtMotion);
          float highlight = wtMotion * (1.0 - smoothstep(0.02, 0.17, abs(front)));
          float resolved = mix(1.0, smoothstep(1.36, 1.75, wtTime), wtMotion);
          vec3 gold = mix(vec3(4.8, 2.45, 0.48), vec3(6.6, 4.4, 1.8), resolved);
          vec3 ivory = vec3(6.6, 5.4, 3.2);
          vec3 letters = lettering.r * (gold * lit + ivory * highlight);
          letters += lettering.g * vec3(0.76, 0.25, 0.035) * lit;

          // A single short glint at the pen end of the h.
          vec2 d = abs(vec2((longitude - 0.514) / 0.17, (height - 0.291) / 0.065));
          float rays = exp(-3.0 * d.x - 19.0 * d.y) + exp(-19.0 * d.x - 3.0 * d.y);
          float wink = smoothstep(1.36, 1.53, wtTime) * (1.0 - smoothstep(1.53, 1.89, wtTime));
          letters += ivory * rays * wink * wtMotion;

          // The stars twinkle more quietly at the sides of the inscription.
          float band = smoothstep(0.23, 0.25, height) * (1.0 - smoothstep(0.54, 0.56, height));
          float ink = band * smoothstep(0.025, 0.55, diffuseColor.g);
          float sides = smoothstep(0.55, 0.61, abs(longitude));
          // Deepen the lacquer under the words so the counters of e and b stay readable at game scale.
          float lacquer = wtLight * band * (1.0 - smoothstep(0.47, 0.67, abs(longitude))) * (1.0 - lettering.r);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.63, 0.46, 0.48), lacquer);
          float twinkle = pow(0.5 + 0.5 * cos(4.0 * longitude + 11.0 * height - wtTime * 3.4 * wtMotion), 4.0);
          vec3 stars = vec3(1.0, 0.67, 0.28) * ink * sides * (0.12 + 0.83 * twinkle);
          totalEmissiveRadiance += wtLight * (letters + stars);
        }`)
  }
  material.customProgramCacheKey = () => 'webTechGlow'
  material.needsUpdate = true

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let elapsed = null
  const effect = {
    pulse(chime) {
      if (elapsed !== null) return false
      elapsed = 0
      if (chime) {
        chime.currentTime = 0
        chime.play().catch(error => console.warn('Web Tech chime:', error))
      }
      return !motion.matches
    },
    update(dt) {
      if (elapsed === null) return
      elapsed += dt
      uniforms.wtTime.value = elapsed
      uniforms.wtMotion.value = motion.matches ? 0 : 1
      uniforms.wtLight.value = MathUtils.smoothstep(elapsed, 0, motion.matches ? 0.4 : 0.12) *
        (1 - MathUtils.smoothstep(elapsed, 2.95, 4.2))
      if (elapsed >= 4.2) elapsed = null
    },
  }
  effects.set(mesh, effect)
  return effect
}
