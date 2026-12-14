import { useEffect, useRef, useState } from 'react'
import { CARDS } from './cards.jsx'

/**
 * Bottom drawer «Найденные слоны» (export/ui/hud_panel.webp): 12 slots, numbered like the elephants'
 * target_id. Click the title plate to open the drawer. It closes when the mouse leaves.
 * A new find briefly reveals the drawer and lights its slot.
 */
// slot boxes in the picture (2154×419 px): centres of the 12 cards, outer width and top/bottom of the painted frames.
// 25.11: the painted cells were of different widths (cards 1, 2, 12 showed the empty frame at the sides) - the
// picture now has 12 identical cells (copies of cell 5, rim to rim 142 px) evenly spaced, badges moved with them.
const CX = [191, 352.5, 514.1, 675.6, 837.2, 998.7, 1160.3, 1321.8, 1483.4, 1644.9, 1806.5, 1968]
const W = 2154, H = 419, SW = 147, TOP = 182, BOT = 369
const SHOW_ON_FIND = 3200 // ms the drawer stays up after a find
const OPEN_SOUND = 'panel-open.mp3'
const CLOSE_SOUND = 'panel-close.mp3'
// pinned: a card opened from the drawer is being looked at - the drawer stays up until that card is closed
// (only for re-viewing from the drawer; a fresh find still comes up by itself and folds away after SHOW_ON_FIND)
export default function FoundPanel({ found, total = 12, last, pendingIds, onOpenCard, pinned = false, sceneSounds }) {
  const [manualOpen, setManualOpen] = useState(false)
  const [auto, setAuto] = useState(false)
  const [flash, setFlash] = useState(null)
  const [landed, setLanded] = useState(() => new Set()) // slots whose card has already arrived

  // a new find: come up, light the slot a moment later (the spark is flying to the counter meanwhile)
  useEffect(() => {
    if (!last) return
    setAuto(true)
    const a = setTimeout(() => {
      setFlash(last.id)
      setLanded(L => new Set(L).add(last.id))
      last.onLand?.()
    }, last.delay ?? 650)
    const b = setTimeout(() => setAuto(false), SHOW_ON_FIND)
    const c = setTimeout(() => setFlash(null), (last.delay ?? 650) + 1950)
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c) }
  }, [last])

  const open = manualOpen || auto || pinned
  const wasOpen = useRef(open)
  const lastMotion = useRef(-Infinity)

  // Follow the drawer itself. Pinning a card or extending an auto-open
  // drawer does not move it. Treat quick reversals as a single gesture.
  useEffect(() => {
    if (wasOpen.current === open) return
    wasOpen.current = open
    if (!sceneSounds || document.hidden) return
    const now = performance.now()
    const elapsed = now - lastMotion.current
    lastMotion.current = now
    if (elapsed >= 160) sceneSounds.play(open ? OPEN_SOUND : CLOSE_SOUND)
  }, [open, sceneSounds])

  useEffect(() => {
    if (!sceneSounds) return
    function silence() {
      sceneSounds.stop(OPEN_SOUND)
      sceneSounds.stop(CLOSE_SOUND)
    }
    function onVisibilityChange() {
      if (document.hidden) silence()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      silence()
    }
  }, [sceneSounds])

  const close = () => { setManualOpen(false); setAuto(false) }
  const n = Math.min(CX.length, total || CX.length)

  return (
    <div className={`fpanel${open ? ' open' : ''}${pinned ? ' pinned' : ''}`}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') close() }}
      onPointerDown={(e) => e.stopPropagation()}>
      <img src="ui/hud_panel.webp" alt="" draggable={false} />
      {/* the title is live text in the game's main font (25.11: erased from the picture, the plate is empty) */}
      <div className="fpanel-title">Найденные слоны</div>
      <button type="button" className="fpanel-tab" aria-label="Найденные слоны" aria-expanded={open}
        onClick={() => { if (open) close(); else setManualOpen(true) }} />
      {CX.slice(0, n).map((cx, i) => {
        const id = i + 1
        const isFound = found.includes(id)
        // The counter updates on click. Only landing can reveal a queued card in the drawer.
        const pending = !landed.has(id) && (pendingIds.includes(id) || last?.id === id)
        const card = isFound && !pending && CARDS[id] ? CARDS[id] : null
        return (
          <div key={id} data-id={id}
            onClick={card ? (e) => { e.stopPropagation(); onOpenCard?.(id) } : undefined}
            className={`fslot${isFound && !pending ? ' found' : ''}${card ? ' has-card' : ''}${flash === id ? ' flash' : ''}`}
            style={{ left: `${((cx - SW / 2) / W) * 100}%`, width: `${(SW / W) * 100}%`, top: `${(TOP / H) * 100}%`, height: `${((BOT - TOP) / H) * 100}%` }}
            title={isFound ? `Слон №${id} найден` : `Слон №${id} ещё прячется`}>
            {card ? <img className="fcard" src={card.thumb} alt={card.title} draggable={false} />
              : isFound && !pending && <img src="ui/intro_icon.webp" alt="" draggable={false} />}
          </div>
        )
      })}
      {/* the number plates cut out of the drawer picture, laid over the slots: always in front of the cards */}
      <img className="fpanel-badges" src="ui/hud_panel_badges.webp" alt="" draggable={false} />
    </div>
  )
}
