// One sound per action, even when several Blender clips move parts of the same toy.
// The numbers identify the recordings in the ElevenLabs sound plan in docs/handoff.md.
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
  'bullfinch.wav': 1,
  'cottage-crackle.wav': 1,
  'book-domino.wav': 1,
  'book-ribbon.wav': 1,
}

function urlFor(id) {
  const name = typeof id === 'number' ? `cue-${String(id).padStart(2, '0')}.mp3` : id
  return `sounds/${name}`
}

export function createSceneSounds() {
  let context, controller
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

  function load(id, priority = 'auto') {
    if (buffers.has(id)) return buffers.get(id)
    const ctx = getContext()
    controller ??= new AbortController()
    const { signal } = controller
    const entry = {}
    entry.ready = fetch(urlFor(id), { signal, priority })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.arrayBuffer()
      })
      .then(bytes => ctx.decodeAudioData(bytes))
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
    const ids = [...Array.from({ length: 53 }, (_, i) => i + 2), ...Object.keys(levels).filter(key => key.includes('.'))]
    // Keep room for the scene and artwork on a cold connection. A click can fetch its cue immediately.
    async function worker() {
      while (ids.length && !signal.aborted) await load(ids.shift(), 'low').ready
    }
    for (let i = 0; i < 4; i++) worker()
  }

  function stop(id) {
    const voice = voices.get(id)
    if (!voice) return
    voices.delete(id)
    numberedVoices.delete(id)
    voice.stop?.()
  }

  function play(id, { offset = 0, rate = 1, volume = levels[id] ?? 0.45 } = {}) {
    const requested = performance.now()
    stop(id)
    if (typeof id === 'number' && id >= 4) {
      if (numberedVoices.size >= 4) stop(numberedVoices.values().next().value)
      numberedVoices.add(id)
    }
    const voice = {}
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
      media.volume = volume
      media.playbackRate = rate
      media.preservesPitch = rate === 1
      media.currentTime = offset
      media.onended = finish
      voice.stop = () => media.pause()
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
      source.playbackRate.value = rate
      gain.gain.value = volume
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
      start(offset + (performance.now() - requested) / 1000 * rate)
    })
  }

  function playClip(name) {
    const id = soundForClip[name]
    if (id) play(id)
  }

  function dispose() {
    controller?.abort()
    controller = null
    warming = false
    for (const id of voices.keys()) stop(id)
    buffers.clear()
    context?.close().catch(() => {})
    context = undefined
  }

  return { prepare, unlock, play, playClip, stop, dispose }
}
