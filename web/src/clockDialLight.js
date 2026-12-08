import { MathUtils, Vector2 } from 'three'

const effects = new WeakMap()
const STEP = 0.095 // seconds between neighbouring marks
const SETTLE_AT = 12 * STEP
const HOLD = 1.12 // duration of the final light on the current hour

// Light the original bevelled marks and reflect a little amber onto the cream dial beneath them.
// Both GLB primitives use the clock's local coordinates, with XII along +Y.
function lightMaterial(mesh, isMark, uniforms) {
  const material = mesh.material.clone()
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = 'varying vec3 vClockPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vClockPosition = position;')
    shader.fragmentShader = `
      varying vec3 vClockPosition;
      uniform vec2 dialCenter;
      uniform float dialLit;
      uniform float dialMarks[12];
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if (dialLit > 0.5) {
        vec2 p = vClockPosition.xy - dialCenter;
        float sector = atan(p.x, p.y) * (12.0 / 6.28318530718);
        float nearest = floor(sector + 0.5);
        float light = dialMarks[int(mod(nearest + 12.0, 12.0))];
        ${isMark ? `
          float glint = 1.0 - smoothstep(0.018, 0.08, abs(sector - nearest + 0.035));
          vec3 gold = mix(vec3(1.05, 0.28, 0.025), vec3(2.9, 1.45, 0.26), glint);
          totalEmissiveRadiance += gold * light;
        ` : `
          // The tick centres are at radius 0.275. Keep the reflection on the front of the dial.
          vec2 offset = vec2((length(p) - 0.275) / 0.068, (sector - nearest) / 0.34);
          float reflection = (1.0 - smoothstep(0.0, 1.0, length(offset))) * step(0.15, vClockPosition.z);
          totalEmissiveRadiance += vec3(0.85, 0.35, 0.055) * (reflection * light);
        `}
      }`)
  }
  material.customProgramCacheKey = () => isMark ? 'clock-hour-marks' : 'clock-dial-reflection'
  mesh.material = material
}

export function setupClockDialLight(scene) {
  const root = scene.getObjectByName('Shelf_Clock')
  if (!root) return null
  if (effects.has(root)) return effects.get(root)
  const hand = root.children.find(child => child.userData.clock_hand)
  const ticks = root.children.find(child => child.material?.name === 'MAT_ClockTick')
  const dial = root.children.find(child => child.material?.name === 'MAT_Clock')
  if (!hand || !ticks || !dial) return null

  const marks = new Float32Array(12)
  const uniforms = {
    dialCenter: { value: new Vector2(hand.position.x, hand.position.y) },
    dialLit: { value: 0 },
    dialMarks: { value: marks },
  }
  lightMaterial(ticks, true, uniforms)
  lightMaterial(dial, false, uniforms)
  let started = 0
  let reduced = false
  let sound

  function update() {
    if (!uniforms.dialLit.value) return
    const time = (performance.now() - started) / 1000
    const holdTime = time - (reduced ? 0 : SETTLE_AT)
    if (holdTime >= HOLD) {
      uniforms.dialLit.value = 0
      marks.fill(0)
      return
    }
    const hour = new Date().getHours() % 12
    const hold = MathUtils.smoothstep(holdTime, 0, 0.19) * (1 - MathUtils.smoothstep(holdTime, 0.57, HOLD))
    for (let i = 0; i < marks.length; i++) {
      const age = time - i * STEP
      const wave = reduced ? 0 : MathUtils.smoothstep(age, 0, 0.075) * (1 - MathUtils.smoothstep(age, 0.09, 0.43))
      marks[i] = i === hour ? Math.max(wave, hold) : wave
    }
  }

  function playIfHit(object) {
    for (let part = object; part; part = part.parent) {
      if (part !== root) continue
      if (!uniforms.dialLit.value) {
        reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        started = performance.now()
        uniforms.dialLit.value = 1
        sound ??= new Audio('sounds/cue-03.mp3')
        sound.volume = 0.38
        // Reduced motion lights the current hour immediately. Play just the settling click.
        sound.currentTime = reduced ? SETTLE_AT - 0.06 : 0
        sound.play().catch(error => {
          if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn('Clock sound:', error)
        })
      }
      return true
    }
    return false
  }

  const effect = { playIfHit, update }
  effects.set(root, effect)
  return effect
}
