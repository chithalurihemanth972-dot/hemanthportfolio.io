// The landing's pictures, taken inside the street: empty, full of the infected, and Hemanth alone on nothing.
// node scripts/bake-landing.mjs   (the dev server must be running)
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { avif } from './squeeze.mjs'
fs.mkdirSync('public/landing', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] })
// x to the side and how far ahead: a crowd that leaves the middle to Hemanth
const CROWD = { '': [[-1.55, 3.3], [1.5, 3.2], [2.7, 4.3], [-2.75, 4.5], [0.75, 5], [-0.95, 5.4], [3.3, 6.2], [2, 6.4], [-3.4, 6.6], [-1.9, 7.6], [1.2, 8.4], [3.2, 9]], '-tall': [[-0.95, 4.9], [0.95, 5], [-1.8, 6.6], [1.9, 6.8], [0.6, 8], [-0.8, 8.6], [-2.6, 10], [2.7, 10]] }
for (const [suffix, w, h] of [['', 2400, 1000], ['-tall', 800, 1720]]) {
  const p = await b.newPage({ viewport: suffix ? { width: 400, height: 860 } : { width: w, height: h }, deviceScaleFactor: suffix ? 2 : 1 })
  await p.goto('http://localhost:5173/?quality=high#about'); await p.waitForFunction(() => window.__store?.getState().ready, null, { timeout: 45000 }); await p.mouse.move(suffix ? 200 : w / 2, h * 0.3)
  await p.evaluate(() => { location.hash = '' }); await p.waitForTimeout(3500)
  await p.evaluate((crowd) => { const c = __camera.position, W = __game.walkers; W.update = ((run) => function (...a) { const free = this.list.filter((z) => !z.cell); crowd.forEach(([x, d], i) => { const z = free[i % free.length]; if (i >= free.length) return; z.p.x = c.x + x; z.p.z = c.z - d; z.goal = [z.p.x, z.p.z]; z.wait = 9; z.shy = 0; z.fear = 0; z.raid = z.rush = null; z.vel = 0.3; z.heading = Math.atan2(c.x - z.p.x, c.z - z.p.z) }); free.slice(crowd.length).forEach((z) => { z.p.x = 200 }); return run.apply(this, a) })(W.update) }, CROWD[suffix])
  await p.waitForTimeout(2500)
  const shots = await p.evaluate(() => {
    const gl = __gl, scene = __scene, cam = __camera, W = __game.walkers, body = __game.body, torch = []; scene.traverse((o) => { if (o.isSpotLight) torch.push(o) })
    const snap = () => { gl.shadowMap.needsUpdate = true; gl.render(scene, cam); return gl.domElement.toDataURL('image/png').split(',')[1] }, was = torch.map((l) => [l.intensity, l.angle, l.penumbra]), title = scene.getObjectByName('title')
    if (title) title.visible = false
    body.visible = false; W.group.visible = false; for (const l of torch) l.intensity = 0; const dark = snap()
    W.group.visible = true; for (const l of torch) { l.intensity = 34; l.angle = 1.25; l.penumbra = 0.6; l.updateMatrixWorld() } const lit = snap()
    // Hemanth alone, on black and on white: the difference is how see-through each point is.
    torch.forEach((l, i) => { [, l.angle, l.penumbra] = was[i]; l.intensity = 7 }); body.visible = true; const hidden = []
    const keep = new Set(); body.traverse((o) => keep.add(o)); for (let o = body; o; o = o.parent) keep.add(o); scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && !keep.has(o) && o.visible) { hidden.push(o); o.visible = false } })
    const on = (hex) => { gl.setClearColor(hex, 1); return snap() }, black = on(0x000000), white = on(0xffffff); for (const o of hidden) o.visible = true
    return { dark, lit, black, white }
  })
  const raw = async (s) => sharp(Buffer.from(s, 'base64')).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const [B, Wh] = await Promise.all([raw(shots.black), raw(shots.white)]), n = B.info.width * B.info.height, out = Buffer.alloc(n * 4), range = [0, 1, 2].map((k) => Wh.data[k] - B.data[k])
  for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < 3; k++) a = Math.max(a, 1 - (Wh.data[i * 3 + k] - B.data[i * 3 + k]) / range[k]); a = Math.min(1, Math.max(0, a)); if (a < 0.02) { const glow = Math.max(B.data[i * 3], B.data[i * 3 + 1], B.data[i * 3 + 2]); a = glow > 6 ? glow / 255 : 0 } for (let k = 0; k < 3; k++) out[i * 4 + k] = a ? Math.min(255, B.data[i * 3 + k] / a) : 0; out[i * 4 + 3] = Math.round(a * 255) }
  const cut = await sharp(out, { raw: { width: B.info.width, height: B.info.height, channels: 4 } }).png().toBuffer()
  for (const [name, buf, q] of [['dark', Buffer.from(shots.dark, 'base64'), 55], ['lit', Buffer.from(shots.lit, 'base64'), 55], ['hemanth', cut, 66]]) { const o = await avif(buf, null, q); if (o.length < 5000) throw new Error(`${name}: the picture is empty`); fs.writeFileSync(`public/landing/${name}${suffix}.avif`, o); console.log(name + suffix, Math.round(o.length / 1024), 'KB') }
  await p.close()
}
await b.close()
