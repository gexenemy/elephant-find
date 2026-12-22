// A large burst of linkProgram calls can stall GPU compositing of the intro.
// Let consecutive batches overlap, but release the next one immediately on a cache hit.
// Smaller bursts keep the compositor moving while textures upload. Shorten the
// head start proportionally so the extra batches don't delay the Start button.
const PROGRAMS_PER_BATCH = 5
const MAX_HEAD_START_MS = 80

export async function compileRoom(renderer, scene, camera, cancelled) {
  const programs = renderer.info.programs
  if (!programs || !renderer.extensions.has('KHR_parallel_shader_compile')) {
    return renderer.compileAsync(scene, camera)
  }

  // Include hidden effects and different skin/morph variants of the same material.
  const objects = []
  scene.traverse(object => {
    if (object.isMesh || object.isPoints || object.isLine || object.isSprite) objects.push(object)
  })

  // Work from the end of the GLB so the train and skinned elephants get an
  // early start. Only this local list changes, never the scene or draw order.
  const pending = []
  while (objects.length && !cancelled()) {
    // Three r176 traverses synchronously, then polls the programs asynchronously.
    // Use the real scene for lighting and a read-only view for material traversal.
    const limit = programs.length + PROGRAMS_PER_BATCH
    const batch = {
      traverseVisible() {}, // All lights already come from the target scene.
      traverse(visit) {
        while (objects.length && programs.length < limit) visit(objects.pop())
      },
    }
    const ready = renderer.compileAsync(batch, camera, scene)
    pending.push(ready)
    if (!objects.length) break

    renderer.getContext().flush()
    let timer
    try {
      await Promise.race([
        ready,
        new Promise(resolve => { timer = setTimeout(resolve, MAX_HEAD_START_MS) }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  await Promise.all(pending)
}
