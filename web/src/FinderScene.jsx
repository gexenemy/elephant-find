import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { GLB_URL, SceneLoader, reportProgress } from './sceneLoader.js'
import { compileRoom } from './compileRoom.js'
import { applyBlenderCamera } from './blenderCamera.js'
import { gameRoot, isTreeCanopy, params, prepareHybrid, prepareScene } from './sceneSetup.js'
import { interactiveRoot, setupSnowGlobes } from './snowGlobe.js'
import { setupTrains } from './train.js'
import { createTrainTrip } from './trainTrip.js'
import { createTreeSong } from './treeSong.js'
import { createTreeNotes } from './treeNotes.js'
import { HIGH_FIVE_SOUND } from './highFive.js'
import { setupOrnaments } from './ornament.js'
import { closeOrnamentLoops } from './ornamentLoops.js'
import { setupSparkles } from './sparkle.js'
import { setupAuras } from './aura.js'
import { setupGlowCycles } from './glowCycle.js'
import { setupCandies } from './candy.js'
import { setupFrost } from './frost.js'
import { setupBerryLights } from './berryLights.js'
import { setupWebTechGlow } from './webTechGlow.js'
import { setupGoldShimmer } from './goldShimmer.js'
import { setupClocks } from './clock.js'
import { setupClockDialLight } from './clockDialLight.js'
import { createMidnight } from './midnight.js'
import { createMidnightToys } from './midnightToys.js'
import { setupIdleLoops } from './idleLoop.js'
import { setupCatEyelids } from './catEyelids.js'
import { createCatPetting } from './windowCat.js'
import { createFeeding } from './feedCat.js'
import { birdLook } from './bullfinchVisit.js'
import { setupFoundGlow } from './foundGlow.js'
import { setupFireflies } from './fireflies.js'
import { setupCandleBlow } from './candleBlow.js'
import { setupLanternFlare } from './lanternFlare.js'
import { setupFlameEscape } from './flameEscape.js'
import { hoverAvailable } from './ClickComparison.jsx'
import { trackHover } from './roomHover.js'
import { createRoomInteractions } from './roomInteractions.js'

export { GLB_URL }
const CACHE_ROOM_SHADOWS = params.shadows
const IDLE_SHADOW_INTERVAL = 0.1 // seconds between updates for the sleeping cat and clock hands
const FOUND_GLOW = new THREE.Color(1.0, 0.78, 0.35)
const GOLD_TMP = new THREE.Color()
const SNOWFLAKE_ROOT = 'Tree_Flake13_Hang'
const OUTLINE_STAR_ROOT = 'Tree_Star20_Hang'
const HEART_ROOT = 'Tree_Heart_Hang'
// These Blender clips park the parts at scale 0.001 between appearances.
const SCALE_HIDDEN_PARTS = [
  ...Array.from({ length: 8 }, (_, i) => 'Mantel_Plant_Flower' + i),
  'Stocking_03_Gift',
  'Elephant_10_Candy',
]
function atHiddenScale({ x, y, z }) {
  return Math.abs(x - 0.001) < 1e-6 && Math.abs(y - 0.001) < 1e-6 && Math.abs(z - 0.001) < 1e-6
}

const CANDY_CRUNCH_VOLUME = 0.36
const CANDY_CRUNCH_VARIANTS = [
  { rate: 0.97, gain: 1.02 },
  { rate: 0.99, gain: 0.95 },
  { rate: 1.01, gain: 1.05 },
  { rate: 1.03, gain: 0.98 },
]

// A blocked ray is different from an unobstructed ray reaching the painted
// books. Hover and a press must agree even at the edge of a prop.
function pickRoomItem(hits, dialLight, globes) {
  const bowInFront = hits.find(({ object }) =>
    !isTreeCanopy(object) && object.userData.hybrid_role !== 'shadow_catcher' &&
    !gameRoot(object)?.userData.click_through)?.object.name === 'Gift31_Bow'
  for (const { object } of hits) {
    if (bowInFront && isTreeCanopy(object)) continue
    if (object.userData.hybrid_role === 'shadow_catcher') continue
    const root = gameRoot(object)
    if (root?.userData.click_through) continue
    if (root?.userData.game_role === 'hidden_target') return { kind: 'target', root }
    if (object.userData.hybrid_role === 'occluder') return null
    if (dialLight?.root.getObjectById(object.id)) return { kind: 'clock', root: dialLight.root }
    const toy = interactiveRoot(object)
    if (toy?.userData.interactive === 'anim') return { kind: 'toy', root: toy, object }
    const globe = toy && globes.find(g => g.root === toy)
    if (globe) return { kind: 'globe', root: toy, globe }
    return { kind: 'blocked' }
  }
  return null
}

export default function FinderScene({ sceneSounds, onTreePlaying, catHeart, paws, checkGlass, onFound, onReady, onPaintedPress, onContact, onSecret, inRoom, holdRoom, hoverEnabled, links, canVisit, aurora, midnightUnlocked, inviteClock, onFinale, paintedAt, echo, frame }) {
  // the 4th argument reports download progress to the start screen (intro.jsx)
  const gltf = useLoader(SceneLoader, GLB_URL, undefined, reportProgress)
  // Animations exported from Blender (actions), e.g. "Salute" for the nutcracker; played when the target is found.
  const mixer = useMemo(() => new THREE.AnimationMixer(gltf.scene), [gltf])
  const { camera, targets } = useMemo(() => {
    closeOrnamentLoops(gltf.animations)
    const r = prepareScene(gltf.scene)
    prepareHybrid(gltf.scene)
    return r
  }, [gltf])
  // Invisible click areas (Blender: hit_proxy on a mesh, e.g. the disc inside the open star): never drawn, but
  // still caught by the raycast, so a click into the hole of a hollow toy counts.
  useMemo(() => gltf.scene.traverse((o) => {
    if (o.isMesh && o.userData.hit_proxy) o.material = new THREE.MeshBasicMaterial({ visible: false })
  }), [gltf])
  // Snow globes: click = shake (see snowGlobe.js)
  const globes = useMemo(() => setupSnowGlobes(gltf.scene), [gltf])
  // Toy train: its cars dissolve while they pass behind the painted tree (see train.js)
  const trains = useMemo(() => setupTrains(gltf.scene), [gltf])
  const trip = useMemo(() => createTrainTrip(gltf, mixer, globes, sceneSounds, onSecret),
    [gltf, mixer, globes, sceneSounds, onSecret])
  useLayoutEffect(() => {
    const hide = () => { if (document.hidden) trip?.cancel() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      trip?.dispose()
    }
  }, [trip])
  const notes = useMemo(() => createTreeNotes(gltf.scene, links), [gltf, links])
  const song = useMemo(() => createTreeSong(sceneSounds.bells, notes, onTreePlaying, onSecret),
    [sceneSounds, notes, onTreePlaying, onSecret])
  useLayoutEffect(() => () => notes.dispose(), [notes])
  const set = useThree((s) => s.set)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const gl = useThree((s) => s.gl)
  const scaledParts = useMemo(() => SCALE_HIDDEN_PARTS.map(name => gltf.scene.getObjectByName(name)).filter(Boolean), [gltf])
  // The stocking, train car and bowl hide these bodies until the first click.
  // For #8 only switch the group: train.js owns its individual meshes during the lap.
  const concealedBodies = useMemo(() => {
    const bodies = []
    for (const id of [4, 8, 10]) {
      const target = targets.find(t => t.userData.target_id === id)
      const body = target?.getObjectByName(`Elephant_${String(id).padStart(2, '0')}_Body`)
      if (body) bodies.push({ target, body, keepShadow: id === 10 })
    }
    return bodies
  }, [targets])
  const primeParts = useRef(true)
  useLayoutEffect(() => {
    // Let the first full render initialise the buffers and shadow programs, including after context loss.
    const prime = () => { primeParts.current = true }
    prime()
    gl.domElement.addEventListener('webglcontextrestored', prime)
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', prime)
      // The loader caches the scene across mounts.
      for (const part of scaledParts) part.visible = true
      for (const { body } of concealedBodies) body.visible = true
    }
  }, [gl, scaledParts, concealedBodies])
  const pops = useRef([])
  // Every moving toy can leave the pointer. Only some clips affect the shadow map.
  const clickActions = useRef(new Map())
  const lastShadowTime = useRef(-Infinity)
  const heldFrameValid = useRef(false)
  // Little burst of falling sparkles for toys tagged with sparkle (the red ball on the tree), see sparkle.js
  const sparkles = useMemo(() => setupSparkles(gltf.scene), [gltf])
  // Heart on the tree: every click sends out a glowing heart-shaped aura in the next garland colour (aura.js)
  const auras = useMemo(() => setupAuras(gltf.scene, camera), [gltf, camera])
  // Glass ornament on the tree: glossy room reflection + the nearest garland bulbs mirrored in it (ornament.js)
  const ornaments = useMemo(() => setupOrnaments(gltf.scene, gl, camera), [gltf, gl, camera])
  // Medallion with the white snowflake: every click lights the snowflake in the next garland colour (glowCycle.js).
  // Set up after ornaments: works on the cloned materials.
  const glows = useMemo(() => (ornaments, setupGlowCycles(gltf.scene)), [gltf, ornaments])
  // Candy cane on the tree: eaten bite by bite, then a new one drops from the branches (candy.js)
  const candies = useMemo(() => setupCandies(gltf.scene, sparkles), [gltf, sparkles])
  const remainingCrunchVariants = useRef([])
  const lastCrunchRate = useRef(1)
  // Red ball with the gold snowflake: a click frosts it over, then the frost melts (frost.js)
  const frosts = useMemo(() => setupFrost(gltf.scene), [gltf])
  // Ball with holly: the berries light up and run round like a tiny garland (berryLights.js)
  const berries = useMemo(() => setupBerryLights(gltf.scene), [gltf])
  const webTech = useMemo(() => setupWebTechGlow(gltf.scene), [gltf])
  // Golden pine cone: a band of golden light runs down it, golden pollen falls off (goldShimmer.js)
  const shimmers = useMemo(() => setupGoldShimmer(gltf.scene, camera), [gltf, camera])
  // Clock on the bookcase shelf: the hands show the computer's local time (clock.js)
  const clocks = useMemo(() => setupClocks(gltf.scene), [gltf])
  const dialLight = useMemo(() => setupClockDialLight(gltf.scene), [gltf])
  // Cat on the windowsill: sleeps in a loop (breathing, tail), a click wakes it up for a while (idleLoop.js)
  const idles = useMemo(() => setupIdleLoops(gltf.scene, mixer, gltf.animations), [gltf, mixer])
  const petting = useMemo(() => createCatPetting(gltf.scene, mixer, sceneSounds, catHeart), [gltf, mixer, sceneSounds, catHeart])
  const feeding = useMemo(() => createFeeding(gltf.scene, camera, gl.domElement, petting, onSecret),
    [gltf, camera, gl, petting, onSecret])
  useLayoutEffect(() => () => feeding?.dispose(), [feeding])
  const reactions = useMemo(() => links && createRoomInteractions(gltf.scene, mixer, links), [links, gltf, mixer])
  const toys = useMemo(() => createMidnightToys(gltf.scene, links, reactions), [gltf, links, reactions])
  const midnight = useMemo(() => createMidnight(sceneSounds.midnight, aurora, toys, onTreePlaying, onFinale),
    [sceneSounds, aurora, toys, onTreePlaying, onFinale])
  useEffect(() => {
    if (!inviteClock || !dialLight) return
    const timer = setTimeout(() => {
      if (!document.hidden && !midnight.active) dialLight.play(sceneSounds)
    }, links ? 760 : 0)
    return () => {
      clearTimeout(timer)
      sceneSounds.stop(3, .06)
    }
  }, [inviteClock, dialLight, midnight, sceneSounds, links])
  useLayoutEffect(() => () => toys.dispose(), [toys])
  useLayoutEffect(() => {
    if (!canVisit) return
    const stopInput = () => {
      echo.cancel()
      feeding?.cancel()
      if (midnight.active) {
        midnight.cancel()
        // A hidden tab may not get another animation frame to reset the dial.
        clocks.update()
        dialLight?.update()
      }
    }
    const cancel = () => { stopInput(); song.cancel() }
    const escape = e => { if (e.key === 'Escape') stopInput() }
    // Painted buttons bypass the 3D pick. The click includes keyboard activation.
    const stage = gl.domElement.closest('.stage')
    const paintedClick = e => {
      if (e.target.closest('[data-room-object]')) song.resetInput()
    }
    stage.addEventListener('click', paintedClick)
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancel)
    return () => {
      stage.removeEventListener('click', paintedClick)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', cancel)
      cancel()
    }
  }, [feeding, song, midnight, clocks, dialLight, canVisit, echo, gl])
  useLayoutEffect(() => links?.life.register('doll', reactions.restFeet), [links, reactions])
  useLayoutEffect(() => () => {
    if (!reactions) return
    reactions.dispose()
    lastShadowTime.current = -Infinity
  }, [reactions])
  const updateCatEyelids = useMemo(() => setupCatEyelids(gltf.scene), [gltf])
  // Found elephant: a light golden outline along its contour, follows it while it moves (foundGlow.js)
  const outlines = useMemo(() => setupFoundGlow(gltf.scene, camera, gl), [gltf, camera, gl])
  useLayoutEffect(() => {
    // Drop the mask's old WebGL handles before the first find resizes it in a new context.
    const releaseMask = () => outlines.rt.dispose()
    gl.domElement.addEventListener('webglcontextlost', releaseMask)
    return () => gl.domElement.removeEventListener('webglcontextlost', releaseMask)
  }, [gl, outlines])
  // Plant on the bookcase shelf: fireflies fly out of the leaves, circle round it and hide again (fireflies.js)
  const fireflies = useMemo(() => setupFireflies(gltf.scene), [gltf])
  // Candle jar on the table: a click blows it out, a curl of smoke, then it lights up again (candleBlow.js)
  const candles = useMemo(() => setupCandleBlow(gltf.scene), [gltf])
  // Red lantern on the mantel: rocks (clip LanternRock), the flame lags behind and flares, embers from the roof
  const lanterns = useMemo(() => setupLanternFlare(gltf.scene), [gltf])
  // Black lantern on the bookcase: the flame jumps out, sits on the roof, flies round and dives back (flameEscape.js)
  const flameWalks = useMemo(() => setupFlameEscape(gltf.scene, camera), [gltf, camera])

  // Use the camera from Blender as the R3F default camera (manual: R3F must not touch its aspect).
  useLayoutEffect(() => {
    if (!camera) return
    camera.manual = true
    set({ camera })
  }, [camera, set])

  useLayoutEffect(() => {
    if (camera) applyBlenderCamera(camera, size.width, size.height, frame)
  }, [camera, size.width, size.height, frame])

  // Keep the last composited canvas image. A new viewport or restored surface needs a fresh frame.
  useLayoutEffect(() => {
    if (!holdRoom) return
    const refresh = () => { heldFrameValid.current = false }
    refresh()
    gl.domElement.addEventListener('webglcontextrestored', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', refresh)
      document.removeEventListener('visibilitychange', refresh)
      lastShadowTime.current = -Infinity
    }
  }, [holdRoom, gl, frame, size.width, size.height, dpr])

  // The packed scene has its materials before their pixels arrive. Compile the scene
  // and outline then, but keep the scene detached until the textures and mask are ready.
  const [warm, setWarm] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const hover = useRef(null)
  useEffect(() => {
    if (!warm || !inRoom) return
    const tracker = hoverAvailable
      ? trackHover(gl, camera, gltf.scene, paintedAt, hits => pickRoomItem(hits, dialLight, globes), petting, checkGlass)
      : null
    hover.current = tracker
    return () => {
      tracker?.dispose()
      petting?.dispose()
      hover.current = null
    }
  }, [warm, inRoom, paintedAt, gl, camera, gltf, dialLight, globes, petting, checkGlass])
  useLayoutEffect(() => {
    if (!warm || !CACHE_ROOM_SHADOWS) return
    // Three renders point-light shadows before updating the root's light counts.
    // Prime the Fiber root after attachment so the first two frames use the same
    // shadow programs. An empty group only gathers lights, without drawing meshes.
    if (gltf.scene.parent) gl.compile(new THREE.Group(), camera, gltf.scene.parent)
    const previous = gl.shadowMap.autoUpdate
    const refresh = () => { lastShadowTime.current = -Infinity }
    gl.shadowMap.autoUpdate = false
    refresh()
    gl.domElement.addEventListener('webglcontextrestored', refresh)
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', refresh)
      gl.shadowMap.autoUpdate = previous
      gl.shadowMap.needsUpdate = true
    }
  }, [warm, gl, camera, gltf])
  useEffect(() => {
    let cancelled = false
    // Install after the individual toys have cloned and customized their materials.
    if (CACHE_ROOM_SHADOWS) skipUnusedShadowSampling(gltf.scene)
    const texs = new Set()
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [].concat(o.material)) {
        for (const k of Object.keys(m)) if (m[k]?.isTexture) texs.add(m[k])
      }
    })
    const n = texs.size + 1
    const report = (k) => window.dispatchEvent(new CustomEvent('finder:progress', { detail: { stage: 'warm', k, n } }))
    const compile = async () => {
      if (!gl.compileAsync) return false
      try {
        await Promise.all([compileRoom(gl, gltf.scene, camera, () => cancelled), outlines.compileMask()])
        return true
      } catch (error) {
        console.warn('Scene compilation failed', error)
        return false
      }
    }
    let uploadFrame
    const upload = (streaming) => {
      const end = performance.now() + (streaming ? 6 : 24)
      for (const texture of texs) {
        // The streaming loader creates empty Texture objects before the pixels arrive.
        if (streaming && (!texture.image || !texture.version || texture.isRenderTargetTexture)) continue
        gl.initTexture(texture)
        texs.delete(texture)
        if (performance.now() >= end) break
      }
      if (!streaming) report(n - 1 - texs.size)
    }
    const uploadAvailable = () => {
      if (cancelled) return
      try { upload(true) }
      catch (error) { setLoadError(error); cancelled = true; return }
      if (texs.size) uploadFrame = requestAnimationFrame(uploadAvailable)
    }
    const warmUp = async () => {
      // Both loaders have the materials now. Overlap compilation with texture
      // uploads even when the GLB was decoded in full (Vite and stream fallback).
      const compilation = compile()
      if (gltf.imagesReady) {
        // Keep the final imagesReady barrier, including download and decode failures.
        uploadFrame = requestAnimationFrame(uploadAvailable)
        try { await gltf.imagesReady }
        finally { cancelAnimationFrame(uploadFrame) }
      }
      while (texs.size) {
        if (cancelled) return
        upload(false)
        if (texs.size) await new Promise(resolve => setTimeout(resolve, 0))
      }
      if (cancelled) return
      const compiled = await compilation
      if (cancelled) return
      if (compiled) {
        try { outlines.warmMask() }
        catch (error) { console.warn('Mask warm-up failed', error) }
      }
      report(n)
      setWarm(true)
    }
    const timer = setTimeout(() => warmUp().catch(error => {
      if (!cancelled) setLoadError(error)
    }), 0)
    return () => { cancelled = true; clearTimeout(timer); cancelAnimationFrame(uploadFrame) }
  }, [gltf, gl, camera, outlines])

  useEffect(() => {
    if (!warm) return
    onReady?.({ scene: gltf.scene, camera, targets, gl, mixer, animations: gltf.animations })
  }, [warm, gltf, camera, targets, gl, mixer, onReady])

  // Found elephants also flare up with a warm golden glow for a moment (on top of their own animation).
  // Materials are changed in place and restored (cloning would break modules holding them, e.g. train.js).
  const glowFound = (target) => {
    const mats = new Set()
    target.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [].concat(o.material)) {
        if (m?.emissive && !m.transparent && !m.userData.__foundGlow) mats.add(m)
      }
    })
    for (const m of mats) m.userData.__foundGlow = { color: m.emissive.clone(), I: m.emissiveIntensity }
    founds.current.push({ mats: [...mats], t: 0 })
  }
  const founds = useRef([])

  const playClickClip = (clip, root, musical = false) => {
    const action = mixer.clipAction(clip)
    action.setLoop(THREE.LoopOnce, 1)
    action.clampWhenFinished = true
    action.reset().play()
    clickActions.current.set(action, CACHE_ROOM_SHADOWS && needsShadowUpdates(gltf.scene, root, clip))
    // Keep the deer's hooves and just the sparkle of the star's much higher bell.
    sceneSounds.playClip(clip.name, musical ? (clip.name === 'Star22Pulse' ? 0.025 : 0.15) : undefined)
    return action
  }

  const markFound = (target, at) => {
    if (target.userData.found) return
    target.userData.found = true
    // The very first outline and screen bounds must include the emerging elephant.
    const concealed = concealedBodies.find(entry => entry.target === target)
    if (concealed) concealed.body.visible = true
    // 25.11 (author): no golden flare of the whole elephant any more - a light outline instead (below)
    // anim_on_found may list several clips ("BoatRock,Elephant03Rise"): one Blender action per animated object.
    const names = String(target.userData.anim_on_found ?? '').split(',').map((n) => n.trim()).filter(Boolean)
    const clips = names.map((n) => THREE.AnimationClip.findByName(gltf.animations, n)).filter(Boolean)
    if (clips.length) {
      // Own animation (e.g. the nutcracker's salute): play once and keep the last pose, no highlight.
      for (const clip of clips) playClickClip(clip, target)
    } else {
      // Placeholder for elephants without their own animation: warm tint + small "pop".
      target.traverse((o) => {
        if (!o.isMesh) return
        o.material = o.material.clone() // materials are shared between elephants
        o.material.emissive = FOUND_GLOW
        o.material.emissiveIntensity = 0.6
      })
      pops.current.push({ obj: target, t: 0, base: target.scale.clone() })
    }
    // how long the elephant's own show lasts: the card waits for it (App.jsx)
    const showTime = clips.length ? Math.max(...clips.map((c) => c.duration)) : 0.45
    outlines.start(target, showTime + 1.3)
    if (inRoom) reactions?.respond(target)
    onFound?.(target, at && { ...at, box: outlines.screenBox(target) }, showTime)
  }

  // Decor with interactive = "anim": the first click plays the clips listed in anim_on_click once and keeps the
  // last pose (the teddy opens its cloak: shape keys of Teddy_Cloak + a little bounce of the bear).
  // With anim_repeat (gingerbread man on the tree: a twirl on its thread) every click replays the clips, but only
  // after the previous run has finished; such clips must end in the pose they start from.
  const playOnce = (toy, musical) => {
    if ((toy === feeding?.plate && feeding.busy) || (toy === petting?.root && petting.feeding)) return 'repeat'
    if (toy.userData.candy) {
      if (!candies.bite(toy)) return 'repeat'
      const remaining = remainingCrunchVariants.current
      if (!remaining.length) remaining.push(...CANDY_CRUNCH_VARIANTS)
      const choices = remaining.filter(v => v.rate !== lastCrunchRate.current)
      const variant = choices[Math.floor(Math.random() * choices.length)]
      remaining.splice(remaining.indexOf(variant), 1)
      lastCrunchRate.current = variant.rate
      sceneSounds.play('candy-crunch.mp3', { rate: variant.rate, volume: CANDY_CRUNCH_VOLUME * variant.gain })
    }
    if (toy.userData.aura) {
      auras.pulse(toy) // every click, even while the sway is still playing
      if (toy.name === HEART_ROOT) sceneSounds.play('heart-double-beat.mp3')
      if (toy.name === OUTLINE_STAR_ROOT) sceneSounds.play('star-brass-bell.mp3')
    }
    if (toy.userData.glow_cycle) {
      glows.pulse(toy) // every click: next colour
      if (toy.name === SNOWFLAKE_ROOT) sceneSounds.play('snowflake-ice.mp3')
      if (toy.name === 'Tree_Ball19_Hang') sceneSounds.play(52)
      if (toy.name === 'Tree_FlakeToy_Hang') sceneSounds.play(53)
    }
    const busy = toy.userData.anim_repeat
      ? toy.userData.__actions?.some((a) => a.isRunning())
      : toy.userData.played
    if (busy) {
      // These effects have already responded even if the swing can't restart.
      return toy.userData.aura || toy.userData.glow_cycle || toy.userData.candy ? 'hit' : 'repeat'
    }
    toy.userData.played = true
    toy.userData.__actions = []
    if (toy.userData.sparkle) sparkles.burst(toy)
    if (toy.userData.frost && frosts.pulse(toy)) sceneSounds.play('frost-crackle.mp3')
    if (toy.userData.berry_lights) {
      const shouldSway = berries.pulse(toy)
      sceneSounds.play('holly-bells.mp3')
      if (!shouldSway) return 'hit'
    }
    if (toy.userData.webtech_glow && webTech) {
      const effect = webTech.pulse()
      if (effect === 'busy') return 'repeat'
      sceneSounds.play('web-tech-glass.mp3')
      if (effect === 'light') return 'hit'
    }
    if (toy.userData.gold_shimmer) {
      shimmers.pulse(toy)
      sceneSounds.play('pinecone-rustle.mp3')
    }
    if (toy.userData.fireflies && fireflies.pulse(toy)) sceneSounds.play(26)
    if (toy.userData.candle_blow) {
      if (!candles.pulse(toy)) return 'repeat'
      sceneSounds.play(17)
      if (inRoom && links) links.candle = toy.userData.__candleItem
    }
    if (toy.userData.lantern_flare) lanterns.pulse(toy)
    if (toy.userData.flame_escape && flameWalks.pulse(toy)) {
      sceneSounds.play(24)
      if (inRoom) links?.watchFlame?.(toy.userData.__flameEscItem)
    }
    const names = String(toy.userData.anim_on_click ?? '').split(',').map((n) => n.trim()).filter(Boolean)
    for (const n of names) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, n)
      if (!clip) continue
      toy.userData.__actions.push(playClickClip(clip, toy, musical))
      if (clip.name === 'GingerTwirl') sceneSounds.play('gingerbread-thread.mp3')
    }
    if (toy.userData.anim_idle) idles.onPlay(toy)
    if (toy.name === 'Window_Cat40_Root') {
      sceneSounds.play('cat_meow.mp3')
      if (paws) {
        sceneSounds.stop(HIGH_FIVE_SOUND)
        sceneSounds.preload(HIGH_FIVE_SOUND)
        paws.begin(performance.now() / 1000)
      }
    }
    return 'hit'
  }

  useFrame((state, dt) => {
    if (!warm) return
    const visit = inRoom && links?.birdVisit
    const watching = petting?.update(dt, visit && !document.hidden ? birdLook(visit, performance.now()) : 0)
    const travelling = trip?.update(dt, canVisit, !links)
    const midnightTime = midnight.active ? midnight.update(performance.now() / 1000) : null
    mixer.update(dt)
    // Flowers open independently. The candy stays visible after the elephant is found.
    for (const part of scaledParts) part.visible = primeParts.current || !atHiddenScale(part.scale)
    // Include the frame on which a one-shot reaches its final pose, also when several clips overlap.
    const clipsMoved = watching || clickActions.current.size > 0 || reactions?.moving
    let casterMoved = travelling || pops.current.length > 0
    if (feeding?.update()) casterMoved = true
    if (reactions?.update()) casterMoved = true
    for (const [action, casts] of clickActions.current) {
      if (casts) casterMoved = true
      if (!action.isRunning()) clickActions.current.delete(action)
    }
    updateCatEyelids()
    idles.update()
    trains.update()
    if (canVisit) song.update(performance.now() / 1000)
    ornaments.update(links, aurora, echo)
    sparkles.update(dt)
    auras.update(dt)
    glows.update(dt)
    if (candies.update(dt)) casterMoved = true
    frosts.update(dt)
    berries.update(dt)
    webTech?.update(dt)
    shimmers.update(dt)
    clocks.update(midnightTime, !links)
    dialLight?.update(midnightTime, !links, midnightUnlocked && canVisit && hover.current?.current === dialLight.root)
    // Candle flicker: a few incommensurate sines = soft, never-repeating breathing of the light and its halo.
    const t = state.clock.elapsedTime
    for (const g of globes) {
      if (g.update(dt, t)) casterMoved = true
    }
    for (const [i, f] of (gltf.scene.userData.__flicker ?? []).entries()) {
      if (f.kind === 'window') {
        // toy house windows: very slow, smooth light-up / fade-out, each window in its own turn
        const u = (t / f.period + f.phase) % 1
        const ease = (a, b, x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (x - a) / (b - a))))
        const I = ease(0, 0.3, u) * (1 - ease(0.55, 0.85, u))
        f.obj.material.emissiveIntensity = f.base * I
        if (f.sprite) f.sprite.material.opacity = 0.55 * I
        continue
      }
      const k = 1 + 0.07 * Math.sin(t * 11.3 + i) + 0.05 * Math.sin(t * 23.7 + 2 * i) + 0.04 * Math.sin(t * 4.1 + 3 * i)
      if (f.kind === 'light') f.obj.intensity = f.base * k
      else if (f.kind === 'glass') f.obj.material.emissiveIntensity = f.base * k
      else if (f.kind === 'flame') {
        // the flame's origin sits on the wick: it stretches, narrows and sways from there
        const a = (k - 1) / 0.16
        f.obj.scale.set(f.base.x * (1 - 0.06 * a), f.base.y * (1 + 0.14 * a), f.base.z * (1 - 0.06 * a))
        f.obj.rotation.z = 0.05 * Math.sin(t * 3.3 + i) + 0.025 * Math.sin(t * 7.9)
        f.obj.rotation.x = 0.04 * Math.sin(t * 2.7 + 2 * i)
      } else f.obj.material.opacity = f.base * k
    }
    candles.update(dt, links?.fish) // after the flicker loop: scales what it has just set
    fireflies.update(dt, links) // the returning light uses the candle's exact wick and clock
    lanterns.update(dt, links) // same: adds the lean and the flare on top of the flicker
    flameWalks.update(dt) // same: moves the flame, the light and the halo, dims the empty lantern
    // golden flare of a just-found elephant: up in 0.15 s, fades over ~1.5 s, then the material is restored
    founds.current = founds.current.filter((f) => {
      f.t += dt
      const I = f.t < 0.15 ? f.t / 0.15 : Math.exp(-(f.t - 0.15) / 0.5)
      const done = f.t > 2.2
      for (const m of f.mats) {
        const b = m.userData.__foundGlow
        if (!b) continue
        if (done) { m.emissive.copy(b.color); m.emissiveIntensity = b.I; delete m.userData.__foundGlow; continue }
        // gold of ~0.45 on top of the own emissive (under AgX more would wash the elephant out to cream)
        const Ie = b.I > 0 ? b.I : 1
        m.emissiveIntensity = Ie
        m.emissive.copy(b.color).lerp(GOLD_TMP.copy(FOUND_GLOW).multiplyScalar(0.45 / Ie), Math.min(1, I))
      }
      return !done
    })
    // Small "pop" for elephants without their own animation (placeholder).
    pops.current = pops.current.filter((p) => {
      p.t += dt
      const k = 1 + 0.35 * Math.sin(Math.min(p.t / 0.45, 1) * Math.PI)
      p.obj.scale.copy(p.base).multiplyScalar(k)
      return p.t < 0.45
    })
    hover.current?.update(dt, clipsMoved || casterMoved, hoverEnabled, canVisit ? trip : null)
    outlines.update(dt) // last: draws its mask with every animation of this frame applied
    // Positive priority takes over the draw from Fiber only during inspection. Keep the
    // clock and simulations running, and draw one final frame after the last effect ends.
    if (holdRoom) {
      const moving = clipsMoved || casterMoved || founds.current.length > 0 || outlines.effects.length > 0
      if (!moving && heldFrameValid.current) return
      heldFrameValid.current = !moving
    }
    if (warm && CACHE_ROOM_SHADOWS && (casterMoved || t - lastShadowTime.current >= IDLE_SHADOW_INTERVAL)) {
      gl.shadowMap.needsUpdate = true
      lastShadowTime.current = t
    }
    // #10 contributes to the shadow under the bowl even while fully inside it.
    const refreshShadows = gl.shadowMap.enabled && (gl.shadowMap.autoUpdate || gl.shadowMap.needsUpdate)
    for (const { target, body, keepShadow } of concealedBodies) {
      if (!target.userData.found) body.visible = primeParts.current || (keepShadow && refreshShadows)
    }
    primeParts.current = false
    if (holdRoom) gl.render(state.scene, state.camera)
  }, holdRoom ? 1 : 0)

  // First hit decides; transparent containers (glass bauble, snow globe, candle jar) let the click through.
  const handlePointerDown = (e) => {
    e.stopPropagation()
    if (e.nativeEvent.button !== 0) return
    if (params.debug) console.log('click hits:', e.intersections.map((h) => h.object.name).join(', '))
    const item = pickRoomItem(e.intersections, dialLight, globes)
    const event = e.nativeEvent
    if (item) echo.cancel()
    // The second E counts even while the red star is still swinging.
    const musical = canVisit && !midnight.active && song.press(item?.root?.name, performance.now() / 1000)
    if (!item) return onPaintedPress(event)
    if (item.kind === 'target') {
      onContact?.(event, item.root.userData.found ? 'repeat' : 'found')
      if (!item.root.userData.found) markFound(item.root, { x: event.clientX, y: event.clientY })
      else if (canVisit && item.root === trip?.root) trip.start(!links)
    } else {
      let response = 'hit'
      if (item.kind === 'clock') {
        if (canVisit && midnightUnlocked) {
          if (midnight.active) response = 'repeat'
          else {
            song.cancel()
            sceneSounds.stop(3)
            if (midnight.play(performance.now() / 1000)) onSecret?.('midnight')
          }
        } else dialLight.play(sceneSounds)
      } else if (item.kind === 'toy') {
        reactions?.cancel(item.root)
        if (canVisit && item.root === feeding?.plate && !feeding.busy && petting.canFeed &&
            (item.object === feeding.fish || event.pointerType === 'touch') && event.isPrimary &&
            !item.root.userData.__actions?.some(action => action.isRunning())) {
          // Claim the press and give immediate mitten feedback. Only a tap
          // should play the two jumps and the accompanying candle reaction.
          onContact?.(event, 'hit')
          feeding.begin(event, !links, () => {
            if (playOnce(item.root) === 'hit') reactions?.respond(item.root)
          })
          return
        }
        response = playOnce(item.root, musical)
        if (inRoom && response === 'hit') reactions?.respond(item.root)
      } else if (item.kind === 'globe') {
        item.globe.shake()
        sceneSounds.play(16)
      } else response = 'miss'
      onContact?.(event, response)
    }
  }

  if (loadError) throw loadError
  return warm ? <primitive object={gltf.scene} onPointerDown={handlePointerDown} /> : null
}

// Only skip per-frame updates for a non-casting toy whose clip stays inside it.
// The train switches castShadow as its cars fade behind the tree.
function needsShadowUpdates(scene, root, clip) {
  if (root.userData.train_fade_y || root.getObjectByProperty('castShadow', true)) return true
  // The mixer binds against the whole scene. Bones and external tracks can move other meshes.
  return clip.tracks.some((track) => {
    const { nodeName, objectName } = THREE.PropertyBinding.parseTrackName(track.name)
    if (!nodeName || objectName) return true
    const node = THREE.PropertyBinding.findNode(scene, nodeName)
    return !node || node.isBone || !root.getObjectById(node.id)
  })
}

// Only the painted room receives shadows. Three still compiles the full point-light
// shadow filter for each lit material, even when receiveShadow is always false.
// Keep casting and the room's ShadowMaterial intact, including shared receivers.
const simplified = new WeakSet()
function skipUnusedShadowSampling(scene) {
  const candidates = new Set()
  const receivers = new Set()
  scene.traverse((object) => {
    for (const material of [].concat(object.material)) {
      if (!material?.isMeshStandardMaterial) continue
      if (object.receiveShadow) receivers.add(material)
      else candidates.add(material)
    }
  })
  for (const material of candidates) {
    if (receivers.has(material) || simplified.has(material)) continue
    const compile = material.onBeforeCompile
    const key = material.customProgramCacheKey()
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      shader.shadowMapEnabled = false
    }
    material.customProgramCacheKey = () => key + '-no-receive'
    simplified.add(material)
  }
}
