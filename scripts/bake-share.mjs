// The picture LinkedIn and WhatsApp show with the link: the real home page at 1200x630, without its menu and buttons.
// node scripts/bake-share.mjs   (the dev server must be running)
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto('http://localhost:5173/#about'); await p.waitForFunction(() => window.__store?.getState().ready, null, { timeout: 45000 })
await p.evaluate(() => { location.hash = '' }); await p.addStyleTag({ content: '.look header, .look main button { display: none !important }' }); await p.waitForTimeout(3500)
await p.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86 }); await b.close()
