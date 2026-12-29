import * as THREE from 'three'
import { G, groups } from './sim.js'

const HALF = 0.53, R = 0.32, FOOT = HALF + R + 0.02
export const GRAVITY = 19 // stronger than real life, so jumps feel snappy; the peak is still about a metre

// A capsule that walks the physics world: climbs kerbs, slides along walls, pushes loose things, falls and jumps.
export class Player {
  constructor(sim) {
    this.sim = sim
    const { R: P, world } = sim
    this.body = world.createRigidBody(P.RigidBodyDesc.kinematicPositionBased().setTranslation(0, FOOT, 0))
    this.col = world.createCollider(P.ColliderDesc.capsule(HALF, R).setCollisionGroups(groups(G.PLAYER, G.STATIC | G.PROP | G.CAR | G.ZOMBIE)), this.body)
    this.kcc = world.createCharacterController(0.02)
    this.kcc.enableAutostep(0.38, 0.16, false); this.kcc.enableSnapToGround(0.32); this.kcc.setMaxSlopeClimbAngle(0.9)
    this.kcc.setApplyImpulsesToDynamicBodies(true); this.kcc.setCharacterMass(75)
    this.track = sim.track(this.body, null)
    this.vel = new THREE.Vector3(); this.want = new THREE.Vector3(); this.feet = new THREE.Vector3(); this.kick = new THREE.Vector3()
    this.grounded = true; this.air = 0; this.jumpAt = -1; this.land = 0; this.t = 0; this.enabled = true
  }
  warp(x, z, y = 0.2) {
    this.body.setTranslation({ x, y: y + FOOT, z }, true); this.vel.set(0, 0, 0); this.want.set(0, 0, 0); this.kick.set(0, 0, 0)
    this.track.jump(); this.feet.set(x, y, z)
  }
  setEnabled(on) { this.enabled = on; this.col.setEnabled(on) }
  jump() { this.jumpAt = this.t }
  fixed(h) {
    this.t += h
    if (!this.enabled) return
    const v = this.vel, ground = this.grounded, moving = this.want.lengthSq() > 0.01
    const e = 1 - Math.exp(-h * (ground ? (moving ? 9 : 13) : 1.6)) // little control in the air
    v.x += (this.want.x - v.x) * e; v.z += (this.want.z - v.z) * e
    this.air = ground ? 0 : this.air + h
    if (this.t - this.jumpAt < 0.13 && this.air < 0.1 && v.y <= 0.01) { v.y = 6.1; this.jumpAt = -1; this.air = 1; this.jumped = true; this.kcc.disableSnapToGround() }
    else if (ground && v.y <= 0) { v.y = -1.2; this.kcc.enableSnapToGround(0.32) }
    else v.y = Math.max(v.y - GRAVITY * h, -30)
    this.kick.multiplyScalar(Math.exp(-h * 7))
    const step = { x: (v.x + this.kick.x) * h, y: v.y * h, z: (v.z + this.kick.z) * h }
    this.kcc.computeColliderMovement(this.col, step, this.sim.R.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, G.STATIC | G.PROP | G.CAR | G.ZOMBIE))
    const m = this.kcc.computedMovement(), was = this.grounded
    this.grounded = this.kcc.computedGrounded()
    if (this.grounded && !was && v.y < -4) this.land = Math.min(1, -v.y / 9)
    if (v.y > 0 && m.y < step.y * 0.5) v.y = 0 // bumped a ceiling
    // Lose the speed a wall took away, so letting go of it does not fling you.
    if (Math.abs(m.x) < Math.abs(step.x) * 0.6) v.x = m.x / h
    if (Math.abs(m.z) < Math.abs(step.z) * 0.6) v.z = m.z / h
    const p = this.body.translation()
    if (p.y < -8) return this.warp(1.2, 34.6)
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z })
  }
  sync() { const p = this.track.p; this.feet.set(p.x, p.y - FOOT, p.z) }
}
