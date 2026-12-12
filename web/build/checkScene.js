// Run after "npm run build". Compare the actual release files with the Blender export.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import { sceneSoundIds, urlFor } from '../src/sceneSounds.js'

const hash = data => createHash('sha256').update(data).digest('hex')

// Replace storage offsets with content hashes before comparing the two graphs.
async function graph(file, streamed = false) {
  const end = 20 + file.readUInt32LE(12)
  const doc = JSON.parse(file.toString('utf8', 20, end))
  const bin = file.subarray(end + 8)
  assert.equal(file.readUInt32LE(8), file.length)
  assert.equal(file.readUInt32LE(end + 4), 0x004e4942)
  assert.equal(bin.length, file.readUInt32LE(end))
  const bytes = doc.bufferViews.map(({ byteOffset = 0, byteLength }) => {
    assert.equal(byteOffset % 4, 0)
    assert.ok(byteOffset + byteLength <= bin.length)
    return bin.subarray(byteOffset, byteOffset + byteLength)
  })
  const firstImage = streamed ? Math.min(...doc.images.map(i => doc.bufferViews[i.bufferView].byteOffset)) : Infinity
  for (const a of doc.accessors) {
    for (const ref of [a, a.sparse?.indices, a.sparse?.values]) {
      if (ref?.bufferView == null) continue
      const { byteOffset, ...view } = doc.bufferViews[ref.bufferView]
      assert.ok((byteOffset ?? 0) + view.byteLength <= firstImage, 'Geometry must precede textures')
      ref.bufferView = { ...view, hash: hash(bytes[ref.bufferView]) }
    }
  }
  for (const image of doc.images) {
    const data = bytes[image.bufferView]
    if (image.mimeType === 'image/png' || image.mimeType === 'image/webp') {
      const { data: pixels, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      image.bufferView = [info.width, info.height, hash(pixels)]
      delete image.mimeType
    } else image.bufferView = hash(data)
  }
  for (const texture of doc.textures) {
    if (!texture.extensions?.EXT_texture_webp) continue
    texture.source = texture.extensions.EXT_texture_webp.source
    delete texture.extensions.EXT_texture_webp
    if (!Object.keys(texture.extensions).length) delete texture.extensions
  }
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    doc[key] = (doc[key] ?? []).filter(name => name !== 'EXT_texture_webp')
  }
  delete doc.bufferViews
  delete doc.buffers[0].byteLength
  return doc
}

const source = readFileSync('../export/hybrid.glb')
const packed = readFileSync('dist/hybrid.glb')
const html = readFileSync('dist/index.html', 'utf8')
assert.ok(html.includes('href="./hybrid.glb?v=' + hash(packed).slice(0, 12) + '"'))
assert.ok(html.includes('data-bytes="' + packed.length + '"'))
assert.ok(packed.length <= source.length)
const streamed = html.includes('data-stream="1"')
assert.equal(streamed, packed.length < source.length)
const result = await graph(packed, streamed)
assert.deepEqual(result, await graph(source))
console.log('Verified scene preload, geometry, animations and all %d images.', result.images.length)

const soundTag = html.match(/<meta id="finder-sounds"[^>]+>/)?.[0]
assert.ok(soundTag, 'Missing sound pack')
const name = soundTag.match(/content="\.\/(assets\/scene-sounds-[a-f0-9]{12}\.bin)"/)?.[1]
assert.ok(name, 'Missing versioned sound URL')
const compressed = readFileSync('dist/' + name)
assert.equal(name, 'assets/scene-sounds-' + hash(compressed).slice(0, 12) + '.bin')
const sounds = gunzipSync(compressed)
const sizes = soundTag.match(/data-sizes="([0-9,]+)"/)[1].split(',').map(Number)
assert.equal(sizes.length, sceneSoundIds.length)
let offset = 0
for (const [i, id] of sceneSoundIds.entries()) {
  const file = urlFor(id)
  const original = readFileSync('../export/' + file)
  assert.ok(original.equals(sounds.subarray(offset, offset + sizes[i])), file)
  assert.ok(original.equals(readFileSync('dist/' + file)), 'Missing or changed fallback: ' + file)
  offset += sizes[i]
}
assert.equal(offset, sounds.length)
console.log('Verified all %d sounds and individual fallback files.', sizes.length)
