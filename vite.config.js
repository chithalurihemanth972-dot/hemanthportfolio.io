import fs from 'node:fs'
import zlib from 'node:zlib'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Link previews on LinkedIn and WhatsApp need the picture's full address. Vercel gives it at build time; elsewhere set SITE_URL.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL, site = (process.env.SITE_URL || (host ? `https://${host}` : '')).replace(/\/$/, '')
const preview = { name: 'preview', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) }

// The physics library carries its 3 MB engine as text inside the code. Take it out: a file of its own, squeezed, loaded beside everything else.
const ENGINE = new URL('./node_modules/@dimforge/rapier3d-compat/dist/rapier_wasm3d_bg.wasm', import.meta.url), PACKED = new URL('./public/kit/physics.bin', import.meta.url)
const physics = {
  name: 'physics', enforce: 'pre',
  configResolved() { const raw = fs.readFileSync(ENGINE); if (!fs.existsSync(PACKED) || !zlib.gunzipSync(fs.readFileSync(PACKED)).equals(raw)) fs.writeFileSync(PACKED, zlib.gzipSync(raw, { level: 9 })) },
  transform(code, id) {
    if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs/.test(id)) return
    const from = code.search(/\w+\.toByteArray\("AGFzbQ/), to = code.indexOf('").buffer', from); if (from < 0 || to < 0) throw new Error('The physics library changed: check vite.config.js')
    return { code: `import { take as takeFile } from '/src/world/files.js';${code.slice(0, from)}takeFile('/kit/physics.bin')${code.slice(to + 9)}`, map: null }
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preview, physics],
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
  // The 3D bundle is lazy-loaded on purpose, so its size does not block the page.
  build: { chunkSizeWarningLimit: 1500 },
})
