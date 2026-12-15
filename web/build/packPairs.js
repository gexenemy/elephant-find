// Run "node build/packPairs.js" from web/ after changing the original artwork.
// Prepaint the static pieces once. The browser only moves them during a round.
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

const file = name => fileURLToPath(new URL('../src/' + name, import.meta.url))
const lights = ['#ffd053', '#ff8b38', '#ffd65e', '#ff5943', '#ffe079', '#7ce6a0', '#ffd359', '#ffa232']

// Keep the radial glow and the four-pointed sparkle in a single strip, in wire order.
const strip = `<svg xmlns="http://www.w3.org/2000/svg" width="${lights.length * 200}" height="200"
    viewBox="0 0 ${lights.length * 100} 100">
  ${lights.map((color, i) => `<g transform="translate(${i * 100})">
    <radialGradient id="l${i}" r="70.71%">
      <stop offset=".04" stop-color="#ffffe3"/>
      <stop offset=".10" stop-color="${color}"/>
      <stop offset=".64" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <rect width="100" height="100" fill="url(#l${i})"/>
    <path transform="translate(32 32) scale(.36)" fill="#ffffe5" d="M50 0L56 42L100 50L56 58L50 100L44 58L0 50L44 42Z"/>
  </g>`).join('')}
</svg>`

const lossless = { lossless: true, effort: 6 }
await sharp(file('pairs-back.svg'), { density: 216 }).resize(480, 642)
  .webp(lossless).toFile(file('pairs-back.webp'))
await sharp(Buffer.from(strip)).webp({ quality: 94, alphaQuality: 100, smartSubsample: true })
  .toFile(file('pairs-lights.webp'))
await sharp(file('pairs-cat.svg')).webp(lossless).toFile(file('pairs-cat.webp'))

// Avoid rasterizing a gradient inside a rounded clip on the first frame.
const exit = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="96">
  <linearGradient id="wood" x2="0" y2="1">
    <stop stop-color="#502616"/><stop offset="1" stop-color="#270e0a"/>
  </linearGradient>
  <rect width="1" height="96" fill="url(#wood)"/>
</svg>`
await sharp(Buffer.from(exit)).webp(lossless).toFile(file('pairs-exit.webp'))

// The box follows the flip in 3D. Keep its centre clear like the original outer shadow.
// At a 1440px table width, .45cqw offset = 6.48px and .65cqw blur = 4.68px sigma.
async function cardShadow(width, height, name) {
  const pad = 18 // 1.25cqw on each side
  const rect = (dy, opacity) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width + 2 * pad}" height="${height + 2 * pad}">
    <rect x="${pad}" y="${pad + dy}" width="${width}" height="${height}"
      rx="${width * .12}" ry="${height * .09}" fill="#280301" fill-opacity="${opacity}"/>
  </svg>`)
  await sharp(rect(6.48, 2 / 3)).blur(4.68)
    .composite([{ input: rect(0, 1), blend: 'dest-out' }])
    .webp(lossless).toFile(file(name))
}

await cardShadow(216, 289, 'pairs-shadow.webp')
await cardShadow(333, 446, 'pairs-shadow-tall.webp')

// Stretch the same warm light with the hearth. The ellipse reaches the farthest
// corner. Extra stops approximate the CSS ramp in premultiplied sRGB.
const warmth = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="160" viewBox="0 0 1 1" preserveAspectRatio="none">
  <radialGradient id="warm" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${Math.SQRT2}"
      gradientTransform="translate(.98 .43) scale(.98 .57)">
    <stop stop-color="#ffbd50" stop-opacity=".4"/>
    <stop offset=".18" stop-color="#ffab3c" stop-opacity="${4 / 15}"/>
    <stop offset=".27" stop-color="#ff9928" stop-opacity=".2"/>
    <stop offset=".36" stop-color="#ff7500" stop-opacity="${2 / 15}"/>
    <stop offset=".7" stop-color="#ff7500" stop-opacity="0"/>
  </radialGradient>
  <rect width="1" height="1" fill="url(#warm)"/>
</svg>`
await sharp(Buffer.from(warmth)).webp(lossless).toFile(file('pairs-warmth.webp'))

// Both 38px room shortcuts share the same 120-unit frame. Keep the gradients
// in the artwork and rasterize them together at 4x instead of on first exit.
const frame = await readFile(file('reward-frame.svg'), 'utf8')
for (const name of ['pairs-button', 'postcard-button']) {
  const icon = await readFile(file(name + '.svg'), 'utf8')
  const svg = frame.replace('</svg>', icon.replace(/^<svg[^>]*>/, ''))
  await sharp(Buffer.from(svg), { density: 288 }).resize(152, 152)
    .webp(lossless).toFile(file(name + '.webp'))
}
