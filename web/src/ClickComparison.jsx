import { useEffect, useMemo, useState } from 'react'
import { createRoomLife } from './roomLife.js'
import { createPawTrail } from './highFive.js'

// The full room is the default. Keep the existing single-effect test URLs
// and the explicit comparison panel independent of other game settings.
const query = new URLSearchParams(location.search)
export const compareClicks = query.get('clicks') === 'compare'
const fullRoom = compareClicks || !['clicks', 'hover', 'links'].some(key => query.has(key))
export const hoverAvailable = fullRoom || query.get('hover') === '1'
const modes = ['Исходный', 'Клик', 'Наведение', 'Живая комната']
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

export function useClickMode(onSecret) {
  const [mode, setMode] = useState(fullRoom ? 4 : query.get('clicks') === '1' ? 2 : 1)
  const [reduce, setReduce] = useState(motion.matches)
  const enabled = mode === 4 || (!compareClicks && query.get('links') === '1')
  useEffect(() => {
    if (!enabled) return
    const change = () => setReduce(motion.matches)
    change()
    motion.addEventListener('change', change)
    return () => motion.removeEventListener('change', change)
  }, [enabled])
  // Shared by the painted layers and 3D scene. Leaving mode 4 drops all pending responses.
  const paws = useMemo(() => enabled ? createPawTrail(reduce, onSecret) : null, [enabled, reduce, onSecret])
  const links = useMemo(() => enabled && !reduce
    ? { fireAt: -Infinity, waveAt: -Infinity, bulb: 0, foxAt: -Infinity,
        fish: null, candle: null, watchFlame: null, birdVisit: null, life: createRoomLife() }
    : null, [enabled, reduce])
  useEffect(() => {
    if (!compareClicks) return
    const select = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return
      if (['1', '2', '3', '4'].includes(e.key)) setMode(Number(e.key))
    }
    window.addEventListener('keydown', select)
    return () => window.removeEventListener('keydown', select)
  }, [])
  return { mode, setMode, tactile: mode >= 2, hover: compareClicks ? mode >= 3 : hoverAvailable, links, paws, living: enabled }
}

export default function ClickComparison({ mode, onSelect }) {
  return (
    <div className="click-comparison" role="group" aria-label="Отклик предметов">
      {modes.map((label, i) => (
        <button type="button" key={label} aria-pressed={mode === i + 1}
          aria-keyshortcuts={String(i + 1)} onClick={() => onSelect(i + 1)}>
          <kbd>{i + 1}</kbd>{label}
        </button>
      ))}
    </div>
  )
}
