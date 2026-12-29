import * as THREE from 'three'
import { BOUNDS, inSafe } from '../../citymap.js'
import { live } from '../../live.js'
import { cowerPose, lurch, makeFigure, stride } from '../figure.js'
import { G, groups } from './sim.js'
import { Ragdoll } from './ragdoll.js'

const HALF = 0.5, R = 0.29, FOOT = HALF + R + 0.02
const turn = (a, b, max) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + Math.max(-max, Math.min(max, d)) }
const v = new THREE.Vector3(), w = new THREE.Vector3(), eye = new THREE.Vector3()

// The infected. They roam, notice you by sight, path round buildings, swipe up close, and shrink back while the torch is on them.
// Nobody enters the lit area round a station, so reading is never interrupted.
export class Horde {
  constructor(game, people, count) {
    this.game = game; this.group = new THREE.Group(); this.dist = undefined; this.think = 0; this.rags = []
    const { world, R: P } = game.sim
    this.kcc = world.createCharacterController(0.02); this.kcc.enableAutostep(0.35, 0.15, false); this.kcc.enableSnapToGround(0.3); this.kcc.setApplyImpulsesToDynamicBodies(true); this.kcc.setCharacterMass(60)
    this.list = Array.from({ length: count }, (_, i) => {
      const fig = makeFigure(people[i % people.length]), scale = 0.96 + (i % 5) * 0.02; fig.scale.setScalar(scale); this.group.add(fig)
      const body = world.createRigidBody(P.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -40, 0))
      const col = world.createCollider(P.ColliderDesc.capsule(HALF, R).setCollisionGroups(groups(G.ZOMBIE, G.STATIC | G.PROP | G.PLAYER | G.ZOMBIE)), body)
      const z = { kind: 'foe', i, fig, scale, body, col, track: game.sim.track(body, null), top: i % 4 === 3 ? 4.6 : 1.2 + (i % 3) * 0.55, state: 'gone', heading: i, vel: 0, vy: 0, phase: i, alert: 0, attack: 0, stun: 0, wait: 0, kick: new THREE.Vector3(), fear: 0, pace: 0, roam: i, back: 0 }
      game.sim.owner.set(col.handle, z)
      return z
    })
  }
  start() { for (const z of this.list) this.spawn(z, true) }

  spawn(z, anywhere) {
    const { nav, player, camera } = this.game, p = player.feet
    for (let k = 0; k < 70; k++) {
      const a = Math.random() * 6.283, d = anywhere ? 26 + Math.random() * 60 : 34 + Math.random() * 38, x = p.x + Math.sin(a) * d, zz = p.z + Math.cos(a) * d
      if (x < BOUNDS.x0 + 2 || x > 84 || !nav.open(x, zz) || inSafe(x, zz, 5)) continue
      if (!anywhere && camera) { // never appear in plain sight
        camera.getWorldDirection(v); w.set(x, 1.3, zz).sub(camera.position); const far = w.length(); w.normalize()
        if (v.dot(w) > 0.45 && !this.game.sim.cast(camera.position, w, far, G.STATIC)) continue
      }
      z.state = 'roam'; z.kick.set(0, 0, 0); z.vy = 0; z.alert = z.attack = z.stun = 0; z.heading = Math.random() * 6.28; z.body.setTranslation({ x, y: FOOT + 0.15, z: zz }, true); z.track.jump(); z.col.setEnabled(true); z.fig.visible = true; z.fig.scale.setScalar(z.scale)
      return true
    }
    z.state = 'gone'; z.back = 1 + Math.random(); z.fig.visible = false; z.col.setEnabled(false)
    return false
  }

  fixed(h) {
    const { nav, player, sim, passive } = this.game, p = player.feet, target = this.game.targetable
    if ((this.think -= h) <= 0) { this.think = 0.3; this.dist = nav.flood(p.x, p.z, this.dist, 80) }
    for (const z of this.list) {
      if (z.state === 'gone') { if (!passive && (z.back -= h) <= 0) this.spawn(z); continue }
      if (z.state === 'dead') continue
      const t = z.body.translation(), dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz)
      if (d > 100 && !passive) { this.spawn(z); continue }
      if (d > 72) continue // too far to matter
      z.stun = Math.max(0, z.stun - h * 2.6); z.wait -= h
      if (z.state === 'roam' && target && d < 23) {
        eye.set(t.x, 1.5, t.z); v.set(dx / d, 0, dz / d)
        if (d < 7 || !sim.cast(eye, v, d, G.STATIC)) { z.state = 'chase'; live.audio?.groan(d, 0) }
      } else if (z.state === 'chase' && (!target || d > 52)) { z.state = 'roam'; z.attack = 0 }

      let want = z.heading, speed = 0
      if (z.state === 'chase') {
        z.alert = Math.min(1, z.alert + h * 2.5)
        if (d > 2.6) { const n = nav.next(this.dist, t.x, t.z, 3, w); if (n) want = Math.atan2(n.x - t.x, n.z - t.z); else want = Math.atan2(dx, dz) } else want = Math.atan2(dx, dz)
        z.pace = Math.min(1, z.pace + h * 0.6); speed = z.top * z.pace
        if (z.attack > 0) {
          const was = z.attack; z.attack += h / 0.95; speed = d > 1.1 ? 0.9 : 0
          if (was < 0.5 && z.attack >= 0.5 && d < 1.55 && Math.abs(player.feet.y - (t.y - FOOT)) < 1.2 && target) this.game.hurt(11, dx / d, dz / d)
          if (z.attack >= 1) { z.attack = 0; z.wait = 0.25 + Math.random() * 0.4 }
        } else if (d < 1.25) { speed = 0; if (z.wait <= 0) z.attack = 0.001 }
      } else {
        z.alert = Math.max(0, z.alert - h); z.roam += h
        const a = z.heading + Math.sin(z.roam * 0.31 + z.i) * 0.5; want = a; speed = Math.sin(z.roam * 0.17 + z.i * 2) > -0.35 ? 0.55 : 0
        if (!nav.open(t.x + Math.sin(want) * 1.8, t.z + Math.cos(want) * 1.8)) { want = z.heading + 2.2; speed = 0.2 }
      }
      // The torch: anyone in the beam stops, covers their eyes and backs away.
      const lit = target && this.game.lights(t.x, t.z, d)
      if (lit && z.fear < 0.1) live.audio?.hiss(d, 0)
      z.fear += ((lit ? 1 : 0) - z.fear) * (1 - Math.exp(-h * (lit ? 9 : 1.6)))
      if (z.fear > 0.25) { z.attack = 0; z.wait = 0.6; want = Math.atan2(dx, dz); speed = d < 9 ? -1.5 * z.fear : 0 }
      // Keep apart from each other.
      let sx = 0, sz = 0
      for (const o of this.list) { if (o === z || o.state === 'dead' || o.state === 'gone') continue; const q = o.track.p1, ox = t.x - q.x, oz = t.z - q.z, l = ox * ox + oz * oz; if (l < 1.1 && l > 1e-4) { const k = (1.05 - Math.sqrt(l)) * 1.6; sx += ox * k; sz += oz * k } }
      if (inSafe(t.x + Math.sin(want) * 0.7, t.z + Math.cos(want) * 0.7)) { speed = inSafe(t.x, t.z) ? 1.2 : 0; if (speed) want = z.heading; if (z.state === 'roam') want += 1.5 } // hold at the edge of the light
      z.heading = turn(z.heading, want, h * (z.state === 'chase' ? 5 : 1.4))
      z.vel += (speed * (1 - Math.min(1, z.stun * 1.6)) - z.vel) * (1 - Math.exp(-h * 6))
      z.kick.multiplyScalar(Math.exp(-h * 6)); z.vy = z.ground ? -1.2 : z.vy - 19 * h
      const step = { x: (Math.sin(z.heading) * z.vel + z.kick.x + sx) * h, y: z.vy * h, z: (Math.cos(z.heading) * z.vel + z.kick.z + sz) * h }
      this.kcc.computeColliderMovement(z.col, step, undefined, groups(G.ZOMBIE, G.STATIC | G.PROP | G.PLAYER | G.CAR))
      const m = this.kcc.computedMovement(); z.ground = this.kcc.computedGrounded()
      if (t.y < -6) { this.spawn(z); continue }
      z.body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z })
      z.went = Math.hypot(m.x, m.z)
      z.phase += (z.vel < 0 ? -z.went : z.went) / (stride(z.top > 3 ? Math.min(1, Math.max(0, z.vel) / 4.6) : 0) * 0.92)
    }
    // Cars: anything in front of a moving bumper goes flying.
    for (const c of this.game.cars.list) {
      const s = Math.hypot(c.vel.x, c.vel.z); if (s < 2.6) continue
      for (const z of this.list) {
        if (z.state === 'dead' || z.state === 'gone') continue
        v.copy(z.track.p1); w.copy(c.track.p1); v.sub(w).applyQuaternion(this.q ||= new THREE.Quaternion())
        v.copy(z.track.p1).sub(c.track.p1).applyQuaternion(this.q.copy(c.track.q1).invert())
        if (Math.abs(v.x) > 1.25 || Math.abs(v.z) > 2.6 || Math.abs(v.y) > 2) continue
        if (s < 5) { z.stun = 1; z.kick.set(c.vel.x, 0, c.vel.z).multiplyScalar(1.3); continue }
        this.kill(z, new THREE.Vector3(c.vel.x * 0.95, 2 + s * 0.17, c.vel.z * 0.95))
        c.body.applyImpulse({ x: -c.vel.x * 42, y: 0, z: -c.vel.z * 42 }, true); c.jolt = Math.max(c.jolt, 3); live.audio?.thud(1)
      }
    }
  }

  kill(z, vel) {
    z.state = 'dead'; z.gone = 0; z.col.setEnabled(false)
    this.pose(z, 0)
    z.rag = new Ragdoll(this.game.sim, z.fig, vel, z)
    this.rags.push(z)
    if (this.rags.length > 9) this.bury(this.rags[0])
  }
  bury(z) { this.rags.splice(this.rags.indexOf(z), 1); z.rag.free(); z.rag = null; z.state = 'gone'; z.back = 2 + Math.random() * 5; z.fig.visible = false; z.body.setTranslation({ x: 0, y: -40, z: 0 }, true); z.track.jump() }

  pose(z) {
    const p = z.track.p, run = z.top > 3 ? Math.min(1, Math.max(0, z.vel) / 4.6) * 0.8 : 0
    lurch(z.fig.userData.bones, { phase: z.phase, move: Math.min(1, Math.abs(z.vel) / 0.9), run, t: this.game.time, seed: z.i, alert: z.alert, attack: z.attack, stun: z.stun }); cowerPose(z.fig.userData.bones, z.fear, z.i % 2 ? 1 : -1, this.game.time)
    z.fig.position.set(p.x, p.y - FOOT, p.z); z.fig.rotation.set(0, z.heading, 0)
  }
  sync(dt, camera) {
    camera.getWorldDirection(v)
    for (const z of [...this.rags]) { z.gone += dt; if (z.gone > 11) { this.bury(z); continue } z.rag.sync() }
    for (const z of this.list) {
      if (z.state === 'dead' || z.state === 'gone') continue
      const p = z.track.p, d = w.copy(p).sub(camera.position).length()
      z.fig.visible = d < 85 && (d < 9 || w.dot(v) > d * 0.25)
      if (z.fig.visible) { z.fig.userData.detail(d); this.pose(z) }
    }
  }
  get hunting() { return this.list.some((z) => z.state === 'chase') || this.rags.length > 0 }
}
