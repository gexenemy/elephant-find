import { useLayoutEffect, useRef, useState } from 'react'
import { secrets } from './secretJournal.js'
import { MedalArt } from './SecretArt.jsx'
import './medalNotices.css'

export default function MedalNotices({ ids, paused, inset }) {
  // The journal appends each discovery once, even when React batches several.
  const [next, setNext] = useState(0)
  const id = ids[next]
  const feed = useRef(null)

  useLayoutEffect(() => {
    if (!id) return
    const node = feed.current
    const sync = () => node.toggleAttribute('data-away', document.hidden)
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [id])

  return (
    <div ref={feed} className="medal-feed" role="status" aria-atomic="true"
      data-paused={paused ? '' : undefined} style={{ '--room-inset': inset + 'px' }}>
      {id && (
        <div key={id} className="medal-notice" data-secret={id}
          onAnimationEnd={event => {
            if (event.target === event.currentTarget) setNext(next + 1)
          }}>
          <MedalArtwork id={id} />
        </div>
      )}
    </div>
  )
}

export function MedalArtwork({ id }) {
  return (
    <>
      <div className="medal-plaque">
        <span>Новая медаль</span>
        <strong>{secrets.find(secret => secret.id === id).title}</strong>
      </div>
      <div className="medal-pin" aria-hidden="true">
        <div className="medal-face"><MedalArt id={id} /></div>
        <i /><i /><i />
      </div>
    </>
  )
}
