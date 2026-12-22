import { Suspense, useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { preload } from 'react-dom'
import * as THREE from 'three'
import { Canvas, events as fiberEvents, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import FinderScene from './FinderScene.jsx'
import { params } from './sceneSetup.js'
import { startRenderProbe } from './renderQuality.js'
import { buildReport } from './debugReport.js'
import { toggleFullscreen, useFrameLayout } from './frameLayout.js'
import WindowSnow, { snowEnabled } from './windowSnow.jsx'
import WindowFrost from './WindowFrost.jsx'
import { paintCatHeart } from './windowCat.js'
import WindowAurora from './WindowAurora.jsx'
import TreeLights from './treeLights.jsx'
import { createGarlandEcho } from './garlandEcho.js'
import FireplaceFire, { fireEnabled } from './fireplaceFire.jsx'
import RewardCard from './rewardCard.jsx'
import { canMeetMidnight } from './midnight.js'
import MidnightWish from './MidnightWish.jsx'
import postcardButton from './postcard-button.webp'
import pairsButton from './pairs-button.webp'
import FoundFx from './foundFx.jsx'
import Intro, { introEnabled } from './intro.jsx'
import BullfinchPicture from './BullfinchPicture.jsx'
import CottagePicture from './CottagePicture.jsx'
import BookcaseSurprises from './BookcaseSurprises.jsx'
import FoxTraveler from './FoxTraveler.jsx'
import GoldCabinet from './GoldCabinet.jsx'
import { createFoxJourney } from './foxJourney.js'
import { acceptsKey } from './secretShelf.js'
import { discover, startJournal } from './secretJournal.js'
import { SecretsButton, SecretsDialog } from './SecretsDialog.jsx'
import MedalNotices from './MedalNotices.jsx'
import SecretEffectsWarmup from './SecretEffectsWarmup.jsx'
import FoundPanel from './foundPanel.jsx'
import './fontTest.js' // test: one font for all live text (?font=off = original fonts, Shift+F = next)
import { pressMitten, roomPointer, showFoundStitch } from './mittenCursor.js'
import ClickComparison, { compareClicks, useClickMode } from './ClickComparison.jsx'
import { CARDS, goldCard, CardEffectsWarmup, CardReveal, CardViewer } from './cards.jsx'
import { createSceneSounds } from './sceneSounds.js'
import { createCardMusic } from './cardMusic.js'

const MUSIC_TRACKS = [
  'music/aaron-kenny-christmas-village.mp3',
  'music/jingle-punks-deck-the-halls-instrumental.mp3',
]
const MUSIC_VOLUME = 0.25
const rewardParam = new URLSearchParams(window.location.search).get('reward')
const PREVIEW_FINALE = rewardParam === 'finale'
const PREVIEW_PAIRS = rewardParam === '2' || PREVIEW_FINALE
const PREVIEW_REWARD = rewardParam === '1' || PREVIEW_PAIRS

// With post-processing the tone mapping runs as the last effect (after bloom), not in the renderer.
const POST_TONE_MAPPINGS = {
  agx: ToneMappingMode.AGX,
  neutral: ToneMappingMode.NEUTRAL,
  aces: ToneMappingMode.ACES_FILMIC,
  none: ToneMappingMode.LINEAR,
}

const TONE_MAPPINGS = {
  agx: THREE.AgXToneMapping, // Blender's default view transform
  neutral: THREE.NeutralToneMapping,
  aces: THREE.ACESFilmicToneMapping,
  none: THREE.NoToneMapping,
}

// A small initial window may not need a limit until it is expanded later.
function RenderQualityProbe({ onLimit, ready }) {
  const gl = useThree(state => state.gl)
  const { width, height } = useThree(state => state.size)
  const dpr = useThree(state => state.viewport.dpr)
  const measured = useRef(false)
  useEffect(() => {
    if (measured.current || width * dpr <= 1920) return
    const measure = () => startRenderProbe(gl.getContext(), limit => {
      measured.current = true
      onLimit(limit)
    })
    if (!ready) return measure()
    // Let Fiber resize its drawing buffer and wait for a drag to settle.
    let cancel
    const timer = setTimeout(() => { cancel = measure() }, 150)
    return () => { clearTimeout(timer); cancel?.() }
  }, [gl, width, height, dpr, ready, onLimit])
  return null
}

function roomEvents(store) {
  // Hits and misses are settled on pointerdown. Skip repeat 3D picks while
  // keeping native events available to the hover tracker and UI.
  const manager = fiberEvents(store)
  const { onPointerUp, onClick, onDoubleClick, ...handlers } = manager.handlers
  return { ...manager, handlers }
}

export default function App() {
  const [sceneSounds] = useState(createSceneSounds)
  useEffect(() => {
    sceneSounds.prepare()
    const gestures = ['pointerdown', 'click', 'keydown']
    for (const event of gestures) window.addEventListener(event, sceneSounds.unlock, true)
    return () => {
      for (const event of gestures) window.removeEventListener(event, sceneSounds.unlock, true)
      sceneSounds.dispose()
    }
  }, [sceneSounds])
  const music = useRef(null)
  const [postcardPlaying, setPostcardPlaying] = useState(false)
  const [treePlaying, setTreePlaying] = useState(false)
  const [finale, setFinale] = useState('idle')
  const [seen, setSeen] = useState({ first: false, second: false })
  const [tower, setTower] = useState(null)
  const seePostcard = useCallback(second => {
    const side = second ? 'second' : 'first'
    setSeen(prev => prev[side] ? prev : { ...prev, [side]: true })
  }, [])
  const [journal, record] = useReducer(discover, undefined, startJournal)
  const [journalOpen, setJournalOpen] = useState(false)
  const [readCount, setReadCount] = useState(0)
  const journalButton = useRef(null)
  const onSecret = useCallback(id => {
    if (PREVIEW_FINALE && id === 'midnight') return
    record(id)
  }, [])
  useEffect(() => {
    // Drop the old persistent collection. Medals now last as long as the elephant cards.
    try { localStorage.removeItem('finder.discoveries.v1') } catch { /* Storage may be blocked. */ }
  }, [])
  const [echo] = useState(() => createGarlandEcho(sceneSounds.bells, setTreePlaying, Math.random, onSecret))
  const garland = useRef(null)
  const controlClick = useRef(null)
  function playControlClick() {
    const sound = controlClick.current
    sound.currentTime = 0
    sound.play().catch(error => {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn('Button click:', error)
    })
  }
  const [musicMuted, setMusicMuted] = useState(() => {
    try { return localStorage.getItem('finder.musicMuted') === 'true' }
    catch { return false }
  })
  const musicAction = musicMuted ? 'Включить фоновую музыку' : 'Выключить фоновую музыку'
  function toggleMusic() {
    playControlClick()
    const muted = !musicMuted
    setMusicMuted(muted)
    try { localStorage.setItem('finder.musicMuted', String(muted)) }
    catch { /* The toggle still works when storage is unavailable. */ }
  }
  const [track, setTrack] = useState(0)
  const background = useRef(null)
  const catHeart = useRef(null)
  useLayoutEffect(() => paintCatHeart(catHeart.current), [])
  const checkGlass = useRef(null)
  const books = useRef(null)
  const [fox] = useState(createFoxJourney)
  const [openedAt, setOpenedAt] = useState(null)
  useEffect(() => { music.current.volume = MUSIC_VOLUME }, [])
  const [inviting, setInviting] = useState(false)
  useEffect(() => {
    const audio = music.current
    const from = audio.volume
    const to = postcardPlaying || treePlaying ? MUSIC_VOLUME * 0.18 : inviting ? MUSIC_VOLUME * 0.42 : MUSIC_VOLUME
    if (from === to) return
    const start = performance.now()
    const duration = postcardPlaying || treePlaying ? 240 : 650
    let frame
    function fade(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration))
      audio.volume = from + (to - from) * t
      if (t < 1) frame = requestAnimationFrame(fade)
    }
    frame = requestAnimationFrame(fade)
    return () => cancelAnimationFrame(frame)
  }, [postcardPlaying, treePlaying, inviting])
  const playMusic = useCallback(() => {
    const audio = music.current
    if (!audio || !audio.paused) return
    audio.play().catch(error => {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') console.warn(error)
    })
  }, [])
  useEffect(() => {
    playMusic()
  }, [playMusic, track])
  useEffect(() => {
    window.addEventListener('click', playMusic, true)
    window.addEventListener('keydown', playMusic, true)
    return () => {
      window.removeEventListener('click', playMusic, true)
      window.removeEventListener('keydown', playMusic, true)
    }
  }, [playMusic])
  const [ready, setReady] = useState(null)
  const [found, setFound] = useState([])
  const [report, setReport] = useState(null)
  const [showRef, setShowRef] = useState(false)

  const onReady = useCallback((r) => {
    setReady(r)
    window.__finder = r // for poking around in the browser console
  }, [])
  // found an elephant: celebration at the click point + spark into the counter (foundFx.jsx)
  const fx = useRef(null)
  const totalRef = useRef(0)
  const foundCount = useRef(0) // finds so far (each elephant is found only once: FinderScene checks found)
  const [lastFound, setLastFound] = useState(null) // { id } of the latest find: the drawer comes up and lights it
  const [waitingCards, setWaitingCards] = useState([]) // IDs waiting for their elephant's animation
  const cardWait = waitingCards.length
  const [cardsToReveal, setCardsToReveal] = useState([])
  const [viewCard, setViewCard] = useState(null) // an album card or the secret card
  const viewingGold = viewCard === goldCard
  // Keep the entire queue pending until the viewer closes, including the first card.
  const reveal = viewCard ? null : cardsToReveal[0]
  const [cardMusic] = useState(createCardMusic)
  useEffect(() => {
    // Unlock the instrument on a gesture, before the elephant finishes its animation.
    window.addEventListener('click', cardMusic.prepare, { once: true, capture: true })
    window.addEventListener('keydown', cardMusic.prepare, { once: true, capture: true })
    return () => {
      window.removeEventListener('click', cardMusic.prepare, true)
      window.removeEventListener('keydown', cardMusic.prepare, true)
      cardMusic.dispose()
    }
  }, [cardMusic])
  const playCardReveal = useCallback(() => cardMusic.play('reveal'), [cardMusic])
  const finishCardReveal = useCallback(() => setCardsToReveal(queue => queue.slice(1)), [])
  const onFound = useCallback((t, at, showTime = 0) => {
    const id = t.userData.target_id
    showFoundStitch()
    // the card comes only after the elephant's own animation has played to the end (+ a short pause)
    if (CARDS[id]) {
      preload(CARDS[id].src, { as: 'image' })
      preload(CARDS[id].thumb, { as: 'image', fetchPriority: 'low' })
      cardMusic.onFind()
      setWaitingCards(ids => [...ids, id])
      setTimeout(() => {
        setWaitingCards(ids => ids.filter(waiting => waiting !== id))
        setCardsToReveal(queue => [...queue, { id, at }])
      }, Math.max(700, showTime * 1000 + 450))
    }
    else setLastFound({ id })
    // the burst is started outside the state updater: React StrictMode runs updaters twice (two bursts in dev)
    foundCount.current += 1
    const n = foundCount.current
    setFound((f) => [...f, t.userData.target_id])
    if (at) setTimeout(() => fx.current?.burst(at.x, at.y, n, totalRef.current, at.box), 0)
  }, [cardMusic])
  // Preview either postcard without crediting a win to the secret shelf.
  const [reward, setReward] = useState(false)
  const [pairsWon, setPairsWon] = useState(false)
  const [pairsEntry, setPairsEntry] = useState(null)
  const playingPairs = reward && pairsEntry !== null
  const panelLayer = useRef(null)
  useLayoutEffect(() => {
    const layer = panelLayer.current
    if (!playingPairs || !layer) return
    // The opaque board covers the drawer. Let the board paint first, then
    // rasterize the resized drawer underneath it while the game is still open.
    let timer
    function restore() {
      layer.style.visibility = ''
    }
    function onResize() {
      layer.style.visibility = 'hidden'
      clearTimeout(timer)
      timer = setTimeout(restore, 60)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      clearTimeout(timer)
      restore()
    }
  }, [playingPairs])
  const [started, setStarted] = useState(false) // start screen passed (intro.jsx)
  const { mode, setMode, tactile, hover, links, paws: catPaws, living } = useClickMode(onSecret)
  const inspecting = !!viewCard || reward || journalOpen
  const inRoom = !!ready && started && !reveal && !inspecting
  const paws = snowEnabled && inRoom && !cardWait ? catPaws : null
  const [sky] = useState(() => ({ play: null, level: 0, time: 0 }))
  const canVisit = living && inRoom && !cardWait
  const aurora = canVisit ? sky : null
  // FinderScene keeps drawing until clips and outlines finish. Resume the
  // room as soon as the card is dismissed, before it flies into the drawer.
  const readingCard = !!reveal && lastFound?.id !== reveal.id
  const holdRoom = !!ready && started && (inspecting || readingCard) && !cardWait && !params.bloom
  useEffect(() => {
    if (inRoom && !cardWait && !treePlaying) return links?.life.listen()
  }, [links, inRoom, cardWait, treePlaying])
  const feedback = tactile && inRoom
  const paintedAt = useCallback((x, y) => garland.current?.bulbAt(x, y) ?? books.current?.rowAt(x, y)?.row, [])

  // Fiber handles a mesh on the canvas container before React bubbles the
  // same native event to the stage. Only unclaimed presses reach the painting.
  const handled = useRef(new WeakSet())
  const contact = useCallback((event, kind) => {
    if (!feedback || event.button !== 0 || handled.current.has(event)) return
    handled.current.add(event)
    pressMitten(event, kind)
  }, [feedback])
  const pressPainting = useCallback(event => {
    if (event.button !== 0 || event.isPrimary === false || handled.current.has(event)) return
    const bulb = garland.current?.bulbAt(event.clientX, event.clientY, event.pointerType === 'touch')
    if (bulb != null) {
      echo.press(bulb, performance.now() / 1000)
      contact(event, 'bell')
      return
    }
    const response = books.current?.press(event)
    if (response) echo.cancel()
    contact(event, response ?? 'miss')
  }, [contact, echo])
  function pressStage(e) {
    const event = e.nativeEvent
    if (!roomPointer(event) || handled.current.has(event)) return
    // The painted buttons still activate on click (including keyboard input).
    const button = event.target.closest('[data-room-object]')
    if (button) {
      echo.cancel()
      contact(event, button.getAttribute('aria-disabled') === 'true' ? 'repeat' : 'hit')
    } else pressPainting(event)
  }
  const [rewardSeen, setRewardSeen] = useState(false)
  // The two controls only appear after the first postcard. Fetch their
  // pre-rendered icons under the dialog so returning to the room is immediate.
  if (reward && !rewardSeen) {
    preload(postcardButton, { as: 'image', fetchPriority: 'low' })
    preload(pairsButton, { as: 'image', fetchPriority: 'low' })
  }
  function openPairs(event) {
    setPairsEntry(event.detail === 0 ? 'keyboard' : 'pointer')
    setRewardSeen(true)
    setReward(true)
  }
  const closeReward = useCallback(() => { setReward(false); setRewardSeen(true) }, [])
  const closePairs = useCallback((destination, won) => {
    if (won) setPairsWon(true)
    setPairsEntry(null)
    if (destination === 'room') closeReward()
  }, [closeReward])

  useEffect(() => {
    if (!ready || !params.debug) return
    const id = setTimeout(() => setReport(buildReport(ready)), 500) // after a few frames, so gl.info is filled
    return () => clearTimeout(id)
  }, [ready])

  useEffect(() => {
    // The postcards and the board can move focus after the initiating tap.
    // Keep focus for navigation, but only draw a ring for keyboard input.
    const root = document.getElementById('root')
    const pointer = () => root.removeAttribute('data-keyboard')
    const key = (e) => {
      if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === 'Enter' || e.key === ' ') {
        root.toggleAttribute('data-keyboard', true)
      }
      const k = e.key.toLowerCase()
      if (k === 'f' || k === 'а') toggleFullscreen() // F (or the same key in the Russian layout)
      if (params.debug && (k === 'r' || k === 'к')) setShowRef((v) => !v)
    }
    window.addEventListener('pointerdown', pointer, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', pointer, true)
      window.removeEventListener('keydown', key)
    }
  }, [])

  const [isFull, setIsFull] = useState(!!document.fullscreenElement)
  const fullscreenAction = isFull ? 'Вернуться в окно' : 'На весь экран'
  function handleFullscreenClick() {
    toggleFullscreen()
    playControlClick()
  }
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const BG = 'bg_room_bullfinch.webp'
  // Only the matching board is opaque. Both postcards still show the room.
  const setCanvasSize = useRef(null)
  const restoreCanvas = useCallback(({ vw, vh }) => {
    // Fiber's ResizeObserver runs after the first frame back. Resize the
    // centered canvas with the painting so the camera never uses stale bounds.
    setCanvasSize.current?.(vw, vh, (window.innerHeight - vh) / 2, (window.innerWidth - vw) / 2)
  }, [])
  const frame = useFrameLayout(16 / 9, params.maxBottomCrop, playingPairs, restoreCanvas)
  const [renderWidth, setRenderWidth] = useState(params.renderWidth)
  const maxDpr = Math.min(2, renderWidth / Math.max(1, frame.vw))
  const total = ready?.targets.length ?? 1
  totalRef.current = total
  const allFound = !!ready && total > 0 && found.length >= total
  const celebrating = finale === 'playing' || finale === 'greeting'
  // Preview only the clock sequence, without awarding either game or changing the shelf.
  const midnightUnlocked = (PREVIEW_FINALE && seen.second) || canMeetMidnight(allFound, pairsWon, seen)
  const inviteClock = canVisit && midnightUnlocked && finale === 'idle'
  const meetNewYear = useCallback(point => {
    setTower(point)
    setFinale('idle')
    closeReward()
  }, [closeReward])
  useEffect(() => {
    if (!inviteClock) return
    setInviting(true)
    const timer = setTimeout(() => setFinale('quiet'), 6800)
    return () => {
      clearTimeout(timer)
      setInviting(false)
      setTower(null)
    }
  }, [inviteClock])
  useEffect(() => {
    if (finale !== 'greeting') return
    const finish = () => setFinale('done')
    if (!canVisit) return finish()
    const timer = setTimeout(finish, 5400)
    return () => clearTimeout(timer)
  }, [canVisit, finale])
  // Give the postcard a few finds' head start, even if the last cards are dismissed quickly.
  const prepareReward = started && (PREVIEW_REWARD || (found.length > 0 && found.length >= total - 4))
  const canUnlock = acceptsKey(allFound, pairsWon, journal.shelf)
  useEffect(() => {
    if (!canUnlock) return
    sceneSounds.gold.prepare()
    const stop = () => sceneSounds.gold.stop()
    document.addEventListener('visibilitychange', stop)
    window.addEventListener('blur', stop)
    return () => {
      document.removeEventListener('visibilitychange', stop)
      window.removeEventListener('blur', stop)
      stop()
    }
  }, [canUnlock, sceneSounds])
  useEffect(() => {
    if (viewingGold) sceneSounds.gold.card()
    else if (!inRoom) sceneSounds.gold.stop()
    if (viewingGold) return sceneSounds.gold.stop
  }, [inRoom, viewingGold, sceneSounds])
  function unlockShelf(now) {
    setOpenedAt(now)
    preload(goldCard.src, { as: 'image' })
    sceneSounds.fox.stop()
    sceneSounds.gold.open()
  }
  useEffect(() => {
    if (prepareReward && !PREVIEW_PAIRS) cardMusic.prepareReward()
  }, [prepareReward, cardMusic])
  useEffect(() => {
    if ((allFound || PREVIEW_FINALE) && reward) sceneSounds.midnight.prepare()
  }, [allFound, reward, sceneSounds])
  const playFanfare = useCallback(() => cardMusic.playReward(setPostcardPlaying), [cardMusic])
  const playFlight = useCallback(elapsed => cardMusic.playFlight(setPostcardPlaying, elapsed), [cardMusic])
  useEffect(() => {
    if (!ready) return
    ready.showReward = () => setReward(true) // for testing from the console
    if (started && PREVIEW_REWARD) {
      const id = setTimeout(() => setReward(true), 1200)
      return () => clearTimeout(id)
    }
  }, [ready, started])
  useEffect(() => {
    if (!allFound || rewardSeen || reveal || cardWait || viewCard || journalOpen) return
    const id = setTimeout(() => setReward(true), 1800) // let the last elephant finish its little show
    return () => clearTimeout(id)
  }, [allFound, rewardSeen, reveal, cardWait, viewCard, journalOpen])
  function toggleJournal() {
    playControlClick()
    setReadCount(journal.ids.length)
    setJournalOpen(!journalOpen)
    if (journalOpen) requestAnimationFrame(() => journalButton.current?.focus({ preventScroll: true }))
  }
  return (
    <div className="viewport top">
      <audio ref={music} src={MUSIC_TRACKS[track]} muted={musicMuted} preload="none"
        onEnded={() => setTrack(index => (index + 1) % MUSIC_TRACKS.length)} />
      <audio ref={controlClick} src="sounds/button-click.wav" preload="auto" />
      {/* Keep the blurred margins at the room's last size under the opaque board.
          Toggling the layer on entry can force a fresh decode of the entire room. */}
      {(frame.vw < frame.winW || frame.vh < frame.winH) &&
        <div className="backdrop" style={{ backgroundImage: `url(${BG})`, width: frame.winW, height: frame.winH }} />}
      <div className="stage" inert={!started || inspecting || !!reveal}
        style={{ width: frame.vw, height: frame.vh, touchAction: living ? 'pinch-zoom' : undefined }}
        data-tactile={feedback ? '' : undefined} onPointerDown={feedback ? pressStage : undefined}>
        <div className="frame" style={{ left: -frame.ox, top: -frame.oy, width: frame.fw, height: frame.fh }}>
          <img ref={background} className="bg" src={BG} alt="" draggable={false} />
          {aurora && <WindowAurora frame={frame} background={background} aurora={aurora} reduced={!links} sceneSounds={sceneSounds} onSecret={onSecret} />}
          <BullfinchPicture sceneSounds={sceneSounds} frame={frame} background={background} links={links}
            active={!!ready && started} canVisit={canVisit} onSecret={onSecret} />
          {inRoom &&
            <BookcaseSurprises sceneSounds={sceneSounds} ref={books} frame={frame} background={background} links={links}
              journey={canVisit ? fox : null} openedAt={openedAt}
              onUnlock={canUnlock ? unlockShelf : null} onSecret={onSecret}
              onInspect={() => { onSecret('gold'); setViewCard(goldCard) }} />}
          {/* Keep the room behind cards intact even while the bookcase stops taking clicks. */}
          {ready && started && living && (openedAt === null
            ? <FoxTraveler frame={frame} journey={fox} reduced={!links} sceneSounds={sceneSounds}
                paused={!canVisit && fox.traveling} canUnlock={canVisit && canUnlock} />
            : <GoldCabinet frame={frame} openedAt={openedAt} reduced={!links} background={background} />)}
          {/* light snow behind the window glass, glinting in the moonlight (painted moon is in the bg) */}
          {snowEnabled && <WindowSnow sceneSounds={sceneSounds} frame={frame} interactive={inRoom} links={links} paws={paws} />}
          {inRoom && <WindowFrost frame={frame} checkGlass={hover ? checkGlass : null} paws={snowEnabled ? catPaws : null} aurora={aurora} />}
          {/* Same little heart as in pairs-cat.svg, visible above the mitten. */}
          <canvas ref={catHeart} className="window-cat-heart" width="196" height="172" aria-hidden="true" />
          {/* live multicoloured garland on the tree (painted bulbs removed from the bg by tools/garland_off.py) */}
          <TreeLights ref={garland} frame={frame} links={links} echo={echo}
            enabled={canVisit && (!treePlaying || echo.active)} />
          {/* live fire (on by default, ?fire=0 = off) in the painted fireplace - swaying flame, rising tongues, sparks, breathing light */}
          {fireEnabled && <FireplaceFire sceneSounds={sceneSounds} frame={frame} interactive={!!ready && started}
            onRoast={links ? () => { links.fireAt = performance.now() / 1000 } : undefined} />}
          {showRef && <img className="ref" src="/__ref/renders/hybrid_composite_wide.png" alt="" />}
        </div>
        {/* Fiber installs the manager once. Legacy and switchable modes need click for missed book presses. */}
        <Canvas
          frameloop={ready ? 'always' : 'demand'}
          events={tactile && !compareClicks ? roomEvents : undefined}
          onPointerMissed={feedback ? undefined : pressPainting}
          shadows={params.shadows && 'percentage'} // soft PCF shadows on the painting
          dpr={playingPairs ? ready.gl.getPixelRatio() : [Math.min(1, maxDpr), maxDpr]}
          gl={{ alpha: true }} // transparent canvas over the painted room
          onCreated={({ gl, setSize }) => {
            setCanvasSize.current = setSize
            gl.toneMapping = TONE_MAPPINGS[params.toneMapping] ?? THREE.AgXToneMapping
            gl.toneMappingExposure = params.exposure
          }}
        >
          {introEnabled && !Number.isFinite(params.renderWidth) &&
            <RenderQualityProbe onLimit={setRenderWidth} ready={!!ready} />}
          <Suspense fallback={null}>
            <FinderScene sceneSounds={sceneSounds} onTreePlaying={setTreePlaying} onSecret={onSecret} catHeart={catHeart} paws={paws} checkGlass={checkGlass} onReady={onReady} onFound={onFound}
              onPaintedPress={pressPainting} onContact={feedback ? contact : undefined}
              inRoom={inRoom} holdRoom={holdRoom} hoverEnabled={hover} links={links} canVisit={canVisit} aurora={aurora}
              midnightUnlocked={midnightUnlocked} inviteClock={inviteClock} onFinale={setFinale}
              paintedAt={paintedAt} echo={echo} frame={frame} />
          </Suspense>
          {params.bloom && (
            <EffectComposer multisampling={4} ref={(c) => (window.__composer = c)}>
              <Bloom
                mipmapBlur
                intensity={params.bloomIntensity}
                luminanceThreshold={params.bloomThreshold}
                luminanceSmoothing={0.3}
                radius={params.bloomRadius}
              />
              <ToneMapping mode={POST_TONE_MAPPINGS[params.toneMapping] ?? ToneMappingMode.AGX} />
            </EffectComposer>
          )}
        </Canvas>
        {ready && started && <CottagePicture sceneSounds={sceneSounds} frame={frame} links={links} />}
        {canVisit && midnightUnlocked &&
          <MidnightWish frame={frame} phase={finale} tower={tower} />}
        {!introEnabled && !ready && <div className="loading">Загрузка сцены…</div>}
        {ready && (
          <div className="hud hud-plaque" title={`Найдено слонов: ${found.length} из ${total}`}>
            <img src="ui/hud_counter.webp" alt="" draggable={false} />
            {/* 25.11: the whole line is live text in the main font (the painted «Найдено слонов:» was erased) */}
            <div className="hud-line">
              <span className="hud-label">Найдено слонов:</span>
              <span key={found.length} className={`hud-num${found.length ? ' pop' : ''}`}>
                {found.length}{'\u2009/\u2009'}{total}
              </span>
            </div>
          </div>
        )}
        {(inRoom || journalOpen) && (
          <div className="reward-controls">
            <SecretsButton ref={journalButton} count={journal.ids.length} unread={readCount < journal.ids.length}
              disabled={!!cardWait || celebrating || (PREVIEW_REWARD && !rewardSeen)}
              onClick={toggleJournal} />
            {rewardSeen && (
              <>
                <button className="game-control pairs-shortcut" type="button" aria-label="Найди пару" title="Найди пару"
                  onClick={event => { playControlClick(); openPairs(event) }}>
                  <img src={pairsButton} alt="" draggable={false} />
                </button>
                <button className="game-control reward-again" type="button" aria-label="Открытка" title="Открытка"
                  onClick={() => { playControlClick(); setReward(true) }}>
                  <img src={postcardButton} alt="" draggable={false} />
                </button>
              </>
            )}
          </div>
        )}
        {compareClicks && started && !reveal && !inspecting &&
          <ClickComparison mode={mode} onSelect={setMode} />}
        <div className="game-controls">
          <button className="game-control" onClick={toggleMusic} aria-label="Фоновая музыка"
            aria-pressed={!musicMuted} title={musicAction}>
            <img src={musicMuted ? 'ui/music-off.webp' : 'ui/music-on.webp'} alt="" draggable={false} />
          </button>
          <button className="game-control" onClick={handleFullscreenClick} aria-label={fullscreenAction} title={`${fullscreenAction} (F)`}>
            <img src={isFull ? 'ui/fullscreen-exit.webp' : 'ui/fullscreen.webp'} alt="" draggable={false} />
          </button>
        </div>
        {report && (
          <div className="debug">
            {'R — наложить рендер Blender, F — весь экран\n' + `кадр ${Math.round(frame.fw)}×${Math.round(frame.fh)}, видно ${Math.round(frame.vw)}×${Math.round(frame.vh)} (обрезано ${Math.round((1 - frame.vw / frame.fw) * 100)}% / ${Math.round((1 - frame.vh / frame.fh) * 100)}%)\n`}
            {report.map(([ok, text], i) => (
              <div key={i} className={ok ? 'ok' : 'bad'}>{(ok ? '✓ ' : '✗ ') + text}</div>
            ))}
          </div>
        )}
      </div>
      {/* Use the last stretch of the progress bar, after the room's shaders and
          textures. With no intro, keep priming immediately as before. */}
      {(!introEnabled || ready) && !found.length && <CardEffectsWarmup />}
      {introEnabled && !ready && <SecretEffectsWarmup />}
      <MedalNotices ids={journal.ids} inset={(frame.winW - frame.vw) / 2}
        paused={!inRoom || !!cardWait || celebrating || (allFound && !rewardSeen)} />
      {ready && <div ref={panelLayer} inert={!started || reward || journalOpen || !!reveal || viewingGold} style={{ display: viewingGold ? 'none' : 'contents' }}>
        <FoundPanel found={found} total={total} last={lastFound}
          sceneSounds={started && !reward ? sceneSounds : null}
          pendingIds={[...waitingCards, ...cardsToReveal.map(card => card.id)]}
          onOpenCard={id => setViewCard(CARDS[id])} pinned={!!viewCard && !viewingGold} />
      </div>}
      {reveal && (
        <CardReveal key={reveal.id} id={reveal.id} at={reveal.at} onShow={playCardReveal}
          onFly={() => {
            cardMusic.play('fly')
            setLastFound({ id: reveal.id, delay: 1150, onLand: () => cardMusic.play('land') })
          }}
          onDone={finishCardReveal} />
      )}
      {viewCard && <CardViewer key={viewCard.src} card={viewCard} onClose={() => setViewCard(null)} />}
      {journalOpen && <SecretsDialog journal={journal} onClose={toggleJournal} />}
      {!playingPairs && <FoundFx ref={fx} sceneSounds={sceneSounds} />}
      <RewardCard open={reward} prepare={prepareReward} total={total} onClose={closeReward} unlocked={pairsWon || PREVIEW_PAIRS}
        onShown={seePostcard} onMeet={midnightUnlocked && living ? meetNewYear : null}
        onCelebrate={rewardSeen || PREVIEW_PAIRS ? null : playFanfare}
        prepareFlight={cardMusic.prepareFlight} onFlight={musicMuted ? null : playFlight}
        sceneSounds={sceneSounds} entry={pairsEntry} onPairs={openPairs} onExitPairs={closePairs} />
      <Intro ready={!!ready} onStart={() => setStarted(true)} />
    </div>
  )
}
