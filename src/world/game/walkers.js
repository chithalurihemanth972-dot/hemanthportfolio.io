import * as THREE from 'three'
import { live } from '../../live.js'
import { cowerPose, lurch, makeFigure, stride } from '../figure.js'
import { G, groups } from './sim.js'
import { Blobs } from './blobs.js'
import { LAB } from '../places.js'
import { mood } from '../atmosphere.js'

const HALF = 0.5, R = 0.32, FOOT = HALF + R
const v = new THREE.Vector3(), w = new THREE.Vector3()
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
// Where each one waits, in the order the visitor walks past them: x, z, and how close it dares to come.
const POSTS = [
  [3.3, 27.5, 6.5], [-1.6, 21, 6], [2.2, 17.5, 5.5], [-1.4, 11, 6.5], [3.4, 13.2, 4.6], [-2.6, 4.5, 4.4], [-0.6, -1.5, 6], [1, 1.5, 5.2],
  [1.7, -13.5, 4.4], [-1.8, -18, 5.6], [2.4, -21.5, 5], [-2.4, -27.5, 4.4], [0.4, -31, 6], [2, -53.5, 4.4], [-1.6, -59, 6], [3, -69, 5.4], [0.4, -73.5, 7], [-8.4, -70.5, 5], [4.6, -112.8, 6], [-4.4, -113.5, 7],
]
// Kept behind glass in the lab: x, z, and the cell they cannot leave [x0, x1, z0, z1].
const CELLS = [[-11.2, -2.6, [-13, -10.6, -7.4, -0.6]], [-11.6, -5.6, [-13, -10.6, -7.4, -0.6]], [11.2, -2.4, [10.6, 13, -7.4, -0.6]], [11.6, -5.8, [10.6, 13, -7.4, -0.6]], [-2.6, -17.4, [-5.4, 5.4, -19, -16.7]], [2.4, -17.8, [-5.4, 5.4, -19, -16.7]]]
  .map(([x, z, b]) => [LAB[0] + x, LAB[2] + z, 0.5, [LAB[0] + b[0], LAB[0] + b[1], LAB[2] + b[2], LAB[2] + b[3]]])

// The infected on the portfolio page. In the dark they creep towards the visitor. The torch holds them: caught in it
// they cover their eyes and back away. They always stop short of the camera, so nobody reading is ever attacked.
export class Walkers {
  constructor(game, people, share) {
    this.game = game; this.group = new THREE.Group(); this.time = 0; this.closest = 99; this.threat = 0; this.fled = 0
    const { world, R: P } = game.sim
    if (innerWidth < 768) POSTS[0] = [1.3, 31, 5] // narrow screens only show the middle of the road
    this.list = [...POSTS.filter((_, i) => i % share === 0), ...CELLS].map(([x, z, stop, cell], i) => {
      const fig = makeFigure(people[i % people.length]), scale = 0.97 + (i % 4) * 0.02; fig.scale.setScalar(scale); this.group.add(fig)
      const body = world.createRigidBody(P.RigidBodyDesc.kinematicPositionBased().setTranslation(x, FOOT, z)), col = world.createCollider(P.ColliderDesc.capsule(HALF, R).setCollisionGroups(groups(G.ZOMBIE, G.PROP | G.ZOMBIE)), body)
      const o = { kind: 'foe', cell, i, fig, scale, body, col, home: [x, z], stop, p: new THREE.Vector3(x, FOOT, z), heading: i * 1.7, vel: 0, phase: i * 0.37, alert: 0, lit: 0, fear: 0, goal: [x, z], wait: i % 4, voice: 2 + i }
      game.sim.owner.set(col.handle, o)
      return o
    })
    this.blobs = new Blobs(this.list.length + 1); this.group.add(this.blobs.mesh)
    // Eyes throw the torch light back, like an animal's.
    const g = (this.geo = new THREE.BufferGeometry()); this.pos = new Float32Array(this.list.length * 6); this.glow = new Float32Array(this.list.length * 2)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('glow', new THREE.BufferAttribute(this.glow, 1))
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 } },
      vertexShader: 'attribute float glow; uniform float uH; varying float vG; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vG = glow * smoothstep(1.6, 5.0, -mv.z); mv.z += 0.04; gl_PointSize = clamp(uH * 0.05 / -mv.z, 3.0, 26.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vG; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.3), vec3(1.0), smoothstep(0.35, 0.0, d)) * pow(max(1.0 - d, 0.0), 1.8) * vG, 1.0); }' })
    const pts = new THREE.Points(g, this.mat); pts.frustumCulled = false; pts.renderOrder = 7; this.group.add(pts)
  }
  // The visitor stood still too long: a few come in from beyond both edges of the view.
  siege() {
    if (!this.cam) return
    const { x, z, yaw } = this.cam, nav = this.game.nav, at = (turn, d) => [x - Math.sin(yaw + turn) * d, z - Math.cos(yaw + turn) * d]
    const list = this.list.filter((o) => !o.cell).sort((a, b) => Math.hypot(a.p.x - x, a.p.z - z) - Math.hypot(b.p.x - x, b.p.z - z))
    // where each one comes from, and where it stops: beside the text, behind Hemanth, at the far edge
    for (const [from, to] of [[[1.15, 6], [0.36, 3.7]], [[-0.85, 7], [-0.5, 4.3]], [[1.3, 8], [0.16, 5.6]]]) {
      const o = list.shift(); if (!o) return
      const goal = [at(...to), at(to[0], to[1] + 0.8), at(to[0] * 0.7, to[1] + 1.4)].find((q) => nav.open(...q)), start = [at(...from), at(from[0] * 1.3, from[1]), at(from[0], from[1] - 2)].find((q) => nav.open(...q)); if (!goal) continue
      if (start && !o.fig.visible) { o.p.x = start[0]; o.p.z = start[1] } o.raid = goal; o.shy = 0; o.fear = 0
    }
  }
  // On the run to the lab: one comes at the visitor from here. The torch stops it.
  rush(x, z) { const c = this.cam || { x, z }, o = this.list.filter((q) => !q.cell && !q.rush && (!q.fig.visible || Math.hypot(q.p.x - c.x, q.p.z - c.z) > 24)).sort((a, b) => Math.hypot(a.p.x - x, a.p.z - z) - Math.hypot(b.p.x - x, b.p.z - z))[0]; if (!o) return false; o.p.x = x; o.p.z = z; o.heading = Math.atan2(c.x - x, c.z - z); o.rush = true; o.fear = 0; o.shy = 0; o.vel = 2; return true }
  storm(from, to) { const l = this.list.filter((q) => !q.cell && !q.fig.visible); from.forEach((p, i) => { const o = l[i]; if (!o) return; o.p.x = p.x; o.p.z = p.z; o.raid = [to[i].x, to[i].z]; o.fast = 4.2; o.rush = false; o.fear = 0; o.shy = 0 }) }
  // One of them reaches the lift as its doors close.
  chase(from, to) { const o = this.list.at(-1); o.held ||= o.cell; o.cell = [LAB[0] - 1.4, LAB[0] + 1.4, LAB[2] - 3.5, LAB[2] + 3.55]; o.p.x = LAB[0] + from[0]; o.p.z = LAB[2] + from[1]; o.heading = 0; o.vel = 3; o.raid = [LAB[0] + to[0], LAB[2] + to[1]]; o.fast = 4.4; o.fear = 0; o.shy = 0 }
  unchase() { const o = this.list.at(-1); if (!o.held) return; o.cell = o.held; o.held = null; o.raid = null; o.fast = 0; o.vel = 0; o.p.x = o.home[0]; o.p.z = o.home[1] }
  calm() { this.unchase(); for (const o of this.list) { o.rush = false; o.raid = null; o.fast = 0; o.shy = 3 } }
  repel() { for (const o of this.list) if (o.raid) { o.raid = null; o.shy = 12 } this.rout(2.6) }
  rout(t) { this.fled = t } // a light comes on: every one of them runs
  show(on) { this.group.visible = on; for (const z of this.list) z.col.setEnabled(on) }

  // The opening: one of them is already an arm's length away when the torch comes on.
  scare(camera, yaw) { const z = this.list[0]; this.actor = { z, t: 0, yaw }; z.p.set(camera.position.x - Math.sin(yaw) * 1.12, FOOT, camera.position.z - Math.cos(yaw) * 1.12); z.heading = yaw; z.alert = 1; z.fear = 0; z.vel = 0 }
  act(dt, light) {
    const a = this.actor, z = a.z; a.t += dt; const flee = a.t > 1.55
    z.lit = light; z.alert = 1; z.fear += ((flee ? 1 : 0) - z.fear) * (1 - Math.exp(-dt * 9)); const v0 = flee ? -2.5 : a.t > 0.5 ? 0.16 : 0; z.vel += (v0 - z.vel) * (1 - Math.exp(-dt * 6))
    z.p.x += Math.sin(z.heading) * z.vel * dt; z.p.z += Math.cos(z.heading) * z.vel * dt; z.phase += (z.vel * dt) / stride(0)
    if (mood.indoor && a.t > 2.3) { this.actor = null; z.p.set(z.home[0], FOOT, z.home[1]); z.shy = 14 } // down here it is gone before the lights are back
    else if (a.t > 4.6) { this.actor = null; z.goal = [...z.home]; z.shy = 14 } // keeps away for a while
  }

  // Head up, mouth wide, hands coming in from below the face.
  lunge(b, z) { const k = 1 - z.fear, j = Math.sin(this.time * 31) * 0.035 * k; b.spine.rotation.x += 0.12 * k; b.neck.rotation.x *= 1 - k; b.head.rotation.x += (-0.12 - b.spine.rotation.x - b.chest.rotation.x - b.head.rotation.x) * k + j; b.head.rotation.y *= 1 - k; b.jaw.rotation.x = 0.24 * k; for (const S of ['L', 'R']) { b['arm' + S].rotation.x += -0.35 * k; b['fore' + S].rotation.x += -0.75 * k } }
  get face() { const z = this.actor?.z; return z && v.set(0, 0.06, 0.05).applyMatrix4(z.fig.userData.bones.head.matrixWorld) }

  // beam: where the torch points from the camera. guide: Hemanth's spot, which they keep clear of.
  update(dt, camera, beam, h, guide, light = 1) {
    this.time += dt; this.mat.uniforms.uH.value = h
    this.fled = Math.max(0, this.fled - dt); const near0 = 0.66 - Math.min(3, live.noise) * 0.09, blind = live.flash > 0.5
    let closest = 99, threat = 0 // closest: nearest one in the beam, so the torch can dim instead of bleaching it
    const cam = camera.position, nav = this.game.nav, ahead = camera.getWorldDirection(w).clone(), audio = live.audio; this.cam = { x: cam.x, z: cam.z, yaw: Math.atan2(-ahead.x, -ahead.z) }
    if (guide) this.blobs.set(this.list.length, guide.x, guide.z, 1.25)
    this.list.forEach((z, i) => {
      const p = z.p, acting = this.actor?.z === z
      let dx = cam.x - p.x, dz = cam.z - p.z, d = Math.hypot(dx, dz)
      z.fig.visible = d < 60 && (d < 4 || -(dx * ahead.x + dz * ahead.z) > d * 0.1); this.blobs.set(i, p.x, p.z, z.fig.visible ? 1.2 : 0)
      if (!z.fig.visible) { this.glow[i * 2] = this.glow[i * 2 + 1] = 0; if (d > 60) p.set(z.home[0], FOOT, z.home[1]); return }
      z.fig.userData.detail(d)
      v.set(p.x, 1.3, p.z).sub(cam); const l = v.length(), on = light > 0.3 && v.dot(beam) / l > (l < 4 ? 0.9 : 0.968) && l < 30, stop = z.stop * near0, scared = this.fled > 0 || (on && blind)
      if (scared) z.fear = 1
      if (on) closest = Math.min(closest, l)
      const side = ((p.x - cam.x) * -ahead.z + (p.z - cam.z) * ahead.x) / Math.max(1, d)
      if (acting) this.act(dt, light)
      else {
        if (on && z.fear < 0.08) audio?.hiss(d, side)
        z.lit += ((on ? 1 : 0) - z.lit) * (1 - Math.exp(-dt * 7)); z.fear += (((on && d < 17) || scared ? 1 : 0) - z.fear) * (1 - Math.exp(-dt * (on ? 7 : 0.9)))
        if ((z.voice -= dt) < 0) { z.voice = 5 + Math.random() * 9; if (d < 22) audio?.groan(d, side) }
        const hunt = d < 17 && !this.actor && !(z.shy > 0); z.shy -= dt; let want = z.heading, speed = 0
        if (z.rush) {
          const ox = cam.x + ahead.x * Math.min(3, d * 0.4) - p.x, oz = cam.z + ahead.z * Math.min(3, d * 0.4) - p.z, gone = -(dx * ahead.x + dz * ahead.z) < -1; want = Math.atan2(ox, oz); speed = z.fear > 0.35 ? -1.6 : 3.9; threat = Math.max(threat, 1 - d / 14)
          if (d < 1.75 && z.fear < 0.35 && !gone) { live.grab = 1; z.fear = 1; z.rush = false; z.shy = 6 } else if (gone && d > 5) { z.rush = false; z.shy = 6 }
        }
        else if (z.fear > 0.3 && !(z.raid && !scared)) { want = Math.atan2(dx, dz); speed = scared ? -3.2 : d < stop + 5 ? -1.4 * z.fear : 0 }
        else if (z.raid) { const gx = z.raid[0] - p.x, gz = z.raid[1] - p.z, go = Math.hypot(gx, gz) > 0.4; want = go ? Math.atan2(gx, gz) : Math.atan2(dx, dz); speed = go ? z.fast || 1.7 : 0; threat = 1 }
        else if (hunt) { want = Math.atan2(dx, dz); speed = d > stop + 0.3 ? 0.85 + live.noise * 0.3 : d < stop - 0.3 ? -0.5 : 0; threat = Math.max(threat, 1 - Math.max(0, d - 3) / 9) }
        else {
          const gx = z.goal[0] - p.x, gz = z.goal[1] - p.z
          if (Math.hypot(gx, gz) > 0.35) { want = Math.atan2(gx, gz); speed = 0.5 }
          else if ((z.wait -= dt) <= 0) { z.wait = 2 + Math.random() * 5; const a = Math.random() * 6.28, r = Math.random() * 1.9, x = z.home[0] + Math.sin(a) * r, y = z.home[1] + Math.cos(a) * r; if (nav.open(x, y)) z.goal = [x, y] }
        }
        z.alert += ((hunt && z.fear < 0.3 ? Math.min(1, 1.5 - d / 17) : 0) - z.alert) * (1 - Math.exp(-dt * 2.4))
        z.heading += (near(z.heading, want) - z.heading) * (1 - Math.exp(-dt * (hunt ? 3.2 : 1.5))); z.vel += (speed - z.vel) * (1 - Math.exp(-dt * 4))
        let mx = Math.sin(z.heading) * z.vel * dt, mz = Math.cos(z.heading) * z.vel * dt
        const apart = (x, y, room, k) => { const ox = p.x - x, oz = p.z - y, q = Math.hypot(ox, oz); if (q < room && q > 0.01) { mx += (ox / q) * (room - q) * dt * k; mz += (oz / q) * (room - q) * dt * k } }
        apart(cam.x + Math.sign(cam.x - p.x || 1) * 0.3, cam.z, 2.5, 3); if (guide) apart(guide.x, guide.z, 2.3, 3)
        for (const o of this.list) if (o !== z) apart(o.p.x, o.p.z, 1.15, 2)
        if (nav.open(p.x + mx, p.z + mz) || !nav.open(p.x, p.z)) { p.x += mx; p.z += mz; z.phase += (Math.hypot(mx, mz) * (z.vel < -0.05 ? -1 : 1)) / (stride(Math.max(0, Math.min(0.6, (z.vel - 1.5) / 4))) * 0.92) } else z.goal = [...z.home]
        if (z.cell) { p.x = Math.min(z.cell[1], Math.max(z.cell[0], p.x)); p.z = Math.min(z.cell[3], Math.max(z.cell[2], p.z)) }
      }
      z.body.setNextKinematicTranslation(p)
      const b = z.fig.userData.bones, e = z.fig.userData.eyes
      lurch(b, { phase: z.phase, move: Math.min(1, Math.abs(z.vel) / 0.9), run: Math.max(0, Math.min(0.6, (z.vel - 1.5) / 4)), t: this.time, seed: z.i, alert: acting && z.fear < 0.5 ? 0.28 : z.alert * 0.9, attack: 0, stun: 0 }); if (acting) this.lunge(b, z); cowerPose(b, z.fear, z.i % 2 ? 1 : -1, this.time)
      z.fig.position.set(p.x, 0, p.z); z.fig.rotation.set(0, z.heading, 0); z.fig.updateMatrixWorld(true)
      dx = cam.x - p.x; dz = cam.z - p.z; d = Math.max(0.1, Math.hypot(dx, dz)); const facing = Math.max(0, Math.sin(z.heading) * (dx / d) + Math.cos(z.heading) * (dz / d))
      for (const s of [0, 1]) { v.copy(e[s]).applyMatrix4(b.head.matrixWorld).toArray(this.pos, (i * 2 + s) * 3); this.glow[i * 2 + s] = (z.lit * 0.9 + (d < 20 ? 0.16 : 0)) * Math.min(1, facing * 1.4) * (1 - z.fear * 0.85) }
    })
    this.closest = closest; this.threat += (threat - this.threat) * (1 - Math.exp(-dt * 2))
    this.geo.attributes.position.needsUpdate = this.geo.attributes.glow.needsUpdate = true
  }
}
