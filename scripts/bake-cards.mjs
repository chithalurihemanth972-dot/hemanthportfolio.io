// The photographs on the wall of the hideout: one picture of each build, taken inside this world. Hemanth's own (hemanth.webp) is a crop of a real photograph.
// Needs the dev server, Chrome and playwright-core: node scripts/bake-cards.mjs
import fs from 'fs'
import { chromium } from 'playwright-core'

const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })
await p.goto('http://localhost:5173/?quality=high#contact'); await p.waitForFunction(() => window.__store?.getState().ready, null, { timeout: 45000 })
await p.addStyleTag({ content: 'body *{visibility:hidden}canvas{visibility:visible!important}main canvas{visibility:hidden!important}' })
fs.mkdirSync(new URL('../public/cards/', import.meta.url), { recursive: true })
const save = async (name, clip, w, h) => {
  const png = (await p.screenshot({ clip })).toString('base64')
  const webp = await p.evaluate(async ([d, w, h]) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.filter = 'saturate(.75) contrast(1.05)'; x.drawImage(i, 0, 0, w, h); return c.toDataURL('image/webp', 0.86).split(',')[1] }, [png, w, h])
  fs.writeFileSync(new URL(`../public/cards/${name}.webp`, import.meta.url), Buffer.from(webp, 'base64')); console.log(name)
}
const target = (id) => p.evaluate(async (id) => { const { TARGETS } = await import('/src/world/places.js'), p = TARGETS[id].clone(), v = (id.startsWith('bench') ? p.setY(1.15) : p).project(__camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] }, id)
for (const [id, key, w] of [['clinexus', 'clinexus', 560], ['shieldcv', 'shieldcv', 620], ['secureverify', 'secureverify', 620], ['agnirakshak', 'bench-agnirakshak', 330], ['line-follower', 'bench-line-follower', 330], ['face-security', 'bench-face-security', 330]]) {
  await p.evaluate((id) => { __store.getState().open(id); __game.body.traverse((o) => { if (o.isMesh || o.isSprite) o.layers.set(5) }) }, id); await p.waitForTimeout(2600)
  const [x, y] = await target(key), h = (w * 2) / 3; await save(id, { x: Math.max(0, Math.min(1600 - w, x - w / 2)), y: Math.max(0, Math.min(900 - h, y - h / 2)), width: w, height: h }, 348, 232)
}
await b.close()
