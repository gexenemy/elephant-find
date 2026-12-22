import { useLayoutEffect, useRef, useState } from 'react'
import { secrets } from './secretJournal.js'
import { MedalArt } from './SecretArt.jsx'
import './secrets.css'

export function SecretsButton({ ref, count, unread, ...props }) {
  const title = `Секреты комнаты. Открыто ${count} из ${secrets.length}`
  return (
    <button ref={ref} type="button" className="game-control secrets-button" aria-label={title} title={title}
      aria-haspopup="dialog" {...props}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="trophy-gold" x2=".28" y2="1">
            <stop stopColor="#fffed1"/><stop offset=".45" stopColor="#ffdc62"/><stop offset="1" stopColor="#f79704"/>
          </linearGradient>
        </defs>
        <g fill="url(#trophy-gold)" stroke="#401502" strokeWidth="2">
          <path d="M37 35H20Q20 64 44 66M83 35H100Q100 64 76 66" fill="none" stroke="url(#trophy-gold)" strokeWidth="8" strokeLinejoin="round"/>
          <path d="M34 27H86Q86 61 66 73V81L79 87V94H41V87L54 81V73Q34 61 34 27Z"/>
          <rect x="30" y="21" width="60" height="9" rx="4"/>
          <rect x="35" y="91" width="50" height="8" rx="4"/>
        </g>
        <path fill="#863002" d="M60 34L64 43L75 44L67 51L69 62L60 57L51 62L53 51L45 44L56 43Z"/>
      </svg>
      {unread && <i aria-hidden="true" />}
    </button>
  )
}

export function SecretsDialog({ journal, onClose }) {
  const [chosen, choose] = useState(journal.ids.at(-1) ?? secrets[0].id)
  const dialog = useRef(null)
  const close = useRef(null)
  useLayoutEffect(() => {
    dialog.current.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  }, [])

  function navigate(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!event.repeat) onClose()
      return
    }
    const items = dialog.current.querySelectorAll('.secret-medal')
    const index = Array.prototype.indexOf.call(items, event.target)
    if (event.key === 'Tab') {
      if (event.shiftKey && event.target === close.current) {
        event.preventDefault()
        items[items.length - 1].focus()
      } else if (!event.shiftKey && index === items.length - 1) {
        event.preventDefault()
        close.current.focus()
      }
      return
    }
    if (index < 0) return
    const columns = Number.parseInt(getComputedStyle(dialog.current).getPropertyValue('--columns'), 10)
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key]
    if (!delta) return
    event.preventDefault()
    const next = (index + delta + items.length) % items.length
    items[next].focus()
    choose(secrets[next].id)
  }

  return (
    <div className="secrets-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <section ref={dialog} className="secrets-dialog" role="dialog" aria-modal="true" tabIndex={-1}
        aria-labelledby="secrets-title" aria-describedby="secrets-count" onKeyDown={navigate}>
        <SecretAlbum journal={journal} chosen={chosen} choose={choose} close={close} onClose={onClose} />
      </section>
    </div>
  )
}

// The loading screen paints a two-tile sample without mounting the dialog,
// moving focus or changing the player's journal.
export function SecretAlbum({ journal, chosen, choose, close, onClose, entries = secrets }) {
  const active = secrets.find(s => s.id === chosen)
  const opened = journal.ids.includes(chosen)
  return (
    <div className="secrets-inlay">
      <button type="button" ref={close} className="secrets-close" aria-label="Закрыть" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
      </button>
      <h1 id="secrets-title">Секреты комнаты</h1>
      <p id="secrets-count">
        <span>
          {journal.ids.length === secrets.length
            ? <>Открыты все <b>{secrets.length}</b> секретов</>
            : <>Открыто <b>{journal.ids.length}</b> из <b>{secrets.length}</b></>}
        </span>
      </p>
      <div className="secret-medals" role="group" aria-label="Медали">
        {entries.map(({ id, label, title }) => {
          const found = journal.ids.includes(id)
          return (
            <button key={id} type="button" className={'secret-medal' + (found ? ' is-found' : '')}
              aria-pressed={chosen === id} aria-controls="secret-detail"
              aria-label={found ? title + ', открыто' : label + ', подсказка'}
              onClick={choose && (() => choose(id))}>
              <span className="secret-coin">
                <MedalArt id={id === 'gold' && !found ? 'key' : id} />
                <span className="secret-seal" aria-hidden="true">
                  {found
                    ? <svg viewBox="0 0 24 24"><path d="M4 13L9 18L20 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    : <svg viewBox="0 0 24 24">
                        <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#fff1a7" strokeWidth="2.8"/>
                        <rect x="4" y="9" width="16" height="13" rx="3" fill="#ffce55"/>
                        <path fill="#432509" d="M11 19v-2.8a2.1 2.1 0 1 1 2 0V19Z"/>
                      </svg>}
                </span>
              </span>
              <span className="secret-label">{label}</span>
            </button>
          )
        })}
      </div>
      <div id="secret-detail" aria-live="polite" aria-atomic="true">
        <div key={chosen}>
          <h2>{opened ? active.title : 'Подсказка'}</h2>
          <p>{opened ? active.story : active.hint}</p>
        </div>
      </div>
    </div>
  )
}
