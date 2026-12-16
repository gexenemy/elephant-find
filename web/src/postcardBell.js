import { RATE, ring } from './chimeTone.js'

// A small brass bell in F#6. The close pair sustains the pitch after the
// inharmonic overtones fade. Both strikes share this one mono sample.
function makeBell(ctx) {
  const buffer = ctx.createBuffer(1, RATE, RATE)
  const pcm = buffer.getChannelData(0)
  for (const [ratio, level, decay] of [
    [.5, .22, .116], [1, .65, .215], [1.0031, .35, .191],
    [1.53, .135, .066], [2.09, .24, .055], [2.67, .22, .12],
    [2.69, .09, .078], [3.92, .1, .034], [4.32, .11, .015],
  ]) ring(pcm, 0, 1479.98 * ratio, level, decay, .004)
  const echo = Math.round(.066 * RATE)
  for (let i = echo; i < pcm.length; i++) pcm[i] += pcm[i - echo] * .105
  for (let i = 1; i <= 800; i++) pcm[pcm.length - i] *= (i - 1) / 800
  return buffer
}

export function createPostcardBell(getContext) {
  let sample
  const voices = new Set()
  function stop() {
    for (const { source, gain, at } of voices) {
      const now = source.context.currentTime
      if (at > now) source.stop(now)
      else {
        gain.gain.setTargetAtTime(0, now, .006)
        source.stop(now + .03)
      }
    }
    voices.clear()
  }

  function play(duration, elapsed) {
    const ctx = getContext()
    if (ctx?.state !== 'running') return
    stop()
    const latency = Math.min(.08, (ctx.baseLatency || 0) + (ctx.outputLatency || 0))
    const start = ctx.currentTime - elapsed - latency
    // The two large turning points of postcard-sway. Drop a tone to E6
    // on the return and let the small settling motion pass silently.
    for (const [phase, speed, level] of [[.20, 1, .027], [.52, 2 ** (-2 / 12), .017]]) {
      if (phase * duration < elapsed) continue
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      source.buffer = sample ??= makeBell(ctx)
      source.playbackRate.value = speed
      gain.gain.value = level
      source.connect(gain).connect(ctx.destination)
      const at = Math.max(ctx.currentTime, start + phase * duration)
      const voice = { source, gain, at }
      voices.add(voice)
      source.onended = () => {
        voices.delete(voice)
        source.disconnect()
        gain.disconnect()
      }
      source.start(at)
    }
  }
  return { play, stop }
}
