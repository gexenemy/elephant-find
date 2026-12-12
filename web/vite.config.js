import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

// The working Blender scene is finder_hybrid.blend. Game assets live in export/ beside web/.
const projectRoot = path.resolve(__dirname, '..')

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
      const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
      release = { href: './hybrid.glb?v=' + version, size: bytes.length, stream: bytes !== original }
      // Rollup writes the packed asset over Vite's publicDir copy in the output only.
      this.emitFile({ type: 'asset', fileName: 'hybrid.glb', source: bytes })
    },
    transformIndexHtml() {
      // In dev, re-read the size on every page load after a Blender export.
      const asset = release ?? { href: './hybrid.glb', size: fs.statSync(source).size }
      return [{
        tag: 'link',
        attrs: {
          id: 'finder-scene', rel: 'preload', as: 'fetch', crossorigin: 'anonymous',
          fetchpriority: 'low', href: asset.href, 'data-bytes': String(asset.size),
          ...(asset.stream && { 'data-stream': '1' }),
        },
      }]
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
