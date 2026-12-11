import { useEffect, useState } from 'react'

/**
 * The room fills the width until the window would crop more than maxBottomCrop off the bottom.
 * Only the bottom may be cropped. CSS centres the stage when the window is taller or wider.
 * fw/fh describe the whole frame in CSS pixels, vw/vh its visible part, ox/oy the top-left offset.
 */
export function computeTopFitLayout(winW, winH, aspect, maxBottomCrop) {
  let fw = winW
  let fh = fw / aspect
  if (fh * (1 - maxBottomCrop) > winH) {
    fh = winH / (1 - maxBottomCrop)
    fw = fh * aspect
  }
  return { fw, fh, vw: fw, vh: Math.min(winH, fh), ox: 0, oy: 0 }
}

export function useFrameLayout(aspect, maxBottomCrop) {
  const get = () => computeTopFitLayout(window.innerWidth, window.innerHeight, aspect, maxBottomCrop)
  const [layout, setLayout] = useState(get)
  useEffect(() => {
    const onResize = () => setLayout(get())
    window.addEventListener('resize', onResize)
    document.addEventListener('fullscreenchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('fullscreenchange', onResize)
    }
  }, [aspect, maxBottomCrop]) // eslint-disable-line react-hooks/exhaustive-deps
  return layout
}

/** Fullscreen on a 16:9 monitor = the frame fits exactly, nothing cut, no bars. */
export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.()
  else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {})
}
