// The imported scale clips compress the whole painted eye cover toward its top.
// Keep the cover on the eyeball and use the same clips to part its two edges.
export function setupCatEyelids(scene) {
  const updates = []
  for (const side of ['L', 'R']) {
    const lid = scene.getObjectByName('Window_Cat40_Lid' + side)
    if (!lid) continue
    const name = lid.name + '_Surface'
    let surface = lid.parent.getObjectByName(name)
    if (!surface) {
      surface = lid.clone(false)
      surface.name = name
      surface.scale.setScalar(1)
      surface.material = lid.material.clone()
      surface.material.onBeforeCompile = shader => {
        shader.uniforms.eyeOpening = surface.userData.opening
        shader.vertexShader = 'varying vec2 lidPoint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nlidPoint = position.xy;')
        shader.fragmentShader = 'varying vec2 lidPoint; uniform float eyeOpening;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float x = (lidPoint.x - ${side === 'L' ? '0.0' : '0.003'}) / ${side === 'L' ? '0.040' : '0.035'};
          float seam = -0.044 + 0.016 * x * x;
          float spread = sqrt(max(0.0, 1.0 - x * x)) + 0.20;
          float offset = lidPoint.y - seam;
          if (offset > -0.036 * eyeOpening * spread && offset < 0.050 * eyeOpening * spread) discard;`)
      }
      surface.material.customProgramCacheKey = () => name
      surface.userData.opening = { value: 0 }
      lid.parent.add(surface)
    }
    lid.visible = false
    updates.push(() => {
      const opening = Math.max(0, 1 - lid.scale.y)
      surface.userData.opening.value = opening < 0.0001 ? 0 : opening
      surface.visible = opening < 0.999
    })
  }
  return () => { for (const update of updates) update() }
}
