import * as THREE from 'three'
import { createGlobeRailway } from './globeRailway.js'

const SOUND = 'train-globe.mp3'
// All three cars are completely behind the painted tree from 2.035 to 2.878 s
// in TrainLap. Hold its centre, keeping the mixer and other toys on room time.
const HIDDEN = 2.45
const VISIT = 3.4
const PARKED = 5.5 // the last 1.1 s of the original lap are for Elephant08Rise

export function createTrainTrip({ scene, animations }, mixer, globes, sounds, onSecret) {
  const root = scene.getObjectByName('Elephant_08_Train')
  const track = scene.getObjectByName('Train_Track')
  const globe = globes.find(g => g.root.name === 'SnowGlobe')
  const lap = THREE.AnimationClip.findByName(animations, 'TrainLap')
  if (!root || !track || !globe || !lap) return null

  let action, railway, reduced, sounded, elapsed
  let restoreFrame = false
  function availableLap() {
    if (action || !root.userData.found) return null
    const original = mixer.existingAction(lap)
    return original && !original.isRunning() ? original : null
  }

  function start(still) {
    const original = availableLap()
    if (!original) return
    // Copy the passenger only once, after Elephant08Rise has settled.
    railway ??= createGlobeRailway(scene, root, track, globe)
    action = original
    action.paused = true
    reduced = still
    elapsed = 0
    sounded = false
    sounds.preload(SOUND)
  }

  function cancel() {
    if (!action) return
    action.time = lap.duration
    action = null
    railway.hide()
    sounds.stop(SOUND)
    restoreFrame = true
  }

  function update(dt, enabled, still) {
    if (action) {
      elapsed += dt
      if (!enabled || reduced !== still || elapsed >= VISIT + (reduced ? 0 : PARKED)) cancel()
    }
    const restore = restoreFrame
    restoreFrame = false
    if (!action) return restore
    const t = elapsed - (reduced ? 0 : HIDDEN)
    // Set just this clamped action's local time before mixer.update. Never
    // replay the find cue, rise, outline, counter or card on the second lap.
    const previous = action.time
    if (!reduced) action.time = t < 0 ? elapsed : HIDDEN + Math.max(0, t - VISIT)
    if (!sounded && t >= 0 && t < VISIT) {
      sounded = true
      onSecret?.('train')
      sounds.play(SOUND, { volume: 0.42, offset: t })
    }
    const scale = globe.root.scale.x
    railway.show(t / VISIT, reduced)
    // Inside the stationary glass only the miniature moves. It casts no shadows.
    return restore || previous !== action.time || scale !== globe.root.scale.x
  }

  function dispose() {
    cancel()
    railway?.dispose()
    railway = null
  }

  return { root, start, cancel, update, dispose, get ready() { return !!availableLap() } }
}
