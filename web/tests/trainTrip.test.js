import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createTrainTrip } from '../src/trainTrip.js'
import { sceneSoundIds } from '../src/sceneSounds.js'

function railway() {
  const calls = []
  const sounds = {}
  for (const method of ['play', 'preload', 'stop']) sounds[method] = (...args) => calls.push([method, ...args])
  const scene = new THREE.Scene()
  function add(parent, name, obj = new THREE.Group()) {
    obj.name = name
    parent.add(obj)
    return obj
  }
  const engine = add(scene, 'Elephant_08_Train')
  const rail = add(scene, 'Train_Track')
  const root = add(scene, 'SnowGlobe')
  const points = add(root, 'SnowGlobe_Snow', new THREE.Points())
  const mesh = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
  for (const n of ['Train_Loco', 'Train_Car', 'Train_Wagon']) add(engine, n, mesh())
  add(rail, 'Steel', mesh())
  const mixer = new THREE.AnimationMixer(scene)
  const lap = new THREE.AnimationClip('TrainLap', 6.6, [
    new THREE.NumberKeyframeTrack('Elephant_08_Train.rotation[y]', [0, 6.6], [0, -Math.PI * 2]),
  ])
  const trip = createTrainTrip({ scene, animations: [lap] }, mixer, [{ root, points }], sounds)
  engine.userData.found = true
  const action = mixer.clipAction(lap).setLoop(THREE.LoopOnce, 1).play()
  action.clampWhenFinished = true
  const step = (dt, enabled = true, still = false) => {
    const dirty = trip.update(dt, enabled, still)
    mixer.update(dt)
    return dirty
  }
  return { scene, engine, root, calls, trip, step, action }
}

test('the replay hint is available only while the found train can depart', () => {
  const { engine, trip, step } = railway()
  assert.equal(trip.ready, false) // the first lap is still running
  step(7)
  engine.userData.found = false
  assert.equal(trip.ready, false)
  engine.userData.found = true
  assert.equal(trip.ready, true)
  trip.start(false)
  assert.equal(trip.ready, false)
  step(3)
  assert.equal(trip.ready, false)
  step(6)
  assert.equal(trip.ready, true)
  trip.start(true)
  step(1, true, true)
  assert.equal(trip.ready, false)
  trip.cancel()
  assert.equal(trip.ready, true)
})

test('the first find is uninterrupted and only a repeat can open the snow globe', () => {
  const { scene, root, calls, trip, step, action } = railway()
  trip.start(false)
  step(7)
  assert.equal(action.time, 6.6)
  assert.deepEqual(calls, [])
  trip.start(false)
  step(1)
  assert.equal(action.time, 1)
  trip.start(false)
  assert.equal(step(2), true)
  assert.equal(action.time, 2.45)
  assert.ok(root.scale.x > 1)
  assert.equal(step(2), false)
  assert.equal(action.time, 2.45)
  assert.deepEqual(calls.map(([method, id]) => [method, id]), [
    ['preload', 'train-globe.mp3'],
    ['play', 'train-ride.mp3'],
    ['stop', 'train-ride.mp3'],
    ['play', 'train-globe.mp3'],
  ])
  assert.equal(sceneSoundIds.includes('train-globe.mp3'), false)
  assert.equal(sceneSoundIds.includes('train-ride.mp3'), true)
  step(1)
  assert.ok(action.time > 2.45)
  assert.deepEqual(calls.at(-1), ['play', 'train-ride.mp3', { offset: action.time }])
  step(.5)
  assert.equal(calls.filter(([method]) => method === 'play').length, 3)
  step(3)
  assert.equal(action.time, 6.6)
  assert.equal(root.scale.x, 1)
  assert.equal(scene.getObjectByName('Globe_Railway'), undefined)
  assert.equal(scene.getObjectByName('Railway_Signal'), undefined)
})

test('interruption restores the parked train and allows a second visit', () => {
  const { scene, engine, root, trip, step, action } = railway()
  step(7)
  trip.start(false)
  step(4)
  const mini = scene.getObjectByName('Mini_Train_Car')
  const car = engine.getObjectByName('Train_Car')
  assert.equal(mini.geometry, car.geometry)
  assert.notEqual(mini.material, car.material)
  step(0.01, false)
  assert.equal(root.scale.x, 1)
  assert.equal(action.time, 6.6)
  assert.equal(scene.getObjectByName('Mini_Train_Car'), undefined)
  trip.start(false)
  step(4)
  assert.equal(scene.getObjectByName('Mini_Train_Car'), mini)
  trip.dispose()
  assert.equal(root.scale.x, 1)
})

test('reduced motion gives a still scene without resizing or starting the big train', () => {
  const { root, scene, calls, trip, step, action } = railway()
  step(7)
  trip.start(true)
  step(1, true, true)
  const car = root.getObjectByName('Mini_Train_Car')
  const pos = car.position.clone()
  step(1, true, true)
  assert.ok(car.position.equals(pos))
  assert.deepEqual(calls.filter(([op]) => op === 'play').map(([, id]) => id), ['train-globe.mp3'])
  assert.equal(action.time, 6.6)
  assert.equal(root.scale.x, 1)
  assert.equal(scene.getObjectByName('Railway_Signal'), undefined)
  step(2, true, true)
  assert.equal(root.getObjectByName('Globe_Railway'), undefined)
})
