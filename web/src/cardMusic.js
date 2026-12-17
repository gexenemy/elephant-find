import { FIND_OVERLAP_MS, softenTail } from './findMix.js'

// Three passages in one recording. The illustration can be sent to the drawer early.
const passages = {
  reveal: [0, 4.55],
  fly: [4.65, 1.25],
  land: [6.10, 2.05],
}

async function decodeRecording(ctx, url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

function playBuffer(ctx, buffer, level, onEnd, passage = [], softIntro = false) {
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  const start = ctx.currentTime
  if (softIntro) {
    gain.gain.setValueAtTime(level * 10 ** (-5 / 20), start)
    gain.gain.setValueAtTime(level * 10 ** (-5 / 20), start + 0.38)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.65)
  } else gain.gain.value = level
  source.buffer = buffer
  source.connect(gain).connect(ctx.destination)
  source.onended = () => {
    source.disconnect()
    gain.disconnect()
    onEnd()
  }
  source.start(start, ...passage)
  return {
    start,
    gain: gain.gain,
    stop() {
      const now = ctx.currentTime
      const current = gain.gain.value
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(current, now)
      gain.gain.linearRampToValueAtTime(0, now + 0.12)
      source.stop(now + 0.12)
    },
  }
}

export function createCardMusic() {
  let context, recording, rewardRecording, flight, voice
  let request = 0
  let lastFind = -Infinity, softReveal = false

  function prepare() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    const ctx = context ??= new Audio()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (recording) return
    recording = decodeRecording(ctx, 'sounds/card-celesta.mp3')
      .catch(error => {
        if (context === ctx) {
          recording = null
          console.warn('Card music:', error)
        }
        return null
      })
  }

  function onFind() {
    prepare()
    const now = performance.now()
    // Whichever card appears first shares the mix with the two score chimes.
    softReveal ||= now - lastFind < FIND_OVERLAP_MS
    lastFind = now
    if (voice?.phase === 'land' && !voice.softened && (context.currentTime - voice.start) * 1000 < FIND_OVERLAP_MS) {
      softenTail(voice.gain, context.currentTime)
      voice.softened = true
    }
  }

  function play(phase) {
    const current = ++request
    const ctx = context
    const softIntro = phase === 'reveal' && softReveal
    if (phase === 'reveal') softReveal = false
    recording?.then(buffer => {
      if (!buffer || current !== request || ctx.state !== 'running') return
      voice?.stop()
      const next = playBuffer(ctx, buffer, 0.40, () => {
        if (voice === next) voice = null
      }, passages[phase], softIntro)
      next.phase = phase
      voice = next
    })
  }

  function prepareReward() {
    prepare()
    const ctx = context
    if (!ctx || rewardRecording) return
    rewardRecording = decodeRecording(ctx, 'sounds/reward-fanfare.mp3').catch(error => {
      if (ctx === context) {
        rewardRecording = null
        console.warn('Reward music:', error)
      }
      return null
    })
  }

  function playReward(setPlaying) {
    prepareReward()
    const ctx = context
    if (!ctx) return
    let active = true
    let reward
    // A direct preview may open before the browser has received its first gesture.
    const unlocked = ctx.state === 'running' ? undefined : ctx.resume()
    Promise.all([rewardRecording, unlocked]).then(([buffer]) => {
      if (!active || !buffer || ctx !== context) return
      reward = playBuffer(ctx, buffer, 0.42, () => {
        reward = null
        if (active) setPlaying(false)
      })
      setPlaying(true)
    }).catch(error => {
      if (active && ctx === context && error.name !== 'NotAllowedError') console.warn('Reward music:', error)
    })
    return () => {
      active = false
      if (reward) {
        reward.stop()
        setPlaying(false)
      }
    }
  }

  // Only the matching game needs this recording. Keep the decoded buffer
  // for replays, without letting a late download start halfway through a leap.
  function prepareFlight() {
    if (flight) return
    prepare()
    if (!context) return
    const entry = {}
    flight = entry
    decodeRecording(context, 'sounds/postcard-flight.mp3').then(
      buffer => { entry.buffer = buffer },
      () => { if (flight === entry) flight = null },
    )
  }

  function playFlight(setPlaying, elapsed) {
    const ctx = context
    if (!flight?.buffer || ctx?.state !== 'running' || elapsed > .25) return
    const latency = Math.min(.08, (ctx.baseLatency || 0) + (ctx.outputLatency || 0))
    let music = playBuffer(ctx, flight.buffer, .34, finish, [elapsed + latency])
    setPlaying(true)
    function finish() {
      if (!music) return
      music = null
      setPlaying(false)
    }
    return () => {
      music?.stop()
      finish()
    }
  }

  function dispose() {
    request++
    context?.close().catch(() => {})
    context = null
    recording = null
    rewardRecording = null
    flight = null
    voice = null
    lastFind = -Infinity
    softReveal = false
  }

  return { prepare, onFind, play, prepareReward, playReward, prepareFlight, playFlight, dispose }
}
