import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { sceneSoundIds, urlFor } from './src/sceneSounds.js'

// The working Blender scene is finder_hybrid.blend. Game assets live in export/ beside web/.
const projectRoot = path.resolve(__dirname, '..')
const version = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12)

function packSounds(plugin) {
  const clips = sceneSoundIds.map(id => {
    const file = path.join(projectRoot, 'export', urlFor(id))
    plugin.addWatchFile(file)
    return fs.readFileSync(file)
  })
  // Compress once even when the static host does not gzip binary assets.
  const source = gzipSync(Buffer.concat(clips))
  const fileName = `assets/scene-sounds-${version(source)}.bin`
  plugin.emitFile({ type: 'asset', fileName, source })
  return { href: './' + fileName, sizes: clips.map(clip => clip.length).join(',') }
}

function sceneAsset() {
  const source = path.join(projectRoot, 'export', 'hybrid.glb')
  let building
  let release
  return {
    name: 'finder-scene',
    configResolved(config) {
      building = config.command === 'build'
    },
    async buildStart() {
      if (!building) return
      this.addWatchFile(source)
      const { packScene } = await import('./build/packScene.js')
      const original = fs.readFileSync(source)
      const bytes = await packScene(original)
      release = {
        href: './hybrid.glb?v=' + version(bytes), size: bytes.length, stream: bytes !== original,
        sounds: packSounds(this),
      }
      // Rollup writes the packed asset over Vite's publicDir copy in the output only.
      this.emitFile({ type: 'asset', fileName: 'hybrid.glb', source: bytes })
    },
    transformIndexHtml() {
      // In dev, re-read the size on every page load after a Blender export.
      const asset = release ?? { href: './hybrid.glb', size: fs.statSync(source).size }
      const tags = [{
        tag: 'link',
        attrs: {
          id: 'finder-scene', rel: 'preload', as: 'fetch', crossorigin: 'anonymous',
          fetchpriority: 'low', href: asset.href, 'data-bytes': String(asset.size),
          ...(asset.stream && { 'data-stream': '1' }),
        },
      }]
      if (asset.sounds) tags.push({
        tag: 'meta',
        attrs: { id: 'finder-sounds', content: asset.sounds.href, 'data-sizes': asset.sounds.sizes },
      })
      return tags
    },
  }
}

// Dev-only: serve ../renders and ../refs under /__ref/ for the reference overlay (key R in ?debug mode).
function serveReferences() {
  return {
    name: 'serve-references',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__ref', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const file = path.resolve(projectRoot, rel)
        const allowed = ['renders', 'refs'].some((d) => file.startsWith(path.join(projectRoot, d) + path.sep))
        if (!allowed || !fs.existsSync(file)) return next()
        res.setHeader('Content-Type', file.endsWith('.png') ? 'image/png' : 'image/jpeg')
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

export default defineConfig({
  // Relative base: the built site works from any sub-folder (GitHub Pages serves it at /elephant-find/).
  base: './',
  plugins: [react(), serveReferences(), sceneAsset()],
  // The GLB is read straight from Blender's export folder: re-export in Blender, reload the page.
  publicDir: path.join(projectRoot, 'export'),
})
