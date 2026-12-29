import * as THREE from 'three'
import { DOORS, SAFE, inSafe } from '../../citymap.js'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { makeFigure } from '../figure.js'
import { G, Sim } from './sim.js'
import { Nav } from './nav.js'
import { Player } from './player.js'
import { Cars } from './cars.js'
import { Horde } from './horde.js'
import { Walkers } from './walkers.js'
import { Props } from './props.js'
import { Guide, lantern } from './guide.js'
import { Ragdoll } from './ragdoll.js'

const v = new THREE.Vector3()
const set = (o) => useStore.setState(o)

// Owns the rules: who can be hurt, what the torch does, getting in and out of cars, and what the radar shows.
export class Game {
  static async create(o) { const sim = await Sim.create(); return new Game(sim, o) }
  constructor(sim, { city, hemanth, dead, q, tex, wheels }) {
    this.sim = sim; this.q = q; this.group = new THREE.Group(); this.time = 0; this.camera = null
    sim.addCity(city)
    this.nav = new Nav(city); this.player = new Player(sim); this.player.warp(1.25, 34.6)
    this.body = makeFigure(hemanth); this.lamp = lantern(this.body.userData.bones.handR, this.body, this.group); this.guide = new Guide(this)
    this.props = new Props(sim, this.nav, { tex, lite: q.lite, share: q.props }); this.cars = new Cars(sim, wheels)
    this.horde = new Horde(this, dead, q.herd); this.walkers = new Walkers(this, dead, q.herd > 10 ? 1 : 2); this.roaming = false
    this.group.add(this.body, this.props.group, this.cars.group, this.horde.group, this.walkers.group)
    this.health = 100; this.calm = 9; this.torch = new THREE.Vector3(0, 0, -1); this.shove = 0; this.shake = 0; this.down = 0; this.route = 0; this.far = undefined; this.key = ''
    sim.before.push((h) => this.player.fixed(h), (h) => this.roaming && this.horde.fixed(h))
    this.horde.start()
    live.game = this
  }
  get car() { return this.cars.driver }
  get passive() { const s = useStore.getState(); return !this.roaming || !s.entered || !!s.panel || !s.foes }
  get targetable() { return !this.passive && this.down <= 0 && !inSafe(this.player.feet.x, this.player.feet.z, -1) }

  // Switches between the walkable city and the portfolio page's street.
  roam(on) {
    this.roaming = on; this.horde.group.visible = on; this.walkers.show(!on)
    this.guide.act.wave = 0; if (!on) { if (this.car) this.leave(); if (this.down > 0) this.revive(); this.player.warp(66, 60) }
    for (const z of this.horde.list) if (z.state !== 'dead' && z.state !== 'gone') z.col.setEnabled(on)
  }
  // Is this spot on the ground inside the torch beam? Only counts up close, so the city stays dangerous.
  lights(x, z, d) { if (this.car || d > 11) return false; const p = this.player.feet, l = Math.hypot(this.torch.x, this.torch.z) || 1; return ((x - p.x) * this.torch.x + (z - p.z) * this.torch.z) / (l * d) > 0.955 && this.torch.y > -0.6 }
  // One frame of the page: loose things and the infected on the walk.
  stroll(dt, camera, beam, h, light) {
    this.time += dt; this.sim.advance(dt, 1 / 30); this.cars.sync(); this.props.sync(); this.walkers.update(dt, camera, beam, h, this.guide.pos, light)
    for (const c of this.cars.list) c.jolt = 0
  }
  // --- Cars
  enter(c) { if (!c || this.car || this.down > 0) return; this.cars.driver = c; c.body.wakeUp(); this.player.setEnabled(false); c.input = { gas: 0, steer: 0, hand: false }; set({ driving: true, near: null }); live.audio.click() }
  leave() { const c = this.car; if (!c) return; const p = this.cars.exitSpot(c); this.cars.driver = null; this.player.setEnabled(true); this.player.warp(p.x, p.z, Math.max(0.15, p.y + 0.1)); this.player.vel.copy(c.vel).multiplyScalar(0.5); set({ driving: false }); live.audio.click(); return c }
  toggleCar() { if (this.car) return this.leave(); this.enter(this.cars.near(this.player.feet)) }

  push() {
    if (this.shove > 0 || this.car || this.down > 0) return
    this.shove = 0.45; const h = this.facing + Math.PI, fx = Math.sin(h), fz = Math.cos(h), p = this.player.feet; this.turnTo = h; live.audio.thud(0.35)
    for (const z of this.horde.list) { const dx = z.track.p.x - p.x, dz = z.track.p.z - p.z, d = Math.hypot(dx, dz); if (d < 2.1 && (dx * fx + dz * fz) / d > 0.2) { z.stun = 1; z.kick.set(dx / d, 0, dz / d).multiplyScalar(8); z.attack = 0 } }
    for (const o of this.props.list) { const dx = o.track.p.x - p.x, dz = o.track.p.z - p.z, d = Math.hypot(dx, dz); if (d < 1.9 && (dx * fx + dz * fz) / d > 0.3) { const m = Math.min(110, o.body.mass() * 5.5); o.body.applyImpulse({ x: (dx / d) * m, y: m * 0.35, z: (dz / d) * m }, true) } }
  }

  // --- Health
  hurt(n, x, z) {
    if (this.passive || this.down > 0) return
    this.health = Math.max(0, this.health - n); this.calm = 0; this.player.kick.set(x * 3.2, 0, z * 3.2); this.shake = Math.max(this.shake, 0.5); live.audio.hurt(); live.hitAt = performance.now()
    if (this.health <= 0) { this.down = 3.2; this.rag = new Ragdoll(this.sim, this.body, v.set(x * 3, 1.5, z * 3), null); this.player.setEnabled(false); set({ downed: true, near: null }) }
  }
  revive() {
    this.rag.free(); this.rag = null; this.down = 0; this.health = 100; const p = this.player.feet
    const id = SAFE.map((s) => s[0]).sort((a, b) => Math.hypot(DOORS[a][0] - p.x, DOORS[a][1] - p.z) - Math.hypot(DOORS[b][0] - p.x, DOORS[b][1] - p.z))[0]
    this.player.setEnabled(true); this.player.warp(DOORS[id][0], DOORS[id][1]); set({ downed: false })
  }

  update(dt, camera, facing) {
    const s = useStore.getState(); this.camera = camera; this.facing = facing
    if (s.map) return live.audio.quiet()
    this.time += dt; this.shove = Math.max(0, this.shove - dt); camera.getWorldDirection(this.torch)
    this.sim.advance(dt)
    this.player.sync(); this.cars.sync(); this.props.sync(); this.horde.sync(dt, camera)
    if (this.car) { const p = this.car.track.p; this.player.feet.copy(p); this.player.body.setTranslation({ x: p.x, y: p.y + 1, z: p.z }, false); this.player.track.jump() }
    for (const c of this.cars.list) if (c.jolt) { if (c.jolt > 2.4) { const k = c === this.car ? 1 : 0.2; this.shake = Math.max(this.shake, Math.min(0.9, c.jolt * 0.075) * k); live.audio.crash(c.jolt * k) } c.jolt = 0 }
    if (this.down > 0) { this.rag.sync(); if ((this.down -= dt) <= 0) this.revive() }
    else { this.calm += dt; const safe = inSafe(this.player.feet.x, this.player.feet.z); if (this.health < 100 && (safe || this.calm > 5)) this.health = Math.min(100, this.health + dt * (safe ? 30 : 9)) }
    this.shake *= Math.exp(-dt * 6); live.audio.frame(this.car, this.player.feet.x)
    this.chart(dt, s)
  }
  // What the radar and map need: a route to the waypoint, or to the next station not yet visited.
  chart(dt, s) {
    const p = this.player.feet; live.x = p.x; live.y = p.y; live.z = p.z; live.health = this.health; live.speed = this.car ? Math.abs(this.car.speed) : 0
    live.cars = this.cars.list; live.foes = s.foes ? this.horde.list : []
    if ((this.route -= dt) > 0) return
    this.route = 0.25
    const id = ['about', 'skills', 'projects', 'contact'].find((i) => !s.visited.includes(i)), to = s.waypoint || (id && DOORS[id])
    if (!to) { live.route = null; return }
    if (s.waypoint && Math.hypot(to[0] - p.x, to[1] - p.z) < 4) return set({ waypoint: null })
    const key = to.join(); if (key !== this.key) { this.key = key; this.far = this.nav.flood(to[0], to[1], this.far) }
    live.route = this.nav.path(this.far, p.x, p.z)
  }
  get busy() { const c = this.car; return !!c || this.down > 0 || this.horde.hunting || !this.player.grounded }
}
