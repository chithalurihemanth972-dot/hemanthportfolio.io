// Captures the pictures used while the street loads, and on computers that cannot draw it live.
// Needs the dev server, Chrome and playwright-core: npm i --no-save playwright-core && node scripts/bake-stills.mjs
import fs from 'fs'
import { chromium } from 'playwright-core'
import { avif } from './squeeze.mjs'

const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
await p.goto('http://localhost:5173/?quality=high')
await p.waitForFunction(() => window.__store?.getState().ready, null, { timeout: 45000 })
await p.click('text=Skip the intro')
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}body *{visibility:hidden}canvas{visibility:visible!important}main canvas{visibility:hidden!important}' })
const [part, parts] = (process.argv[2] || '0/1').split('/').map(Number) // e.g. 0/2 and 1/2 run side by side
const stops = (await p.evaluate(async () => Object.entries((await import('/src/world/places.js')).SPOTS).map(([id, s]) => [id, s.side]))).filter((_, i) => i % parts === part)
for (const [id, side] of stops) {
  await p.evaluate((id) => window.__store.getState().open(...(/^(home|projects|about|skills|more)-/.test(id) ? id.split(/-(.*)/).slice(0, 2) : [id])), id)
  await p.mouse.move(side === 'right' ? 450 : 1150, 470); await p.waitForTimeout(2900)
  const buf = await avif(await p.screenshot(), null, 62); if (buf.length < 15000) throw new Error(`${id}: the picture is empty`)
  fs.writeFileSync(new URL(`../public/stills/${id}.avif`, import.meta.url), buf); console.log(id, Math.round(buf.length / 1024), 'KB')
}
await b.close()
