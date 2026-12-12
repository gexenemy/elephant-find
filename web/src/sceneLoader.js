import { Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const link = document.getElementById('finder-scene')
export const GLB_URL = link?.getAttribute('href') ?? 'hybrid.glb'
const sceneBytes = Number(link?.dataset.bytes) || 0

// Content-Length on Pages describes the gzip stream. Progress counts decoded bytes.
export function reportProgress({ loaded, decodedSize, done = false }) {
  const detail = { loaded, total: done ? loaded : decodedSize ?? sceneBytes, done }
  window.__finderProgress = { ...detail, n: (window.__finderProgress?.n ?? 0) + 1 }
  window.dispatchEvent(new CustomEvent('finder:progress', { detail }))
}

export class SceneLoader extends GLTFLoader {
  load(url, onLoad, onProgress, onError) {
    // Vite serves Blender's unmodified, interleaved file during development.
    if (link?.dataset.stream !== '1' || !window.ReadableStream) {
      return super.load(url, onLoad, onProgress, onError)
    }
    this.manager.itemStart(url)
    loadPackedScene(url, onProgress).then(gltf => {
      onLoad(gltf)
      // The scene has been handed to React. FinderScene handles subsequent
      // texture errors, so never call both onLoad and onError for one request.
      return gltf.imagesReady?.catch(() => this.manager.itemError(url))
    }, error => {
      this.manager.itemError(url)
      onError?.(error)
    }).finally(() => this.manager.itemEnd(url))
  }

  parse(data, ...args) {
    reportProgress({ loaded: data.byteLength, done: true })
    return super.parse(data, ...args)
  }
}

// A single fetch consumes the HTML preload. Resolve each bufferView once its last
// byte arrives. GLTFLoader can build the real scene before it has all the images.
async function loadPackedScene(url, onProgress) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Scene download failed (${response.status})`)
  const reader = response.body?.getReader()
  if (!reader) return new SceneLoader().parseAsync(await response.arrayBuffer(), '')

  let bytes = new Uint8Array(20)
  let loaded = 0
  let failure
  const waiting = new Set()
  const images = []
  const range = (start, end) => {
    if (failure) return Promise.reject(failure)
    if (end > bytes.length) return Promise.reject(new Error('Invalid scene range'))
    if (loaded >= end) return Promise.resolve(bytes.buffer.slice(start, end))
    return new Promise((resolve, reject) => waiting.add({ start, end, resolve, reject }))
  }

  async function pump() {
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (loaded < 20 && loaded + value.length >= 20) {
          // A cached HTML page may describe a different release. Trust the GLB
          // header itself, even when it is split across transport chunks.
          bytes.set(value.subarray(0, 20 - loaded), loaded)
          const header = new DataView(bytes.buffer)
          if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
              header.getUint32(16, true) !== 0x4e4f534a) throw new Error('Invalid GLB header')
          bytes = new Uint8Array(header.getUint32(8, true))
          bytes.set(new Uint8Array(header.buffer))
        }
        bytes.set(value, loaded)
        loaded += value.length
        if (loaded < 20) continue
        onProgress?.({ loaded, decodedSize: bytes.length })
        for (const view of waiting) {
          if (loaded < view.end) continue
          waiting.delete(view)
          view.resolve(bytes.buffer.slice(view.start, view.end))
        }
      }
      if (loaded < 20 || loaded !== bytes.length) throw new Error('Incomplete scene download')
      reportProgress({ loaded, done: true })
    } catch (error) {
      failure = error
      for (const view of waiting) view.reject(error)
      waiting.clear()
      await reader.cancel().catch(() => {})
    }
  }
  const download = pump()
  const header = new DataView(await range(0, 20))
  const jsonEnd = 20 + header.getUint32(12, true)
  const bin = jsonEnd + 8
  const metadata = await range(20, bin)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(metadata, 0, jsonEnd - 20)))
  const chunk = new DataView(metadata, jsonEnd - 20)
  if (chunk.getUint32(4, true) !== 0x004e4942 || bin + chunk.getUint32(0, true) !== bytes.length) {
    throw new Error('Invalid GLB binary chunk')
  }
  const loader = new GLTFLoader()
  loader.register(parser => {
    // Let Three set up UVs, samplers, colour spaces and WebP normally. Only the
    // pixels are deferred. Material clones and shader hooks keep the same Texture.
    const loadImage = parser.loadImageSource.bind(parser)
    parser.loadImageSource = (...args) => {
      const texture = new Texture()
      images.push(loadImage(...args).then(source => {
        texture.image = source.image
        texture.userData = source.userData
        texture.needsUpdate = true
      }).catch(error => { failure ??= error }))
      return Promise.resolve(texture)
    }
    return {
      name: 'FinderStream',
      loadBufferView(index) {
        const { byteOffset = 0, byteLength } = doc.bufferViews[index]
        return range(bin + byteOffset, bin + byteOffset + byteLength)
      },
    }
  })
  const gltf = await loader.parseAsync(doc, '')
  gltf.imagesReady = Promise.all([download, ...images]).then(() => {
    bytes = null
    if (failure) throw failure
  })
  return gltf
}
