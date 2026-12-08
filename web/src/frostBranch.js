// All lengths are in the room painting's pixels. A branch is generated once;
// every line retains the time its parent reached the junction on the glass.
export function makeFrostBranch(seed, angle, reach) {
  let state = seed >>> 0
  function between(min, max) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return min + (max - min) * state / 4294967296
  }

  const lines = []
  let duration = 0

  function growStem(root, heading, length, bend, steps, tier, speed) {
    const points = [root]
    const stride = length / steps
    for (let i = 0; i < steps; i++) {
      const direction = heading + bend * (i + 0.5) / steps
      const from = points[i]
      const to = {
        x: from.x + Math.cos(direction) * stride,
        y: from.y + Math.sin(direction) * stride,
        time: from.time + stride / speed,
      }
      const taper = tier < 2 && i === steps - 1 && steps > 2 ? 1 : 0
      lines.push({ from, to, tier: tier + taper })
      points.push(to)
      duration = Math.max(duration, to.time)
    }
    return points
  }

  function feather(root, heading, length, bend) {
    const steps = Math.max(4, Math.round(length / between(2.4, 3.4)))
    const spine = growStem(root, heading, length, bend, steps, 0, 1)
    for (let i = 1; i < steps; i++) {
      const along = i / steps
      const tangent = heading + bend * along
      const envelope = Math.sin(Math.PI * along) ** 0.72
      for (const side of [-1, 1]) {
        if (between(0, 1) < 0.14) continue
        const barbLength = length * envelope * between(0.17, 0.35)
        const barbAngle = tangent + side * between(0.59, 0.98)
        const ribs = growStem(spine[i], barbAngle, barbLength, -side * 0.13,
          Math.max(2, Math.round(barbLength / 2.4)), 1, 0.78)
        // The small outward-facing facets gather near the thick base of each barb.
        for (let j = 1; j < ribs.length - 1; j++) {
          const needle = (1 - j / ribs.length) * barbLength * between(0.30, 0.54)
          growStem(ribs[j], barbAngle + side * between(0.68, 0.98), needle, 0, 1, 2, 0.66)
        }
      }
    }
    return spine
  }

  const origin = { x: 0, y: 0, time: 0 }
  const side = between(0, 1) < 0.5 ? -1 : 1
  const spine = feather(origin, angle, reach, between(-0.49, 0.49))
  const fork = spine[Math.max(1, Math.floor(spine.length * between(0.15, 0.28)))]
  feather(fork, angle + side * between(0.86, 1.23), reach * between(0.42, 0.65), side * 0.27)
  feather(origin, angle - side * between(0.70, 1.53), reach * between(0.36, 0.62), -side * 0.24)

  lines.sort((a, b) => a.from.time - b.from.time)
  const fullPaths = branchPaths(lines, duration)
  return { lines, duration, fullPaths }
}

function branchPaths(lines, time) {
  const paths = [new Path2D(), new Path2D(), new Path2D()]
  for (const { from, to, tier } of lines) {
    if (from.time >= time) break
    const part = Math.min(1, (time - from.time) / (to.time - from.time))
    const path = paths[tier]
    path.moveTo(from.x, from.y)
    path.lineTo(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part)
  }
  return paths
}

export function drawFrostBranch(ctx, branch, progress) {
  if (progress <= 0) return
  const [stems, barbs, needles] = progress >= 1 ? branch.fullPaths
    : branchPaths(branch.lines, progress * branch.duration)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(125, 196, 224, 0.27)'
  ctx.lineWidth = 2.35
  ctx.stroke(stems)
  ctx.strokeStyle = 'rgba(194, 226, 242, 0.64)'
  ctx.lineWidth = 0.60
  ctx.stroke(needles)
  ctx.strokeStyle = 'rgba(221, 242, 249, 0.89)'
  ctx.lineWidth = 0.90
  ctx.stroke(barbs)
  ctx.strokeStyle = 'rgba(242, 250, 252, 0.96)'
  ctx.lineWidth = 1.18
  ctx.stroke(stems)
  ctx.restore()
}
