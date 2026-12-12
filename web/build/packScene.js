// Build-time only. Preserve the Blender export and all referenced geometry/animation bytes.
import sharp from 'sharp'

const WEBP = 'EXT_texture_webp'
const align4 = n => Math.ceil(n / 4) * 4

async function losslessWebp(png) {
  const image = sharp(png)
  const meta = await image.metadata()
  if (meta.depth !== 'uchar' || meta.hasProfile || meta.orientation || meta.pages > 1) return

  const webp = await image.clone().webp({ lossless: true, effort: 4 }).toBuffer()
  if (webp.length >= png.length) return

  // Some encoders discard RGB values under fully transparent pixels, even in lossless mode.
  const rgba = input => input.ensureAlpha().raw().toBuffer()
  const original = await rgba(image)
  const decoded = await rgba(sharp(webp))
  if (original.equals(decoded)) return webp
}

function readScene(file) {
  const jsonSize = file.readUInt32LE(12)
  const binHeader = 20 + jsonSize
  if (file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2 ||
      file.readUInt32LE(8) !== file.length || file.toString('ascii', 16, 20) !== 'JSON' ||
      file.readUInt32LE(binHeader + 4) !== 0x004e4942 ||
      binHeader + 8 + file.readUInt32LE(binHeader) !== file.length) {
    throw new Error('Expected a GLB 2.0 scene with one JSON and one BIN chunk')
  }
  const doc = JSON.parse(file.toString('utf8', 20, binHeader))
  return { doc, bin: file.subarray(binHeader + 8) }
}

function writeScene(doc, parts) {
  const json = Buffer.from(JSON.stringify(doc))
  const jsonSize = align4(json.length)
  const binHeader = 20 + jsonSize
  const binSize = doc.buffers[0].byteLength
  const out = Buffer.alloc(binHeader + 8 + binSize)
  out.write('glTF')
  out.writeUInt32LE(2, 4)
  out.writeUInt32LE(out.length, 8)
  out.writeUInt32LE(jsonSize, 12)
  out.write('JSON', 16)
  json.copy(out, 20)
  out.fill(0x20, 20 + json.length, binHeader)
  out.writeUInt32LE(binSize, binHeader)
  out.writeUInt32LE(0x004e4942, binHeader + 4)
  parts.forEach((bytes, i) => bytes.copy(out, binHeader + 8 + doc.bufferViews[i].byteOffset))
  return out
}

export async function packScene(file) {
  const { doc, bin } = readScene(file)
  // Only rewrite the layout used by our Blender export. Other extensions may
  // address BIN directly, independently of accessors, sparse data and images.
  const known = [WEBP, 'KHR_lights_punctual', 'KHR_materials_transmission',
    'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_materials_ior']
  if (doc.buffers.length !== 1 || doc.buffers[0].uri ||
      doc.extensionsUsed?.some(name => !known.includes(name))) {
    console.warn('Unrecognized scene layout. Keeping original GLB.')
    return file
  }

  const refs = []
  for (const a of doc.accessors) {
    if (a.bufferView != null) refs.push(a)
    if (a.sparse) refs.push(a.sparse.indices, a.sparse.values)
  }
  const used = new Set(refs.map(ref => ref.bufferView))
  const replacements = new Map()
  const converted = new Set()
  for (const [index, image] of doc.images.entries()) {
    if (image.bufferView == null) continue
    const id = image.bufferView
    refs.push(image)
    if (!used.has(id) && image.mimeType === 'image/png') {
      const { byteOffset = 0, byteLength } = doc.bufferViews[id]
      const webp = await losslessWebp(bin.subarray(byteOffset, byteOffset + byteLength))
      if (webp) replacements.set(id, webp)
    }
    used.add(id)
    if (replacements.has(id)) {
      image.mimeType = 'image/webp'
      converted.add(index)
    }
  }
  if (converted.size) {
    for (const texture of doc.textures) {
      if (!converted.has(texture.source)) continue
      texture.extensions ??= {}
      texture.extensions[WEBP] = { source: texture.source }
      delete texture.source
    }
    for (const key of ['extensionsUsed', 'extensionsRequired']) {
      doc[key] = [...new Set([...(doc[key] ?? []), WEBP])]
    }
  }

  const ids = new Map()
  const parts = []
  const oldCount = doc.bufferViews.length
  doc.bufferViews = doc.bufferViews.filter((view, id) => {
    if (!used.has(id)) return false
    const { byteOffset = 0, byteLength } = view
    if (view.buffer !== 0 || byteOffset + byteLength > bin.length) throw new Error('Invalid GLB bufferView ' + id)
    const data = replacements.get(id) ?? bin.subarray(byteOffset, byteOffset + byteLength)
    ids.set(id, parts.length)
    parts.push(data)
    view.byteLength = data.length
    return true
  })
  for (const ref of refs) {
    if (!ids.has(ref.bufferView)) throw new Error('Missing GLB bufferView ' + ref.bufferView)
    ref.bufferView = ids.get(ref.bufferView)
  }
  // Keep view indices stable, but put the bytes needed for meshes and animations
  // before the images. The browser can then compile the real scene during transfer.
  const images = new Set(doc.images.map(image => image.bufferView))
  const order = parts.map((_, i) => i).sort((a, b) => Number(images.has(a)) - Number(images.has(b)))
  let offset = 0
  for (const id of order) {
    doc.bufferViews[id].byteOffset = offset
    offset += align4(parts[id].length)
  }
  doc.buffers[0].byteLength = offset
  const packed = writeScene(doc, parts)
  if (packed.length >= file.length) return file
  console.log(`hybrid.glb: ${file.length} -> ${packed.length} bytes, ${converted.size} lossless WebP, ${oldCount - ids.size} unused views removed`)
  return packed
}
