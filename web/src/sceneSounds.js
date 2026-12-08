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

export function createSceneSounds() {
  const tracks = new Map()
  const playing = new Set()

  function play(id) {
    let sound = tracks.get(id)
    if (!sound) {
      sound = new Audio(`sounds/cue-${String(id).padStart(2, '0')}.mp3`)
      sound.volume = 0.45
      tracks.set(id, sound)
    }

    // A repeat restarts its own cue. During a sweep of the room keep the four newest voices.
    playing.delete(sound)
    for (const voice of playing) {
      if (voice.paused || voice.ended) playing.delete(voice)
    }
    if (playing.size >= 4) {
      const oldest = playing.values().next().value
      oldest.pause()
      playing.delete(oldest)
    }
    playing.add(sound)
    sound.currentTime = 0
    sound.play().catch(error => {
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') console.warn('Scene sound:', sound.src, error)
    })
  }

  function playClip(name) {
    const id = soundForClip[name]
    if (id) play(id)
  }

  function dispose() {
    for (const sound of tracks.values()) sound.pause()
    tracks.clear()
    playing.clear()
  }

  return { play, playClip, dispose }
}
