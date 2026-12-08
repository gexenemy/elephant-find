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

function playBuffer(ctx, buffer, level, onEnd, passage = []) {
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = level
  source.buffer = buffer
  source.connect(gain).connect(ctx.destination)
  source.onended = () => {
    source.disconnect()
    gain.disconnect()
    onEnd()
  }
  source.start(ctx.currentTime, ...passage)
  return () => {
    const now = ctx.currentTime
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.12)
    source.stop(now + 0.12)
  }
}

export function createCardMusic() {
  let context, recording, rewardRecording, stopVoice
  let request = 0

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

  function play(phase) {
    const current = ++request
    const ctx = context
    recording?.then(buffer => {
      if (!buffer || current !== request || ctx.state !== 'running') return
      stopVoice?.()
      const stop = playBuffer(ctx, buffer, 0.40, () => {
        if (stopVoice === stop) stopVoice = null
      }, passages[phase])
      stopVoice = stop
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
    let stop
    // A direct preview may open before the browser has received its first gesture.
    const unlocked = ctx.state === 'running' ? undefined : ctx.resume()
    Promise.all([rewardRecording, unlocked]).then(([buffer]) => {
      if (!active || !buffer || ctx !== context) return
      stop = playBuffer(ctx, buffer, 0.42, () => {
        stop = null
        if (active) setPlaying(false)
      })
      setPlaying(true)
    }).catch(error => {
      if (active && ctx === context && error.name !== 'NotAllowedError') console.warn('Reward music:', error)
    })
    return () => {
      active = false
      if (stop) {
        stop()
        setPlaying(false)
      }
    }
  }

  function dispose() {
    request++
    context?.close().catch(() => {})
    context = null
    recording = null
    rewardRecording = null
    stopVoice = null
  }

  return { prepare, play, prepareReward, playReward, dispose }
}
