// One struck tine, tuned to C5. Short bright partials fade into a softer
// double fundamental. Build the mono sample only on the first musical tap.
function tine(ctx) {
  const rate = 24000
  const buffer = ctx.createBuffer(1, Math.round(1.55 * rate), rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / rate, p = 2 * Math.PI * 523.251 * t
    const body = Math.sin(p) + 0.19 * Math.sin(1.0024 * p)
    const attack = 0.30 * Math.sin(2.003 * p) + 0.16 * Math.sin(3.018 * p) + 0.12 * Math.sin(5.41 * p)
    const shimmer = 0.13 * Math.sin(4.01 * p) + 0.045 * Math.sin(6.78 * p)
    const env = Math.min(1, t / 0.003, (1.55 - t) / 0.08)
    data[i] = env * (body * Math.exp(-3.9 * t) + attack * Math.exp(-22 * t) + shimmer * Math.exp(-7 * t))
  }
  return buffer
}

export function createTreeBells(getContext) {
  const voices = new Set()
  let sample
  function strike(ctx, at, note, volume) {
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.buffer = sample ??= tine(ctx)
    source.playbackRate.value = 2 ** ((note - 12) / 12)
    source.connect(gain).connect(ctx.destination)
    function fade() {
      const t = ctx.currentTime
      gain.gain.setTargetAtTime(0, t, 0.008)
      source.stop(t + 0.04)
      voices.delete(fade)
    }
    voices.add(fade)
    source.onended = () => {
      voices.delete(fade)
      source.disconnect()
      gain.disconnect()
    }
    source.start(at)
  }

  function ring(note) {
    const ctx = getContext()
    if (!ctx) return
    if (voices.size >= 4) voices.values().next().value()
    strike(ctx, ctx.currentTime, note, 0.064)
  }

  function answer(notes, bass, step) {
    const ctx = getContext()
    if (!ctx) return
    const start = ctx.currentTime + step
    notes.forEach((note, i) => {
      if (note == null) return
      const at = start + i * step
      strike(ctx, at, note, i % 2 ? 0.048 : 0.059)
      if (bass[i] != null) strike(ctx, at, bass[i], 0.025)
    })
  }

  function stop() {
    for (const fade of voices) fade()
  }
  return { ring, answer, stop }
}
