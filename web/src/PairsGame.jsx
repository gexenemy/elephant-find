import { useEffect, useRef, useState } from 'react'
import { CARDS } from './cards.jsx'
import PairsHearth from './PairsHearth.jsx'
import { coverMiss, deal, turn } from './pairs.js'
import './pairs.css'

const ids = Object.keys(CARDS)
const NEXT_TURN_MS = 500
const MISS_MS = 1150
const flipSound = 'pairs-flip.mp3'

// Arrow keys follow the current layout, including after rotating the screen.
function moveFocus(event) {
  const { key, currentTarget: grid, target } = event
  if (!key.startsWith('Arrow')) return
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key]
  event.preventDefault()
  const index = Array.prototype.indexOf.call(grid.children, target)
  if (key === 'ArrowLeft' && index % columns === 0) return
  if (key === 'ArrowRight' && index % columns === columns - 1) return
  grid.children[index + step]?.focus()
}

export default function PairsGame({ initial, entry, sceneSounds, onExit }) {
  const [round, setRound] = useState(() =>
    initial && initial.matched.length < ids.length ? initial : deal(ids))
  const [game, setGame] = useState({ number: 0, keyboard: entry === 'keyboard' })
  const { deck, open, matched, moves } = round
  const won = matched.length === ids.length
  const missed = open.length === 2
  const [unlockedMiss, setUnlockedMiss] = useState(null)
  const canSkipMiss = missed && unlockedMiss === open
  const chime = useRef()
  const cat = useRef(null)

  useEffect(() => {
    sceneSounds.prepareTap()
    sceneSounds.preload(flipSound)
    return () => {
      clearTimeout(chime.current)
      sceneSounds.stop(flipSound)
    }
  }, [sceneSounds])

  useEffect(() => {
    if (!missed) return
    // Only this particular pair can be skipped, even on consecutive misses.
    const unlock = setTimeout(() => setUnlockedMiss(open), NEXT_TURN_MS)
    const timer = setTimeout(() => {
      setRound(coverMiss)
      // Both cards turn back together, with one softer sweep.
      if (!document.hidden) sceneSounds.play(flipSound, { volume: .12, rate: .87 })
    }, MISS_MS)
    return () => {
      clearTimeout(unlock)
      clearTimeout(timer)
    }
  }, [missed, open, sceneSounds])

  function choose(index) {
    const next = turn(round, index, canSkipMiss)
    if (round === next) return
    setRound(next)
    sceneSounds.playTap(true)
    sceneSounds.play(flipSound, { volume: .18, rate: open.length === 1 ? .98 : 1.035 })
    if (matched !== next.matched) {
      // Play as the second illustration turns towards the player.
      clearTimeout(chime.current)
      const last = next.matched.length === ids.length
      chime.current = setTimeout(() => {
        sceneSounds.play('counter-chime.mp3', last ? { volume: .35, rate: .94 } : { volume: .19, rate: 1.14 })
        cat.current?.cheer(next.matched.length, last, index)
      }, 170)
    }
  }

  function replay(event) {
    clearTimeout(chime.current)
    setRound(deal(ids))
    setGame({ number: game.number + 1, keyboard: event.detail === 0 })
  }
  const leave = () => onExit(coverMiss(round))
  useEffect(() => {
    function escape(event) {
      if (event.key !== 'Escape' || event.repeat) return
      event.stopImmediatePropagation()
      onExit(coverMiss(round))
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [round, onExit])
  return (
    <section className={won ? 'pairs pairs-won' : 'pairs'} role="dialog" aria-modal="true"
      aria-label="Найди пару">
      <PairsHearth catRef={cat} game={game.number} sceneSounds={sceneSounds} />
      <button className="pairs-exit" onClick={leave}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 10H3m6-6-6 6 6 6"/>
        </svg>
        К открытке
      </button>
      <div className="pairs-table">
        <header className="pairs-heading">
          <span className="pairs-score">Пары <b>{matched.length} / {ids.length}</b></span>
          <h1>{won ? 'Все пары найдены!' : 'Найди пару'}</h1>
          <span className="pairs-moves">Ходы <b>{moves}</b></span>
          {won && <button className="pairs-replay" autoFocus onClick={replay}>Сыграть ещё</button>}
        </header>
        <div key={game.number} className="pairs-grid" onKeyDown={moveFocus}>
          {deck.map((id, i) => {
            const card = CARDS[id]
            const found = matched.includes(id)
            const up = open.includes(i)
            const label = found ? card.title + ', пара найдена' : up ? card.title : 'Рубашкой вверх'
            return (
              <button key={i} className={`pairs-tile${found ? ' is-matched' : up ? ' is-open' : ''}`}
                style={{ '--i': i }} onClick={() => choose(i)} autoFocus={game.keyboard && i === (open[0] ?? 0)}
                aria-label={`Карта ${i + 1}. ${label}`} aria-disabled={found || up || (missed && !canSkipMiss)}>
                <span className="pairs-flip">
                  <span className="pairs-back" />
                  <img className="pairs-front" alt="" draggable={false} src={card.src}
                    srcSet={`${card.thumb} 320w, ${card.src} 1051w`} sizes="(orientation: portrait) 22vw, 11vw" />
                </span>
                {found && <span className="pairs-glint" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
        <span className="pairs-announcement" role="status">
          {won ? 'Все пары найдены!' : missed ? CARDS[deck[open[1]]].title + '. Карты разные' : open.length
            ? CARDS[deck[open[0]]].title : `Найдено пар ${matched.length} из ${ids.length}`}
        </span>
      </div>
    </section>
  )
}
