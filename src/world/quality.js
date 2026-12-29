// Tiers decide which models and pictures are loaded. ?quality=high|medium|low|cpu|stills forces one.
// How sharp and how full the picture is gets fitted to the computer afterwards, see pace.js.
// cpu is for machines with no usable GPU, where the browser draws 3D in software.
export const TIERS = {
  high: { dpr: 2, grass: 1, ivy: 1, dust: 700, herd: 18, props: 1, shadow: [4096, 44, 1], textures: 1024, antialias: true },
  medium: { dpr: 1.35, grass: 0.55, ivy: 0.7, dust: 350, herd: 15, props: 1, shadow: [2048, 34, 1], textures: 1024, antialias: true },
  low: { dpr: 1.6, grass: 0.25, ivy: 0.35, dust: 120, herd: 9, props: 0.6, shadow: [1024, 26, 3], textures: 512, small: true, antialias: true },
  cpu: { dpr: 0.55, grass: 0.05, ivy: 0.08, dust: 0, herd: 4, props: 0.4, shadow: null, textures: 512, antialias: false, lite: true },
}

// Waking the graphics card takes up to half a second. A worker does it, so the opening screen keeps moving.
let card // its name; undefined: not asked yet
const ASK = `const g = new OffscreenCanvas(1, 1).getContext('webgl2'); let n = null; if (g) { const i = g.getExtension('WEBGL_debug_renderer_info'); n = i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; const l = g.getExtension('WEBGL_lose_context'); l && l.loseContext() } postMessage(n)`
export const scout = () => new Promise((done) => {
  try {
    const url = URL.createObjectURL(new Blob([ASK], { type: 'text/javascript' })), w = new Worker(url), end = (n) => { clearTimeout(late); w.terminate(); URL.revokeObjectURL(url); if (typeof n === 'string') card = n; done() }, late = setTimeout(end, 3000)
    w.onmessage = (e) => end(e.data); w.onerror = () => end()
  } catch { done() }
})
function name() { // asked here directly where workers cannot
  if (card !== undefined) return card
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return (card = null)
  const info = gl.getExtension('WEBGL_debug_renderer_info'); card = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
  gl.getExtension('WEBGL_lose_context')?.loseContext(); return card
}

// A computer that turned out slow last time gets the light files from the start.
const store = { get: () => { try { return localStorage.getItem('light') } catch { return null } }, set: (v) => { try { v ? localStorage.setItem('light', v) : localStorage.removeItem('light') } catch { /* private window */ } } }
export const remember = (slow) => store.set(slow ? name() || 'unknown' : null)

// Returns null when WebGL does not work at all.
let picked
export const pickTier = () => (picked === undefined ? (picked = look()) : picked)
function look() {
  const card = name(); if (card === null) return null
  const forced = new URLSearchParams(location.search).get('quality')
  if (TIERS[forced]) return forced
  if (/swiftshader|llvmpipe|basic render|software|warp/i.test(card)) return 'cpu'
  if (matchMedia('(pointer: coarse)').matches || innerWidth < 700) return 'low'
  if (/RTX|GTX 1[06]|Radeon RX|Apple M|Arc\W+[AB]\d/i.test(card)) return 'high'
  if (/Intel.*\b(U?HD) Graphics|Radeon\(TM\) (R\d|HD|Vega [3-6]\b)|GeForce (MX1|9[0-4]0M|8\d\dM)/i.test(card) || store.get() === (card || 'unknown')) return 'low'
  return 'medium'
}
