// Glass corners in the 1917 × 1080 painting, clockwise in image coordinates.
export const PANES = [
  [[36.7, 81.4], [109.4, 98.4], [109.3, 217.6], [36.6, 204.6]],
  [[117.7, 101.4], [180.4, 116.4], [179.3, 228.6], [117.6, 218.6]],
  [[37.7, 215.4], [107.4, 226.4], [110.4, 342.6], [38.6, 339.6]],
  [[117.7, 228.4], [178.3, 236.4], [179.3, 345.6], [118.7, 343.6]],
  [[36.8, 352.5], [109.3, 353.4], [110.3, 490.6], [36.6, 495.6]],
  [[117.7, 353.4], [179.3, 355.4], [182.3, 483.6], [117.7, 490.6]],
]
export const BOX = { x0: 34, y0: 78, x1: 186, y1: 498 }

export function windowGlassLayout(frame) {
  const s = Math.max(frame.fw / 1917, frame.fh / 1080)
  const offX = (frame.fw - 1917 * s) / 2
  const offY = (frame.fh - 1080 * s) / 2
  return {
    s, offX, offY,
    left: offX + BOX.x0 * s, top: offY + BOX.y0 * s,
    w: (BOX.x1 - BOX.x0) * s, h: (BOX.y1 - BOX.y0) * s,
  }
}

export function windowPaneAt(x, y) {
  return PANES.findIndex(pane => pane.every(([ax, ay], index) => {
    const [bx, by] = pane[(index + 1) % pane.length]
    return (bx - ax) * (y - ay) >= (by - ay) * (x - ax)
  }))
}
