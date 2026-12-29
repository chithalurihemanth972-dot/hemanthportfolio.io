import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { ROADS, WALKS, BOUNDS } from '../../citymap.js'

// Collision groups. A pair touches only if each side lists the other.
export const G = { STATIC: 1, PROP: 2, PLAYER: 4, ZOMBIE: 8, RAG: 16, CAR: 32 }
export const groups = (is, hits) => ((is << 16) | hits) >>> 0
const ALL = 63
export const STEP = 1 / 60

// Rigid-body world stepped at a fixed 60 Hz. Drawing blends between the last two steps, so motion is
// identical at any frame rate and smooth on fast screens.
export class Sim {
  static async create() { await RAPIER.init(); return new Sim() }
  constructor() {
    this.R = RAPIER
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.world.timestep = STEP
    this.acc = 0; this.alpha = 0; this.tracked = new Set(); this.before = []; this.after = []
    this.owner = new Map() // collider handle -> game object
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })
  }

  box(x, y, z, hx, hy, hz, ry = 0, rz = 0) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ'))
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(q).setFriction(0.9).setCollisionGroups(groups(G.STATIC, ALL)))
  }

  addCity({ walls, solids }) {
    const slab = ([a, b, c, d], top, t = 0.5) => this.box((a + b) / 2, top - t, (c + d) / 2, (b - a) / 2, t, (d - c) / 2)
    slab([-110, 70, -170, 100], -0.12, 1)
    for (const r of ROADS) slab(r, -0.012)
    for (const r of WALKS) slab(r, 0.11)
    slab([-17.4, -10, -27.6, -14.4], 0.16); slab([10, 17.4, -55.6, -42.4], 0.16) // station floors
    for (const [x, z] of [[-14, -21], [14, -49]]) this.box(x, 4.4, z, 3.7, 0.2, 6.6) // and ceilings
    this.box(95, 0.04 - 25 * 0.034 - 1, -40, 26, 1, 140, 0, -Math.atan(0.034)) // beach
    this.box(27.3, 8.95, -35, 19.7, 0.35, 4.5); this.box(-37.6, 8.95, -35, 32.4, 0.35, 4.5) // flyover deck
    for (const [a, b, c, d, h] of walls) { const H = h ?? 30; this.box((a + b) / 2, H / 2 - 0.2, (c + d) / 2, (b - a) / 2, H / 2 + 0.2, (d - c) / 2) }
    for (const s of solids) this.box(s.x, s.y, s.z, s.hx, s.hy, s.hz, s.ry)
    const { x0, x1, z0, z1 } = BOUNDS // unseen edges of the world
    for (const [x, z, hx, hz] of [[x0 - 1, -35, 1, 130], [x1 + 1, -35, 1, 130], [10, z0 - 1, 110, 1], [10, z1 + 1, 110, 1]]) this.box(x, 10, z, hx, 12, hz)
    for (const z of [-112, 84]) this.box(82, 5, z, 13, 6, 1)
    this.world.step() // builds the lookup structure used by ray casts
  }

  // Draws obj where body is, blended between steps.
  track(body, obj) {
    const t = body.translation(), r = body.rotation()
    const e = { body, obj, p0: new THREE.Vector3().copy(t), p1: new THREE.Vector3().copy(t), q0: new THREE.Quaternion().copy(r), q1: new THREE.Quaternion().copy(r), p: new THREE.Vector3().copy(t), q: new THREE.Quaternion().copy(r) }
    e.jump = () => { e.still = false; e.p1.copy(body.translation()); e.p0.copy(e.p1); e.q1.copy(body.rotation()); e.q0.copy(e.q1) }
    this.tracked.add(e)
    return e
  }

  // h: 1/60 while someone is walking or driving in the city. The pages only have loose things to settle, so half as often is enough there.
  advance(dt, h = STEP) {
    this.acc = Math.min(this.acc + dt, STEP * 5); this.world.timestep = h // never spiral on a slow machine
    while (this.acc >= h) {
      this.acc -= h
      for (const f of this.before) f(h)
      for (const e of this.tracked) if (!e.still) { e.p0.copy(e.p1); e.q0.copy(e.q1) }
      this.world.step()
      for (const e of this.tracked) if (!(e.asleep = e.body.isSleeping())) { e.p1.copy(e.body.translation()); e.q1.copy(e.body.rotation()) }
      for (const f of this.after) f(h)
    }
    this.alpha = this.acc / h
    for (const e of this.tracked) {
      if (e.still && e.asleep) continue // at rest and already drawn there
      e.still = e.asleep && e.p0.equals(e.p1) && e.q0.equals(e.q1); e.p.lerpVectors(e.p0, e.p1, this.alpha); e.q.slerpQuaternions(e.q0, e.q1, this.alpha); if (e.obj) { e.obj.position.copy(e.p); e.obj.quaternion.copy(e.q) } }
  }

  // { t, point, normal, collider, owner } or null
  cast(from, dir, max, mask, skipBody) {
    this.ray.origin = from; this.ray.dir = dir
    const h = this.world.castRayAndGetNormal(this.ray, max, true, undefined, groups(ALL, mask), undefined, skipBody)
    if (!h) return null
    const t = h.timeOfImpact
    return { t, normal: h.normal, collider: h.collider, owner: this.owner.get(h.collider.handle), point: new THREE.Vector3(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t) }
  }
  // Distance a ball can travel, for the camera.
  sweep(from, dir, radius, max, mask) {
    this.ball ||= new RAPIER.Ball(radius); this.ball.radius = radius
    const h = this.world.castShape(from, { x: 0, y: 0, z: 0, w: 1 }, dir, this.ball, 0, max, true, undefined, groups(ALL, mask))
    return h ? h.time_of_impact ?? h.timeOfImpact ?? max : max
  }
  clear(pos, half, ry, mask) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)
    return !this.world.intersectionWithShape(pos, q, new RAPIER.Cuboid(half.x, half.y, half.z), undefined, groups(ALL, mask))
  }
}
