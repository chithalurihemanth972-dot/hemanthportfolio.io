// Bakes the surface recipes to AVIF. Needs the dev server running, Chrome, and playwright-core:
//   npm i --no-save playwright-core && node scripts/bake-surfaces.mjs
import fs from 'fs'
import { chromium } from 'playwright-core'
import { avif } from './squeeze.mjs'

const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage()
await p.goto('http://localhost:5173/favicon.svg')
const names = await p.evaluate(async () => (await import('/scripts/surfaces.js')).TEXTURE_NAMES)
let total = 0
await Promise.all([...names, 'grime'].map(async (name) => {
  const out = await p.evaluate(async (name) => {
    const m = await import('/scripts/surfaces.js'), maps = name === 'grime' ? m.paintGrime() : m.paintSurface(name), files = {}
    for (const [i, kind] of ['color', 'normal', 'rough'].entries()) {
      if (!maps[i]) continue
      const n = Math.sqrt(maps[i].length / 4), src = new OffscreenCanvas(n, n), px = new Uint8ClampedArray(maps[i])
      for (let k = 3; k < px.length; k += 4) px[k] = 255
      src.getContext('2d').putImageData(new ImageData(px, n, n), 0, 0)
      for (const size of name === 'grime' ? [n] : [1024, 512]) {
        if (kind === 'rough' && size === 1024) continue
        const c = new OffscreenCanvas(size, size); c.getContext('2d').drawImage(src, 0, 0, size, size)
        const a = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
        let s = ''; for (let k = 0; k < a.length; k += 8192) s += String.fromCharCode(...a.subarray(k, k + 8192))
        files[name === 'grime' ? 'grime' : `${name}-${kind}-${size}`] = btoa(s)
      }
    }
    return files
  }, name)
  for (const [f, data] of Object.entries(out)) { const buf = await avif(Buffer.from(data, 'base64'), null, /normal/.test(f) ? 60 : 58); total += buf.length; fs.writeFileSync(new URL(`../public/surfaces/${f}.avif`, import.meta.url), buf) }
}))
console.log(names.join(), Math.round(total / 1024), 'KB in total'); await b.close()
