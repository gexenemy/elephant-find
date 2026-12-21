import './midnightWish.css'

// Shelf_Clock in the uncropped 16:9 painting. Match the tower's screen
// position even when the room is letterboxed or the postcard is tilted.
const clockX = 1128 / 1280
const clockY = 214 / 720

export default function MidnightWish({ frame, phase, tower }) {
  if (phase === 'greeting') {
    return <div className="wish-greeting" role="status">
      <div className="wish-glow"><strong>С Новым годом!</strong></div>
      <span>Пусть все твои желания исполнятся!</span>
    </div>
  }
  if (phase !== 'idle' && phase !== 'quiet' && phase !== 'cancelled') return null
  const inviting = phase === 'idle'
  const x = frame.fw * clockX
  const y = frame.fh * clockY
  const from = tower && {
    '--from-x': tower.x - (frame.winW - frame.vw) / 2 - x + 'px',
    '--from-y': tower.y - (frame.winH - frame.vh) / 2 - y + 'px',
  }
  return <div className="wish-room" style={{ '--dial-x': x + 'px', '--dial-y': y + 'px' }}>
    {inviting && <div className="wish-dim" />}
    <div className={inviting ? 'wish-clock inviting' : 'wish-clock'}>
      {inviting && from && <div className="wish-trail" style={from}>
        <i /><i /><i /><i /><i />
      </div>}
      <i className="wish-star" />
      {inviting && <>
        <i className="wish-star" /><i className="wish-star" />
        <span className="wish-hint" role="status">Загадай желание…</span>
      </>}
    </div>
  </div>
}
