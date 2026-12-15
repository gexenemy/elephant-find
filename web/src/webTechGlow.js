import { MathUtils, TextureLoader } from 'three'
import lettersUrl from './webTechLetters.png'

const effects = new WeakMap()

// Both endings stay on the painted surface, in the same pass as the letters.
const finales = /* glsl */ `
  const vec3 wtAmber = vec3(1.0, 0.47, 0.05);

  vec3 wtSpark(vec2 offset, float radius) {
    vec2 p = abs(offset) / radius;
    float r2 = dot(p, p);
    float rays = exp(-0.42 * p.x - 4.0 * p.y) + exp(-4.0 * p.x - 0.42 * p.y);
    return vec3(3.7, 2.1, 0.44) * exp(-r2)
      + vec3(0.60, 0.20, 0.024) * exp(-r2 / 8.12)
      + vec3(3.0, 2.1, 1.0) * rays;
  }

  vec3 wtFlourish(float lon, float h, float paint, float ink, float pixel) {
    if (h > 0.57 || abs(lon) > 1.55 || wtTime >= 3.56) return vec3(0.0);
    // Continue the glint on h, sweep back along the dotted trim and rise to the left flower.
    float turn = smoothstep(1.48, 1.94, wtTime);
    float sweep = smoothstep(1.76, 2.63, wtTime);
    float tip = 0.514 + 0.28 * sin(turn * 2.35) - 1.63 * sweep;
    float y = mix(0.291, 0.171, turn) + 0.242 * smoothstep(2.42, 2.91, wtTime);
    float shine = smoothstep(1.41, 1.62, wtTime) * (1.0 - smoothstep(2.85, 3.38, wtTime));
    float behind = lon - tip;
    vec3 glow = wtSpark(vec2(0.305 * behind, h - y), 0.016) * shine;

    float band = h - (0.167 + 0.015 * lon * lon - 0.006 * lon);
    float width = max(0.0053, 0.45 * pixel);
    float dots = exp(-band * band / 0.0011) * smoothstep(0.05, 0.4, paint);
    float trail = smoothstep(-0.06, 0.02, behind) * (1.0 - smoothstep(0.06, 1.54, behind))
      * smoothstep(1.70, 2.09, wtTime) * (1.0 - smoothstep(2.49, 2.92, wtTime))
      * (1.0 - smoothstep(0.58, 0.80, lon));
    glow += trail * (vec3(6.0, 3.8, 1.6) * dots + wtAmber *
      (1.15 * exp(-band * band / (width * width)) + 0.53 * exp(-band * band / 0.0012)));

    vec2 flower = vec2(0.305 * lon + 0.274, h - 0.413);
    float r2 = dot(flower, flower);
    float bloom = smoothstep(2.58, 2.93, wtTime) * (1.0 - smoothstep(2.99, 3.56, wtTime));
    return glow + bloom * (vec3(6.0, 3.4, 0.74) * ink * exp(-r2 / 0.007225)
      + 0.55 * wtAmber * exp(-r2 / 0.0036));
  }

  // Seven points above the upper trim. Link the handle first, then close the bowl.
  const vec2 wtPoints[7] = vec2[7](
    vec2(0.191, 0.700), vec2(0.140, 0.734), vec2(0.067, 0.732), vec2(0.003, 0.702),
    vec2(-0.039, 0.669), vec2(-0.145, 0.676), vec2(-0.180, 0.715)
  );
  vec3 wtDipper(float lon, float h, float pixel) {
    if (h <= 0.633 || h >= 0.802 || abs(lon) > 1.57 || wtTime >= 3.79) return vec3(0.0);
    vec2 p = vec2(wtPosition.x / wtHeight, h);
    // Keep fine lines continuous when the whole bauble is only 40–60 pixels wide.
    float width = max(0.003, 0.45 * pixel);
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      vec2 b = wtPoints[i];
      float age = wtTime - 1.48 - float(i) * 0.146;
      float lit = smoothstep(0.0, 0.13, age);
      float pulse = lit * (1.0 - smoothstep(0.13, 0.40, age));
      float radius = (i == 0 || i == 6) ? 0.012 : 0.0085;
      glow += wtSpark(p - b, radius * (1.0 + 0.38 * pulse)) * (0.68 * lit + 0.94 * pulse);

      float drawn = smoothstep(0.0, 0.162, i == 0 ? wtTime - 2.455 : age + 0.03);
      vec2 a = wtPoints[i == 0 ? 3 : i - 1];
      vec2 v = b - a;
      vec2 d = p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, drawn);
      float r2 = dot(d, d);
      glow += drawn * wtAmber * (0.92 * exp(-r2 / (width * width)) + 0.20 * exp(-r2 / 0.000144));
    }
    return glow * smoothstep(0.633, 0.66, h) * (1.0 - smoothstep(0.775, 0.802, h))
      * (1.0 - smoothstep(2.94, 3.79, wtTime));
  }
`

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
    wtConstellation: { value: false },
    wtLetters: { value: new TextureLoader().load(lettersUrl) },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 wtPosition;
        uniform float wtHeight, wtBottom;`)
      // Shade the paint as one lacquered surface. The body is a slight ellipsoid
      // centred at 40% of the ornament's height. Keep the cap's original normals.
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float h = (position.y - wtBottom) / wtHeight;
        vec3 radial = vec3(position.x, (h - 0.4) * wtHeight * 0.916, position.z);
        objectNormal = mix(normalize(radial), objectNormal, smoothstep(0.73, 0.78, h));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwtPosition = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 wtPosition;
        uniform float wtHeight, wtBottom, wtLight, wtTime, wtMotion;
        uniform bool wtConstellation;
        uniform sampler2D wtLetters;
        ${finales}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float height = (wtPosition.y - wtBottom) / wtHeight;
        // Soft bounce on the lower trim, tinted by the original paint.
        totalEmissiveRadiance += diffuseColor.rgb * (0.20 * (1.0 - smoothstep(0.07, 0.54, height)));
        if (wtLight > 0.0) {
          float longitude = atan(wtPosition.x, wtPosition.z);
          vec2 uv = vec2((longitude + 0.64) / 1.28, (height - 0.22) / 0.36);
          vec2 lettering = texture2D(wtLetters, uv).rg;

          // Each row has its own width; the light reaches the last stroke of Web
          // just as it picks up the first stroke of Tech below.
          vec2 along = (longitude + vec2(0.516, 0.416)) / vec2(1.040, 0.844);
          vec2 fronts = (wtTime - vec2(0.72, 0.0)) / 0.72 - along;
          vec2 reveal = mix(vec2(1.0), smoothstep(-0.09, 0.09, fronts), wtMotion);
          bool topRow = height >= 0.408;
          float front = topRow ? fronts.y : fronts.x;
          float lit = topRow ? reveal.y : reveal.x;
          // Keep the strokes separate, but let the two halos meet without a seam.
          float halo = mix(reveal.x, reveal.y, smoothstep(0.387, 0.429, height));
          float highlight = wtMotion * (1.0 - smoothstep(0.02, 0.17, abs(front)));
          float resolved = mix(1.0, smoothstep(1.36, 1.75, wtTime), wtMotion);
          vec3 gold = mix(vec3(4.8, 2.45, 0.48), vec3(6.6, 4.4, 1.8), resolved);
          vec3 ivory = vec3(6.6, 5.4, 3.2);
          vec3 letters = lettering.r * (gold * lit + ivory * highlight);
          letters += lettering.g * vec3(0.76, 0.25, 0.035) * halo;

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
          if (wtMotion > 0.0 && wtTime > 1.41 && wtTime < 3.79) {
            float pixel = min(fwidth(height), 0.02);
            if (wtConstellation) totalEmissiveRadiance += wtLight * wtDipper(longitude, height, pixel);
            else totalEmissiveRadiance += wtLight * wtFlourish(longitude, height, diffuseColor.g, ink, pixel);
          }
        }`)
  }
  material.customProgramCacheKey = () => 'webTechGlow'
  material.needsUpdate = true

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let elapsed = null
  let cycle = 0
  const effect = {
    pulse() {
      if (elapsed !== null) return 'busy'
      elapsed = 0
      cycle = (cycle + 1) % 3
      uniforms.wtConstellation.value = cycle === 0
      return motion.matches ? 'light' : 'sway'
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
