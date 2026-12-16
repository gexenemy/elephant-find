import { FIND_OVERLAP_MS, softenTail } from './findMix.js'
import { createTreeBells } from './treeBells.js'
import { createMidnightBells } from './midnightBells.js'
import { createFoxChimes } from './foxChimes.js'
import { createGoldChimes } from './goldChimes.js'
import { createPostcardBell } from './postcardBell.js'

// One sound per action, even when several Blender clips move parts of the same toy.
// The original IDs are stable. Cues 4–15 now include the find motif in the recording.
const soundForClip = {
  Elephant01Turn: 4,
  HorseRock: 5,
  BoatRock: 6,
  StockingSway: 7,
  Ornament05Turn: 8,
  Elephant06Drop: 9,
  GiftLidOpen: 10,
  TrainLap: 11,
  Salute: 12,
  BowlShake: 13,
  MugPush: 14,
  Sleigh12Rock: 15,
  FishFlop: 18,
  GingerWave: 19,
  Toy35Kick: 20,
  Horse36Rear: 21,
  Snowman39Broom: 22,
  LanternRock: 23,
  PlantStretch: 25,
  MiniTreeGrow: 27,
  Stocking02Kick: 28,
  Stocking03Stretch: 29,
  TeddyWrap: 30,
  Gift27Prop: 31,
  Gift28Lid: 32,
  Gift29Hop: 33,
  Gift30Waddle: 34,
  Gift31Breathe: 35,
  DeerGallop: 36,
  IcicleSpin: 37,
  Toy17Flip: 38,
  Ball23Jelly: 39,
  Wood21Bell: 40,
  Diamond25Turn: 41,
  Toy34Flutter: 42,
  SnowToySwing: 43,
  Ball2Hop: 44,
  DropSwing: 45,
  Flake18Spin: 46,
  BallSpin: 47,
  Toy12Spin: 48,
  Ball14Swing: 49,
  Ball15Nod: 50,
  Ball16Unwind: 51,
  Star22Pulse: 54,
}

export const SCORE_SOUND = 'counter-chime.mp3'
export const TRAIN_RIDE = 'train-ride.mp3'
export const PAW_SOUNDS = [
  'paw-glass.mp3', 'paw-glass-2.mp3', 'paw-glass-3.mp3',
  'paw-glass-4.mp3', 'paw-glass-5.mp3', 'paw-glass-6.mp3',
]
const TAP_SOUND = 'tap-glint.mp3'

const levels = {
  2: 0.42, 3: 0.38,
  'cat_meow.mp3': 0.65,
  'snowflake-ice.mp3': 0.9,
  'star-brass-bell.mp3': 0.23,
  'heart-double-beat.mp3': 0.33,
  'gingerbread-thread.mp3': 0.7,
  'candy-crunch.mp3': 0.36,
  'frost-crackle.mp3': 0.34,
  'holly-bells.mp3': 0.27,
  'web-tech-glass.mp3': 0.42,
  'pinecone-rustle.mp3': 0.78,
  'marshmallow-sizzle.mp3': 0.45,
  'santa-flight.mp3': 1,
  [SCORE_SOUND]: 0.38,
  [TRAIN_RIDE]: 0.45,
  'panel-open.mp3': 0.38,
  'panel-close.mp3': 0.38,
  ...Object.fromEntries(PAW_SOUNDS.map(id => [id, 0.36])),
  'bullfinch.wav': 1,
  'cottage-crackle.wav': 1,
  'book-domino.wav': 1,
  'book-ribbon.wav': 1,
}

// The build and the player use the same order for the recordings in the release pack.
export const sceneSoundIds = [
  TAP_SOUND,
  ...Array.from({ length: 53 }, (_, i) => i + 2),
  ...Object.keys(levels).filter(key => key.includes('.')),
]

export function urlFor(id) {
  const name = typeof id === 'number' ? `cue-${String(id).padStart(2, '0')}.mp3` : id
  return `sounds/${name}`
}

const concurrency = 4

async function readSoundPack(pack, signal, load) {
  const sizes = pack.dataset.sizes.split(',').map(Number)
  if (sizes.length !== sceneSoundIds.length || sizes.some(n => !Number.isSafeInteger(n) || n <= 0)) {
    throw new Error('Invalid sound sizes')
  }
  const response = await fetch(pack.content, { signal, priority: 'low' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const reader = response.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  const bytes = new Uint8Array(sizes.reduce((sum, n) => sum + n, 0))
  let batch = []
  let received = 0, offset = 0, index = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes.set(value, received)
      received += value.length
      // Short effects can play while the larger WAVs at the end are still arriving.
      while (index < sizes.length && offset + sizes[index] <= received) {
        if (signal.aborted) return
        const end = offset + sizes[index]
        // decodeAudioData detaches its input, so give each clip its own buffer.
        batch.push(load(sceneSoundIds[index], 'low', bytes.buffer.slice(offset, end)).ready)
        index++
        offset = end
        if (batch.length === concurrency) {
          await Promise.all(batch)
          batch = []
        }
      }
    }
    if (received !== bytes.length) throw new Error('Incomplete sound pack')
    await Promise.all(batch)
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export function createSceneSounds() {
  let context, controller
  let lastFindId
  let lastTap = -Infinity, tapIndex = 0
  const tapRates = [1, 1.035, 0.965, 1.018]
  let warming = false
  const buffers = new Map()
  const voices = new Map()
  const numberedVoices = new Set()

  function getContext() {
    if (context === undefined) {
      const Context = window.AudioContext || window.webkitAudioContext
      try {
        context = Context ? new Context({ latencyHint: 'interactive' }) : null
      } catch {
        context = null
      }
    }
    return context
  }

  function unlock() {
    const ctx = getContext()
    if (ctx && ctx.state !== 'running') return ctx.resume().catch(() => {})
  }

  function playTap(soft) {
    // The short glint is first in the pack. Keep rapid presses from buzzing.
    const now = performance.now()
    if (document.hidden || now - lastTap < 60) return
    lastTap = now
    play(TAP_SOUND, {
      rate: tapRates[tapIndex++ % tapRates.length] * (soft ? 0.92 : 1),
      volume: soft ? 0.15 : 0.34,
    })
  }

  async function recording(id, signal, priority) {
    // A click before the pack arrives can still request just the selected recording.
    const response = await fetch(urlFor(id), { signal, priority })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.arrayBuffer()
  }

  function load(id, priority = 'auto', bytes) {
    const existing = buffers.get(id)
    if (existing) {
      // The pack may overtake an early click's individual request. Decode only once.
      if (bytes) existing.accept?.(bytes)
      return existing
    }
    const ctx = getContext()
    controller ??= new AbortController()
    const { signal } = controller
    const entry = {}
    const input = bytes ? Promise.resolve(bytes) : new Promise((resolve, reject) => {
      entry.accept = resolve
      recording(id, signal, priority).then(resolve, reject)
    })
    entry.ready = input
      .then(data => {
        delete entry.accept
        return ctx.decodeAudioData(data)
      })
      .then(buffer => { entry.buffer = buffer })
      .catch(error => {
        if (!signal.aborted) {
          buffers.delete(id)
          console.warn('Scene sound:', urlFor(id), error)
        }
      })
    buffers.set(id, entry)
    return entry
  }

  function prepare() {
    if (warming || !getContext()) return
    warming = true
    controller ??= new AbortController()
    const { signal } = controller
    const pack = window.DecompressionStream && document.getElementById('finder-sounds')
    async function warm() {
      if (pack) {
        try {
          await readSoundPack(pack, signal, load)
          return
        } catch (error) {
          if (signal.aborted) return
          console.warn('Scene sound pack, using individual files:', error)
        }
      }
      const ids = [...sceneSoundIds]
      async function worker() {
        while (ids.length && !signal.aborted) await load(ids.shift(), 'low').ready
      }
      for (let i = 0; i < concurrency; i++) worker()
    }
    // Give the scene the full connection. Use the remaining shader/intro time for audio.
    function onProgress(event) {
      if (!event.detail.done) return
      window.removeEventListener('finder:progress', onProgress)
      warm()
    }
    if (!pack || window.__finderProgress?.done) warm()
    else window.addEventListener('finder:progress', onProgress, { signal })
  }

  // Optional recordings (e.g. the mini-game) stay out of the room's startup pack.
  function preload(id) {
    if (getContext()) load(id, 'low')
  }

  function stop(id, fade = 0) {
    const voice = voices.get(id)
    if (!voice) return
    // Keep a fading source addressable until onended. A rapid replay or
    // disposal can still stop it immediately, without layering two loops.
    if (fade && voice.fadeOut) return voice.fadeOut(fade)
    voices.delete(id)
    numberedVoices.delete(id)
    voice.stop?.()
  }

  function play(id, { offset = 0, rate = 1, volume = levels[id] ?? 0.45, loop = false } = {}) {
    const requested = performance.now()
    // A rapid second press can arrive while a quiet tail is still ringing.
    stop(id, id === TAP_SOUND || id === 'pairs-flip.mp3' ? .012 : 0)
    if (typeof id === 'number' && id >= 4) {
      if (numberedVoices.size >= 4) stop(numberedVoices.values().next().value)
      numberedVoices.add(id)
    }
    const voice = { requested }
    const isFind = typeof id === 'number' && id >= 4 && id <= 15
    if (isFind) {
      const previous = voices.get(lastFindId)
      if (previous && requested - previous.requested < FIND_OVERLAP_MS) {
        previous.softenedAt = requested
        previous.soften?.()
      }
      lastFindId = id
    }
    voices.set(id, voice)
    const finish = () => {
      if (voices.get(id) === voice) {
        voices.delete(id)
        numberedVoices.delete(id)
      }
    }
    const ctx = getContext()
    if (!ctx) {
      const media = new Audio(urlFor(id))
      media.loop = loop
      media.volume = volume
      media.playbackRate = rate
      media.preservesPitch = rate === 1
      media.currentTime = offset
      media.onended = finish
      voice.stop = () => media.pause()
      voice.soften = () => { media.volume = volume * 10 ** (-17 / 20) }
      media.play().catch(finish)
      return
    }

    const entry = load(id)
    function start(position) {
      if (voices.get(id) !== voice) return
      if (!entry.buffer || ctx.state !== 'running' || position >= entry.buffer.duration) return finish()
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      source.buffer = entry.buffer
      source.loop = loop
      source.playbackRate.value = rate
      voice.fadeOut = seconds => {
        gain.gain.setTargetAtTime(0, ctx.currentTime, seconds / 6)
        source.stop(ctx.currentTime + seconds)
      }
      if (loop) {
        gain.gain.value = 0
        gain.gain.setTargetAtTime(volume, ctx.currentTime, .04)
      } else {
        gain.gain.value = volume
        if (isFind && volume > 0) {
          voice.soften = () => softenTail(gain.gain, ctx.currentTime)
          if (voice.softenedAt != null) {
            softenTail(gain.gain, ctx.currentTime, (performance.now() - voice.softenedAt) / 1000)
          }
        }
      }
      source.connect(gain).connect(ctx.destination)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
        finish()
      }
      voice.stop = () => source.stop()
      source.start(0, position)
    }
    if (entry.buffer && ctx.state === 'running') start(offset)
    else Promise.all([entry.ready, unlock()]).then(() => {
      // If the player clicks during warm-up, keep contact sounds aligned with the running animation.
      start(loop ? offset : offset + (performance.now() - requested) / 1000 * rate)
    })
  }

  const bells = createTreeBells(getContext)
  const midnight = createMidnightBells(getContext)
  const fox = createFoxChimes(getContext)
  const gold = createGoldChimes(getContext)
  const postcardBell = createPostcardBell(getContext)

  function playClip(name, volume) {
    const id = soundForClip[name]
    if (id) play(id, { volume })
    // Keep rolling even if the next find ducks the passenger's short melody.
    if (name === 'TrainLap') play(TRAIN_RIDE)
  }

  function dispose() {
    bells.stop()
    midnight.stop()
    fox.stop()
    gold.stop()
    postcardBell.stop()
    controller?.abort()
    controller = null
    warming = false
    for (const id of voices.keys()) stop(id)
    lastTap = -Infinity
    lastFindId = undefined
    buffers.clear()
    context?.close().catch(() => {})
    context = undefined
  }

  return { prepare, preload, unlock, play, playClip, stop, dispose, playTap, bells, midnight, fox, gold, postcardBell }
}
