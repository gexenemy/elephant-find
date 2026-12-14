// Calibrated for this room at 2560×1440. Each sample times four 1024² RGBA8 copies.
// Require five of seven samples to agree so an occasional slow command cannot lower quality.
const SIDE = 1024
const SAMPLES = 7
const TIMEOUT_MS = 2200

function widthLimit(times) {
  const lower = times.sort((a, b) => a - b)[2]
  if (lower >= 390_000) return 1920 // GPU timer results are in nanoseconds
  if (lower >= 300_000) return 2240
  return Infinity
}

// Use the existing WebGL2 context without touching the displayed framebuffer, scene or camera.
// Restore all bindings before returning control to Three, including on partial allocation failure.
function submit(gl, timer, targets, buffers, queries) {
  const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
  const renderbuffer = gl.getParameter(gl.RENDERBUFFER_BINDING)
  try {
    for (let i = 0; i < 2; i++) {
      const target = gl.createFramebuffer()
      if (!target) return false
      targets.push(target)
      const buffer = gl.createRenderbuffer()
      if (!buffer) return false
      buffers.push(buffer)
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, SIDE, SIDE)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array([0.23 + i * 0.5, 0.6, 0.4, 1]))
    }

    // One untimed warm-up, followed by the measured copies in the same submission.
    for (let i = 0; i <= SAMPLES; i++) {
      if (i) {
        const query = gl.createQuery()
        if (!query) return false
        queries.push(query)
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
      }
      try {
        for (let j = 0; j < 4; j++) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets[j % 2])
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets[1 - j % 2])
          gl.blitFramebuffer(0, 0, SIDE, SIDE, 0, 0, SIDE, SIDE, gl.COLOR_BUFFER_BIT, gl.NEAREST)
        }
      } finally {
        if (i) gl.endQuery(timer.TIME_ELAPSED_EXT)
      }
    }
    return true
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw)
    gl.bindRenderbuffer(gl.RENDERBUFFER, renderbuffer)
  }
}

export function startRenderProbe(gl, reportLimit) {
  const width = gl.drawingBufferWidth
  const height = gl.drawingBufferHeight
  const dpr = window.devicePixelRatio
  if (width <= 1920 || !height || document.hidden || gl.isContextLost()) return

  const deadline = performance.now() + TIMEOUT_MS
  const targets = [], buffers = [], queries = []
  let timer, frame, stopped = false

  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    window.removeEventListener('finder:progress', onProgress)
    window.removeEventListener('resize', stop)
    document.removeEventListener('visibilitychange', stop)
    gl.canvas.removeEventListener('webglcontextlost', stop)
    for (const q of queries) gl.deleteQuery(q)
    for (const target of targets) gl.deleteFramebuffer(target)
    for (const buffer of buffers) gl.deleteRenderbuffer(buffer)
  }

  function onProgress({ detail }) {
    // FinderScene sends this synchronously just before making the room visible.
    if (detail?.stage === 'warm' && detail.k === detail.n) stop()
  }

  function poll() {
    if (stopped) return
    if (performance.now() >= deadline || document.hidden || gl.isContextLost() ||
        gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height || window.devicePixelRatio !== dpr) {
      stop()
      return
    }

    let limit
    try {
      if (!timer) {
        timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        if (!timer || gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY) ||
            !submit(gl, timer, targets, buffers, queries)) return stop()
      }
      if (gl.getParameter(timer.GPU_DISJOINT_EXT)) return stop()
      // Never wait on the GPU. The intro and shader preparation proceed independently.
      if (!queries.every(q => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))) {
        frame = requestAnimationFrame(poll)
        return
      }
      const times = queries.map(q => gl.getQueryParameter(q, gl.QUERY_RESULT))
      if (times.every(ns => Number.isFinite(ns) && ns > 0 && ns < 100_000_000)) limit = widthLimit(times)
    } catch {
      // Timing is optional. Unsupported or interrupted measurements keep native resolution.
    }
    stop()
    // Remember the measured ceiling even above the current width. The actual
    // pixel ratio still cannot exceed the device DPR when the window is smaller.
    if (limit !== undefined && performance.now() < deadline) reportLimit(limit)
  }

  window.addEventListener('finder:progress', onProgress)
  window.addEventListener('resize', stop)
  document.addEventListener('visibilitychange', stop)
  gl.canvas.addEventListener('webglcontextlost', stop)
  frame = requestAnimationFrame(poll)
  return stop
}
