import * as THREE from 'three'
import { G, groups } from './sim.js'

// [bone, parent bone with a body, shape, size, centre offset, mass, hinge limits about x]
const PARTS = [
  ['hips', null, 'box', [0.15, 0.1, 0.1], [0, 0, 0], 14],
  ['spine', 'hips', 'box', [0.17, 0.19, 0.11], [0, 0.21, 0], 26],
  ['neck', 'spine', 'ball', [0.11], [0, 0.17, 0.01], 5],
  ['armL', 'spine', 'cap', [0.085, 0.045], [0.04, -0.12, 0], 3], ['foreL', 'armL', 'cap', [0.11, 0.04], [0.03, -0.13, 0], 2, [-2.3, 0]],
  ['armR', 'spine', 'cap', [0.085, 0.045], [-0.04, -0.12, 0], 3], ['foreR', 'armR', 'cap', [0.11, 0.04], [-0.03, -0.13, 0], 2, [-2.3, 0]],
  ['thighL', 'hips', 'cap', [0.13, 0.07], [0, -0.2, 0], 9], ['shinL', 'thighL', 'cap', [0.16, 0.055], [0, -0.22, 0.01], 5, [0, 2.4]],
  ['thighR', 'hips', 'cap', [0.13, 0.07], [0, -0.2, 0], 9], ['shinR', 'thighR', 'cap', [0.16, 0.055], [0, -0.22, 0.01], 5, [0, 2.4]],
]
const LIMP = ['chest', 'head', 'handL', 'handR', 'footL', 'footR']
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), A = new THREE.Quaternion()

// Takes over a posed figure: every limb becomes a rigid body jointed to the next, starting from the current pose and speed.
export class Ragdoll {
  constructor(sim, figure, vel, owner) {
    this.sim = sim; this.figure = figure; this.bones = figure.userData.bones; this.parts = {}; this.order = []
    const rest = figure.userData.rest
    const { R, world } = sim, k = (this.k = figure.scale.x), b = this.bones
    for (const n of LIMP) b[n].rotation.set(0, 0, 0)
    figure.updateMatrixWorld(true)
    for (const [name, parent, shape, size, off, mass, hinge] of PARTS) {
      b[name].matrixWorld.decompose(P, Q, S)
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(P.x, P.y, P.z).setRotation(Q).setLinvel(vel.x, vel.y, vel.z).setLinearDamping(0.15).setAngularDamping(2.6))
      const s = size.map((n) => n * k), d = shape === 'box' ? R.ColliderDesc.cuboid(...s) : shape === 'ball' ? R.ColliderDesc.ball(...s) : R.ColliderDesc.capsule(...s)
      const col = world.createCollider(d.setTranslation(off[0] * k, off[1] * k, off[2] * k).setMass(mass).setFriction(1).setCollisionGroups(groups(G.RAG, G.STATIC | G.CAR | G.PROP)), body)
      sim.owner.set(col.handle, { kind: 'rag', body, rag: this, owner })
      const part = (this.parts[name] = { body, col, bone: b[name], parent: parent && this.parts[parent] }); this.order.push(part)
      if (!parent) continue
      const a = rest[name], c = rest[parent], at = { x: (a[0] - c[0]) * k, y: (a[1] - c[1]) * k, z: (a[2] - c[2]) * k }, zero = { x: 0, y: 0, z: 0 }
      const joint = world.createImpulseJoint(hinge ? R.JointData.revolute(at, zero, { x: 1, y: 0, z: 0 }) : R.JointData.spherical(at, zero), part.parent.body, body, true)
      if (hinge) joint.setLimits(hinge[0], hinge[1])
    }
    figure.position.set(0, 0, 0); figure.rotation.set(0, 0, 0)
    this.sync()
  }
  push(name, imp, at) { const p = this.parts[name] || this.parts.spine; at ? p.body.applyImpulseAtPoint(imp, at, true) : p.body.applyImpulse(imp, true) }
  blast(from, power) { for (const p of this.order) { P.copy(p.body.translation()).sub(from); const d = Math.max(0.7, P.length()); P.normalize(); P.y += 0.7; P.multiplyScalar((power * p.body.mass()) / d); p.body.applyImpulse(P, true) } }
  get centre() { return this.parts.hips.body.translation() }
  sync() {
    for (const p of this.order) {
      const r = p.body.rotation(); Q.set(r.x, r.y, r.z, r.w)
      if (p.parent) { const o = p.parent.body.rotation(); p.bone.quaternion.copy(A.set(o.x, o.y, o.z, o.w).invert().multiply(Q)) }
      else { const t = p.body.translation(); p.bone.position.set(t.x / this.k, t.y / this.k, t.z / this.k); p.bone.quaternion.copy(Q) }
    }
  }
  free() {
    for (const p of this.order) { this.sim.owner.delete(p.col.handle); this.sim.world.removeRigidBody(p.body) }
    for (const b of Object.values(this.bones)) b.rotation.set(0, 0, 0)
    this.bones.hips.position.set(0, this.figure.userData.rest.hips[1], 0)
  }
}
