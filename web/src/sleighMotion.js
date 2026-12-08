// Art coordinates in the side-view painting. The four lower legs overlap in pairs.
const width = 384
const height = 192

function layerCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export function prepareSleighMotion(image) {
  const body = layerCanvas()
  const base = body.getContext('2d')
  base.drawImage(image, 0, 0, width, height)

  function lift(outline) {
    const path = new Path2D(outline)
    const layer = layerCanvas()
    const ctx = layer.getContext('2d')
    ctx.clip(path)
    ctx.drawImage(body, 0, 0)
    base.save()
    base.globalCompositeOperation = 'destination-out'
    base.fill(path)
    base.restore()
    return layer
  }

  const sleigh = lift('M0 0 H168 V98 L193 133 V153 L188 164 L195 181 V192 H0 Z')
  // The far arm rests behind the arm holding the reins. Use the same painted cuff and mitten.
  const wavingArm = layerCanvas()
  const armCtx = wavingArm.getContext('2d')
  armCtx.clip(new Path2D('M103 84 Q116 84 126 78 L129 74 Q140 72 146 77 Q155 76 164 83 Q168 89 161 94 L155 99 L145 98 L137 107 Q128 110 120 106 L105 103 Q99 95 103 84 Z'))
  armCtx.drawImage(sleigh, 0, 0)
  const hindFar = lift('M186 138 H228 L199 165 L195 178 H186 Z')
  const hindNear = lift('M186 138 H269 V178 H186 Z')
  const foreFar = lift('M368 113 H384 V147 H362 V129 Z')
  const foreNear = lift('M353 113 H368 L365 132 L351 149 H328 V135 L346 124 Z')

  function bendLeg(ctx, layer, kneeY, stride) {
    ctx.save()
    ctx.translate(0, kneeY)
    // At the knee the displacement is zero. At the hoof the leg swings and tucks.
    ctx.transform(1, 0, 0.53 * stride, 1 - 0.16 * stride, 0, 0)
    ctx.drawImage(layer, 0, -kneeY)
    ctx.restore()
  }

  return function draw(ctx, elapsed, drawWidth) {
    ctx.save()
    ctx.scale(drawWidth / width, drawWidth / width)
    ctx.translate(-width / 2, -height / 2)
    const phase = elapsed * 2 * Math.PI / 1.12
    const near = Math.sin(phase)
    const far = Math.sin(phase + 2.45)
    bendLeg(ctx, hindFar, 138, -far)
    bendLeg(ctx, foreFar, 113, far)
    ctx.drawImage(body, 0, 0)
    bendLeg(ctx, hindNear, 138, -near)
    bendLeg(ctx, foreNear, 113, near)
    // Rock around the point where the reins leave Santa's mittens.
    ctx.translate(168, 82)
    ctx.rotate(0.062 * Math.sin(elapsed * 2 * Math.PI / 2.05))
    ctx.translate(-168, -82)
    // Santa reaches the left edge of the moon at about 3 s, after the reindeer.
    // Lift just ahead of the first syllable in santa-flight.mp3 and lower on the last.
    const greeting = elapsed - 2.82
    if (greeting > 0 && greeting < 1.39) {
      const ramp = Math.min(1, greeting / 0.32, (1.39 - greeting) / 0.34)
      const liftAmount = ramp * ramp * (3 - 2 * ramp)
      ctx.save()
      ctx.translate(108, 94)
      ctx.rotate(-liftAmount * (0.89 + 0.18 * Math.sin((greeting - 0.32) * 12)))
      ctx.drawImage(wavingArm, -108, -94)
      ctx.restore()
    }
    ctx.drawImage(sleigh, 0, 0)
    ctx.restore()
  }
}
