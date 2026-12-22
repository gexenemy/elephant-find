import { useEffect, useState } from 'react'
import { SecretAlbum } from './SecretsDialog.jsx'
import { MedalArtwork } from './MedalNotices.jsx'
import { secrets } from './secretJournal.js'

const samples = secrets.slice(0, 2)
const stages = [
  'rim', 'frame', 'title', 'heading',
  'coins', 'art', 'tiles', 'earned',
  'plaque', 'pin',
]

// Intel UHD stalls the first time the browser paints the clipped images,
// shadows and gold gradients. Exercise the real styles in separate frames
// during loading. The intro never waits for the samples.
export default function SecretEffectsWarmup() {
  const [index, setIndex] = useState(-1)
  const stage = stages[index]
  useEffect(() => {
    if (index >= stages.length) return
    // Start counting after React commits each sample. A single running counter
    // can skip a paint during scene loading and rasterize several layers at once.
    let frame, remaining = index < 0 ? 1 : 2
    const next = () => {
      if (--remaining > 0) frame = requestAnimationFrame(next)
      else setIndex(index + 1)
    }
    frame = requestAnimationFrame(next)
    return () => cancelAnimationFrame(frame)
  }, [index])

  if (!stage) return null
  const earned = stage === 'earned'
  return (
    <div className="secret-warmup" data-step={stage} aria-hidden="true" inert>
      {stage === 'plaque' || stage === 'pin' ? (
        <div className="medal-feed" style={{ '--room-inset': '0px' }}>
          <div className="medal-sample"><MedalArtwork id="bullfinch" /></div>
        </div>
      ) : (
        <div className="secrets-backdrop">
          <div className="secret-sample">
            <SecretAlbum entries={samples} chosen={samples[earned ? 1 : 0].id}
              journal={{ ids: earned ? [samples[1].id] : [] }} />
          </div>
        </div>
      )}
    </div>
  )
}
