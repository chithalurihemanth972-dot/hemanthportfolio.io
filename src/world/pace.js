import * as THREE from 'three'
import { SPOTS } from './places.js'

// Keeping it smooth on any computer. Each step down draws less, in the order people notice least:
// dpr: sharpness. plants: how much grass and ivy. rest: extra frames between shadow updates. tiny: things smaller than this on screen are left out.
export const LEVELS = [
  { dpr: 1, plants: 1, rest: 0, tiny: 0.0035 },
  { dpr: 0.85, plants: 0.65, rest: 2, tiny: 0.006 },
  { dpr: 0.72, plants: 0.4, rest: 4, tiny: 0.009 },
  { dpr: 0.6, plants: 0.2, rest: 8, tiny: 0.013 },
  { dpr: 0.48, plants: 0.08, rest: 14, tiny: 0.018 },
]
const LAST = LEVELS.length - 1
// at: the level in use. want: where it should go; sharpness and plants wait for a dark moment, so nothing blinks in view.
export const pace = { at: 0, want: 0, ...LEVELS[0] }
export const settleOn = (n) => { pace.at = pace.want = n; Object.assign(pace, LEVELS[n]) }
export const ease = (n) => { pace.want = Math.min(LAST, n); pace.rest = LEVELS[pace.want].rest; pace.tiny = LEVELS[pace.want].tiny }

// Leaves out what is too small to see: from the street, the hundred little things inside each room.
export class Tiny {
  constructor(roots) {
    this.list = []; this.n = 0; const box = new THREE.Vector3()
    for (const r of roots) r.traverse((o) => { if (!(o.isMesh || o.isSprite) || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = o.getWorldScale(box), k = g.boundingSphere.radius * Math.max(s.x, s.y, s.z); if (k > 0 && k < 2.5) this.list.push([o, k, o.layers.mask]) })
  }
  update(camera, every = 5) {
    if (this.n++ % every) return
    const { x, y, z } = camera.position, zoom = 54 / camera.fov
    for (const [o, r, m] of this.list) { const e = o.matrixWorld.elements, d = Math.hypot(e[12] - x, e[13] - y, e[14] - z), k = (r / d) * zoom; o.layers.mask = k > pace.tiny * (o.layers.mask ? 0.85 : 1) ? m : 0 }
  }
  all() { for (const [o, , m] of this.list) o.layers.mask = m }
}

// Behind the opening screen: draws the heaviest places for real, waits for the graphics card to finish, and picks the first level that is quick enough.
export async function measure(gl, scene, apply, tiny, { goal = 15, onHall } = {}) {
  const eye = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 420), ctx = gl.getContext(), px = new Uint8Array(4), log = [], took = []; eye.rotation.order = 'YXZ'
  const run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { gl.shadowMap.needsUpdate = i % (3 + pace.rest) === 0; gl.render(scene, eye) } ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); return (performance.now() - t) / n }
  const time = async (name) => { // several frames in one go, the way they really follow each other
    const S = SPOTS[name], x = S.look.x - S.pos.x, y = S.look.y - S.pos.y, z = S.look.z - S.pos.z, all = []; onHall(S.room === 'lab')
    eye.position.copy(S.pos); eye.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0); eye.updateMatrixWorld(); tiny.n = 0; tiny.update(eye)
    for (let i = 0; i < 4; i++) { const ms = run(i ? 4 : 1); if (i) all.push(ms); await new Promise((r) => setTimeout(r)); if (ms > 60 && i) break }
    return Math.min(...all)
  }
  settleOn(0); apply(); for (let i = 0; i < 12; i++) { run(1); await new Promise((r) => setTimeout(r)) } // the card needs a moment to get up to speed
  for (let n = 0; n <= LAST; n++) {
    settleOn(n); apply(); took[n] = Math.max(await time('home'), await time('skills'), await time('projects')); log.push(took[n].toFixed(1))
    if (took[n] <= goal) break
  }
  // None is quick enough: do not give up sharpness that buys nothing.
  const best = Math.min(...took), at = took.at(-1) <= goal ? took.length - 1 : took.findIndex((t) => t <= best * 1.1)
  settleOn(at); onHall(false); console.info(`Smoothness check, ms a frame from the best picture down: ${log.join(', ')}. Using ${at}`)
  return took[at]
}

// Watches the real frame rate afterwards. Two slow stretches in a row: one level down. Still crawling at the lowest: give up on live 3D.
export class Watch {
  constructor() { this.t = 0; this.n = 0; this.slow = 0; this.crawl = 0; this.gaps = 0; this.hopeless = false }
  frame(dt) {
    if (dt > 0.4) { this.t = this.n = 0; if (++this.gaps > 5) this.hopeless = true; return } // once: another tab, or a single hitch
    this.gaps = 0
    this.t += dt; this.n++; if (this.t < 1.5) return
    const fps = this.n / this.t; this.t = this.n = 0; this.slow = fps < 47 ? this.slow + 1 : 0; this.crawl = fps < 17 ? this.crawl + 1 : 0
    if (this.slow >= 2 && pace.want < LAST) { this.slow = -1; ease(pace.want + 1) }
    if (this.crawl >= 4 && pace.want === LAST) this.hopeless = true
  }
}
