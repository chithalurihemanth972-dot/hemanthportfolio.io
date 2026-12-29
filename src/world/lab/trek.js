import * as THREE from 'three'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { LAB, toWorld } from '../places.js'
import { haulPose } from '../figure.js'

const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t) }
const say = (text) => useStore.setState({ say: text }), PACE = 7.8, DEEP = 42
const v = new THREE.Vector3(), w = new THREE.Vector3()

// The way into the lab: a run down the street behind Hemanth, a steel door, and a lift down into the hall.
// It drives the camera (c, from Rig.jsx) and says how dark it is and whether the torch is on.
export class Trek {
  constructor(game, pos) {
    this.game = game; this.phase = 'run'; this.t = 0; this.s = 0; this.v = 0; this.power = 1; this.dark = 0; this.shake = 0; this.fov = 62; this.indoor = false; this.done = false; this.wild = []
    const { nav } = game, front = toWorld('projects', [0.4, 0, 3.4]), dist = nav.flood(front.x, front.z), way = nav.path(dist, pos.x, pos.z), pts = [new THREE.Vector3(pos.x, 0, pos.z)]
    for (let i = 6; i < way.length - 3; i += 6) pts.push(new THREE.Vector3(way[i][0], 0, way[i][1]))
    pts.push(front, toWorld('projects', [0.2, 0, -3.5])); this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); this.len = this.curve.getLength()
    for (let m = 21, i = 0; m < this.len - 13; m += 11.5, i++) this.wild.push({ at: m, side: i % 2 ? 1 : -1 })
    say('Run. Stay behind me.')
  }
  at(s, side, out) { const u = clamp(s / this.len); this.curve.getPointAt(u, out); if (side) { this.curve.getTangentAt(u, w); out.x += -w.z * side; out.z += w.x * side } return out }
  on(m, dt) { return this.t - dt < m && this.t >= m }

  update(dt, c) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.2); this[this.phase](dt, c)
  }
  next(phase) { this.phase = phase; this.t = 0 }

  run(dt, c) {
    const { walkers, nav } = this.game, left = this.len - this.s
    if (live.grab) { live.grab = 0; this.v = 1.2; this.shake = 0.9; live.audio.wrong(); say('Get off them! Keep the light up!') }
    this.v += (PACE * (left < 5 ? 0.75 : 1) - this.v) * (1 - Math.exp(-dt * 1.9)); this.s = Math.min(this.len, this.s + this.v * dt)
    this.at(this.s, 0, v); c.pos.set(v.x, 1.7, v.z); this.at(this.s + 6, 0, v); const to = Math.atan2(-(v.x - c.pos.x), -(v.z - c.pos.z)); if (left > 1) c.yaw += (near(c.yaw, to) - c.yaw) * (1 - Math.exp(-dt * 4.5)); c.pitch += (-0.015 - c.pitch) * (1 - Math.exp(-dt * 4)); this.fov = 68
    live.togo = Math.max(0, Math.round(left))
    // They come out of the side streets, one side and then the other.
    const next = this.wild[0]
    if (next && this.s > next.at - 17) {
      this.wild.shift(); for (const k of [6, 5, 4, 3]) { this.at(next.at, next.side * k, v); if (!nav.open(v.x, v.z)) continue; if (walkers.rush(v.x, v.z)) { live.audio.groan(6, next.side); this.calls = (this.calls || 0) + 1; if (this.calls < 6) say([next.side < 0 ? 'Left! Put the light on it!' : 'Right! Put the light on it!', 'They hate the torch. Aim for the face.', 'Don’t stop. Don’t look back.', 'Another one. Burn it.', 'Nearly there!'][this.calls - 1]) } break }
    }
    if (left < 16 && !this.told) { this.told = true; live.door = { sides: 0, mid: 0, tilt: 0, shake: 0, dust: 0, hits: [] }; live.audio.shutter(4.6); say('The shutter’s closing. Go, go!'); walkers.storm([[-2.6, 9], [0.4, 11], [2.8, 9.5]].map((p) => toWorld('projects', [p[0], 0, p[1]])), [[-0.95, 0.62], [0.2, 0.75], [1.2, 0.6]].map((p) => toWorld('projects', [p[0], 0, p[1]]))) }
    if (live.door) this.shut(dt)
    if (left <= 0.05) { this.next('door'); this.from = c.yaw; this.turn = this.from + Math.PI; live.togo = null }
  }
  // The rails, second by second: the side curtains are down, the middle one jams at waist height, Hemanth drags it loose,
  // it falls its own weight, bounces, and then they are at it from outside.
  shut(dt) {
    const D = live.door, t = this.t, FREE = 1.4, HIT = FREE + 0.47
    D.shake = Math.max(0, D.shake - dt * 3); for (const h of D.hits) h.t += dt; if (D.dust) D.dust += dt
    if (this.phase === 'run') { const left = this.len - this.s; if (left < 15) { D.sides = Math.min(1, D.sides + dt * 0.52); if (D.sides >= 1 && !this.sided) { this.sided = true; D.shake = 0.5; live.audio.thud(0.7) } } if (left < 8) D.mid = Math.min(0.44, D.mid + dt * 0.3); if (D.sides < 1) D.shake = Math.max(D.shake, 0.18); return }
    D.sides = Math.min(1, D.sides + dt * 0.7)
    if (t < FREE) { const stop = 0.68; if (D.mid < stop) { D.mid = Math.min(stop, D.mid + dt * 0.36); D.shake = Math.max(D.shake, 0.18); if (D.mid >= stop) this.jam = t } else { D.tilt = 0.011 * smooth((t - this.jam) / 0.1); D.shake = Math.max(D.shake, 0.3 + 0.3 * Math.sin(t * 31)); D.mid = stop + Math.sin(t * 23) * 0.002 }; this.from0 = D.mid }
    else if (t < HIT) { D.mid = this.from0 + (1 - this.from0) * ((t - FREE) / 0.47) ** 2; D.tilt *= Math.exp(-dt * 12) }
    else { const q = t - HIT; D.mid = 1 - 0.02 * Math.abs(Math.sin(q * 15)) * Math.exp(-q * 7); D.tilt = 0 }
  }
  door(dt, c) {
    c.yaw = this.from + (this.turn - this.from) * smooth(this.t / 0.65); c.pitch += (-0.06 - c.pitch) * (1 - Math.exp(-dt * 5)); this.fov = 60; this.shut(dt)
    const D = live.door, blow = (x, y, k) => { D.hits.push({ x, y, t: 0 }); D.shake = k; this.shake = 0.35 * k; live.audio.thud(0.95 * k); live.audio.groan(3, x / 3) }
    if (this.on(0.8, dt)) { live.audio.crash(2); say('It’s stuck. Hold on!') }
    if (this.on(1.4, dt)) live.audio.ratchet(1)
    if (this.on(1.87, dt)) { this.shake = 0.9; D.shake = 1; D.dust = 0.001; live.audio.thud(1.4); live.audio.crash(5) }
    if (this.on(2.15, dt)) say('That door will hold. Probably.')
    for (const [m, x, y, k] of [[2.5, -0.55, 1.45, 0.8], [2.85, 0.75, 1.2, 0.9], [3.4, -0.1, 1.6, 1], [3.7, 1.25, 1.35, 0.9], [3.85, -1.2, 1.1, 1]]) if (this.on(m, dt)) blow(x, y, k)
    this.dark = smooth((this.t - 3.75) / 0.4); this.power = 1 - this.dark
    if (this.t > 4.2) { this.next('lift'); live.power = 0; live.door = null; live.ride = { open: 1, depth: 0, moving: 0, lamp: 1, top: true }; this.game.walkers.chase([0.25, 0.6], [0.05, 3.5]); live.audio.cut(); live.audio.groan(2, 0); say('In. Get in! Shut it, shut it!') }
  }
  // Doors shut on a hand's breadth, a long way down past the lamps of the shaft, a hard stop, and the hall behind the doors.
  lift(dt, c) {
    this.indoor = true; const r = live.ride, t = this.t, go = smooth((t - 2.4) / 1.3) * (1 - smooth((t - 6.9) / 0.9)), out = smooth((t - 8.6) / 2.1); live.cover = t < 0.1
    r.open = t < 7 ? 1 - smooth((t - 0.45) / 1.15) : smooth((t - 8) / 1.25); r.moving = go; r.top = t < 2.2; r.depth = Math.min(DEEP, r.depth + go * dt * 9.6); if (t > 7.8) { r.depth = DEEP; r.moving = 0 }
    r.lamp = t > 1.7 && t < 2.3 ? (Math.sin(t * 60) > 0 ? 1 : 0.25) : 1
    const settle = Math.exp(-Math.max(0, t - 7.75) * 5) * Math.sin(Math.max(0, t - 7.75) * 26) * (t > 7.75 ? 0.05 : 0), rattle = go * (Math.sin(t * 41) * 0.004 + Math.sin(t * 27) * 0.004)
    c.pos.set(LAB[0] - 0.35 + 0.35 * out, 1.72 + settle + rattle + 0.18 * out, LAB[2] + 7.5 - 5.1 * out); c.yaw = Math.sin(t * 0.9) * 0.05 * (1 - out) - 0.42 * smooth((t - 2.9) / 0.9) * (1 - smooth((t - 5.3) / 1.1)); c.pitch = 0.05 * smooth((t - 3.4) / 1) * (1 - smooth((t - 5.6) / 1)) - 0.02; this.fov = 66 - 4 * out
    this.dark = 1 - smooth(t / 0.4); this.power = smooth((t - 0.1) / 0.4) * 0.75
    if (this.on(0.45, dt)) live.audio.doors(1.1)
    if (this.on(1.55, dt)) { this.shake = 0.7; live.audio.thud(0.9) } if (this.on(1.95, dt)) { this.shake = 0.4; live.audio.thud(0.9); live.audio.groan(3, 0) }
    if (this.on(2.4, dt)) { this.game.walkers.unchase(); live.audio.ride(5.35); say('They think it’s a ruin. That’s the point.') }
    if (go > 0.6) { const n = Math.floor(r.depth / 5.2); if (n !== this.floor) { this.floor = n; live.audio.floor() } }
    if (this.on(5.2, dt)) say('Forty metres down. Nothing gets in here.')
    if (this.on(7.75, dt)) { this.shake = 0.55; live.audio.thud(1); live.audio.crash(2) } if (this.on(8, dt)) { live.audio.doors(); live.audio.power(); say('Welcome to my lab.') }
    live.power = smooth((t - 7.9) / 1.6); if (t > 10.9) this.done = true
  }
  // Hemanth: a few steps ahead on the run, by the door, then at the rail of the lift.
  guide(dt, t, camera) {
    const g = this.game.guide
    if (this.phase === 'run') { const s = this.s + 4 - 1.2 * smooth(1 - (this.len - this.s) / 9), end = s > this.len - 1.5; this.at(Math.min(s, this.len - 1.5), 0.95, v); this.at(Math.min(s + 1.5, this.len), 0.95, w.set(0, 0, 0)); const yaw = end ? g.turn : this.curve.getTangentAt(clamp(s / this.len), w) && Math.atan2(w.x, w.z); g.sprint(dt, t, camera, v, yaw, end ? 1 : this.v, 0) }
    else if (this.phase === 'door') { // both hands on the bar, his weight on it, then he turns round
      const q = this.t, hold = smooth((q - 0.55) / 0.35) * (1 - smooth((q - 2.1) / 0.4)), low = smooth((q - 1.4) / 0.42); v.copy(toWorld('projects', [-0.75, 0, -1.26 - 0.3 * smooth((q - 2.1) / 0.5)])); g.sprint(dt, t, camera, v, q < 2.5 ? Math.atan2(-1, 0) : Math.atan2(camera.position.x - v.x, camera.position.z - v.z), 0, 0, (b) => haulPose(b, hold, low, q)) }
    else { const q = this.t, w1 = smooth((q - 8.7) / 2); v.set(LAB[0] + 0.95 + 0.75 * w1, 0, LAB[2] + 5.75 - 7.2 * w1); g.sprint(dt, t, camera, v, q < 2.3 ? Math.PI - 0.7 : q < 7.4 ? -0.35 : Math.PI, w1 > 0.02 && w1 < 0.97 ? 3.2 : 0, 0) }
  }
  stop() { live.door = null; live.ride = null; live.grab = 0; live.togo = null; live.power = 1; this.game.walkers.calm(); useStore.setState({ say: null }) }
}
