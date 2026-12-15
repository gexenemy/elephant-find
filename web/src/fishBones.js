import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

// A tiny painted keepsake. Bake the contact shadow, warm bevel and glints
// into the same sprite so there is no geometry or light per rib.
export function fishBones() {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 192
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  const ivory = c.createLinearGradient(0, 12, 0, 83)
  ivory.addColorStop(0, '#fff3c9')
  ivory.addColorStop(.4, '#eab271')
  ivory.addColorStop(.52, '#fff3c4')
  ivory.addColorStop(.94, '#ba7446')
  const frame = new Path2D('M72 51 Q175 46 226 51 T320 45')
  for (let i = 0; i < 7; i++) {
    const x = 91 + 31 * i
    const y = 50 + 1.7 * Math.sin(i * 1.4)
    const h = 30 + 4 * Math.sin(i * .83) - 1.75 * i
    frame.moveTo(x + 15, y - h)
    frame.quadraticCurveTo(x + 9, y - h + 4, x, y)
    frame.quadraticCurveTo(x + 6, y + h - 9, x + 17, y + h - 2)
  }
  const head = new Path2D('M15 49 Q26 20 73 15 Q90 15 80 29 Q68 48 81 72 Q87 86 69 83 Q32 80 17 64 L38 57 Q42 52 15 53Z')
  const tail = new Path2D('M305 45 Q332 24 356 16 Q376 8 365 27 L349 46 Q365 65 366 73 Q366 80 355 78 Q328 68 305 51Z')
  function paint(outline) {
    c.lineWidth = outline ? 16 : 9
    c.strokeStyle = outline ? '#693b28' : '#ffe4aa'
    c.stroke(frame)
    c.lineWidth = 6
    c.fillStyle = ivory
    for (const shape of [tail, head]) {
      if (outline) c.stroke(shape)
      c.fill(shape)
    }
  }
  c.save()
  c.shadowBlur = 9
  c.shadowOffsetY = 9
  c.shadowColor = '#2c0e05bb'
  paint(true)
  c.restore()
  paint(false)
  c.fillStyle = '#532716'
  c.beginPath()
  c.ellipse(49, 39, 9.5, 10, 0, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#fffae3'
  c.beginPath()
  c.arc(46, 36, 3.1, 0, 2 * Math.PI)
  c.fill()
  c.strokeStyle = '#fffae3'
  c.lineWidth = 3.2
  c.stroke(new Path2D('M34 33 Q44 24 67 21 M317 43 L350 25 M84 48 Q140 43 219 48 T309 44'))
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const bones = new Sprite(new SpriteMaterial({
    map, color: 0xf5ebdc, rotation: .128, depthTest: false, depthWrite: false, toneMapped: false,
  }))
  bones.name = 'FishBones'
  bones.renderOrder = 12
  bones.raycast = () => {}
  return bones
}
