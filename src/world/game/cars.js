import * as THREE from 'three'
import { G, groups, STEP } from './sim.js'
import { KINDS } from '../build/vehicles.js'
import { canvasTexture } from '../build/textures.js'

const PARK = [ // kind, x, z, heading, paint. All of these start and drive.
  ['sedan', -3.7, 29.5, Math.PI], ['saloon', 56.6, 18, Math.PI, '#3c5a58'], ['sedan', 64, -46, 0, '#8a6a34'], ['raider', -56.4, -12, 0],
  ['raider', 3.9, -60, Math.PI], ['saloon', -63.6, -60, 0, '#6e3227'], ['sedan', 27, -13, 1.57, '#34495c'], ['saloon', 24, 63, 1.57],
]
const MASS = 1150, WHEELS = [[0.77, 1.36], [-0.77, 1.36], [0.77, -1.36], [-0.77, -1.36]], RAD = 0.33, HARD = 0.56, REST = 0.34
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), BACK = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI)

// Suspension and tyres are ray casts: each wheel is a spring with grip, so weight shifts under braking and the tail slides on the handbrake.
export class Cars {
  constructor(sim, vehicles) {
    this.sim = sim; this.group = new THREE.Group(); this.list = []; this.driver = null
    // One set of wheels per kind and paint, drawn together
    const sets = {}
    PARK.forEach(([kind, x, z, ry, paint], i) => { const c = this.make(i, kind, x, z, ry, paint, vehicles), key = `${kind}${paint || ''}`; c.set = sets[key] ||= { n: 0, kind, paint }; c.slot = c.set.n++; this.list.push(c) })
    for (const s of Object.values(sets)) { s.mesh = new THREE.InstancedMesh(vehicles.parts[s.kind].wheel, vehicles.skin(s.kind, s.paint), s.n * 4); s.mesh.frustumCulled = false; s.mesh.castShadow = s.mesh.receiveShadow = true; this.group.add(s.mesh) }
    this.sets = Object.values(sets); this.lamps = this.glow(); this.group.add(this.lamps)
    sim.world.step() // works out each car's mass; without it the first wheel contact can give NaN and Rapier switches the car off
    sim.before.push((h) => this.fixed(h)); sim.after.push(() => this.settle())
  }

  // Lamps of the car being driven: two pale in front, two red behind.
  glow() {
    const g = new THREE.Group(), map = canvasTexture(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.18, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64) })
    for (const [color, size] of [['#ffe2ae', 0.75], ['#ff2a1c', 0.5]]) for (const s of [1, -1]) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); m.scale.setScalar(size); m.userData.s = s; g.add(m) }
    g.visible = false; return g
  }
  make(id, kind, x, z, ry, paint, vehicles) {
    const { R, world } = this.sim, mesh = vehicles.make(kind, paint), wheels = vehicles.parts[kind].wheels; this.group.add(mesh)
    const rot = new THREE.Quaternion().setFromAxisAngle(UP, ry)
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 0.12, z).setRotation(rot).setLinearDamping(0.06).setAngularDamping(0.9).setCcdEnabled(true)
      .setAdditionalMassProperties(MASS, { x: 0, y: 0.3, z: 0.05 }, { x: 1500, y: 1750, z: 520 }, { x: 0, y: 0, z: 0, w: 1 }))
    const hit = groups(G.CAR, G.STATIC | G.PROP | G.PLAYER | G.CAR | G.RAG), car = { id, body, mesh, wheels, paint: paint || { sedan: '#a03a30', saloon: '#c9c39c', raider: '#5a4a44' }[kind], half: KINDS[kind].size[2], kind: 'car', home: [x, z, ry], input: { gas: 0, steer: 0, hand: false }, steer: 0, speed: 0, jolt: 0, flipped: 0, spin: [0, 0, 0, 0], slip: 0 }
    for (const [hx, hy, hz, y, dz] of [[0.86, 0.27, 2.12, 0.55, 0], [0.64, 0.2, 0.95, 1.02, -0.28]]) {
      const c = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, dz).setDensity(0).setFriction(0.25).setRestitution(0.12).setCollisionGroups(hit), body)
      this.sim.owner.set(c.handle, car)
    }
    const vc = (car.vc = world.createVehicleController(body)); vc.indexUpAxis = 1; vc.setIndexForwardAxis = 2
    WHEELS.forEach(([wx, wz], i) => {
      vc.addWheel({ x: wx, y: HARD, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, RAD)
      vc.setWheelSuspensionStiffness(i, 34); vc.setWheelSuspensionCompression(i, 3.4); vc.setWheelSuspensionRelaxation(i, 4.6)
      vc.setWheelMaxSuspensionTravel(i, 0.24); vc.setWheelMaxSuspensionForce(i, 40000); vc.setWheelSideFrictionStiffness(i, 1); vc.setWheelFrictionSlip(i, 2.2)
    })
    car.track = this.sim.track(body, mesh); car.vel = new THREE.Vector3()
    return car
  }

  fixed(h) {
    for (const c of this.list) {
      const { vc, input } = c, on = c === this.driver, s = c.speed
      if (!on && c.body.isSleeping()) continue
      const gas = on ? input.gas : 0, hand = on ? input.hand : false
      // Less steering at speed, eased in so the keyboard does not snap the wheels.
      const lock = 0.62 / (1 + Math.max(0, Math.abs(s) - 4) * 0.075), target = on ? input.steer * lock : 0
      c.steer += (target - c.steer) * (1 - Math.exp(-h * (Math.abs(target) > Math.abs(c.steer) ? 6.5 : 10)))
      const braking = gas * s < -0.6, top = gas > 0 ? 29 : 9
      const force = braking || hand ? 0 : gas * 9800 * Math.max(0, 1 - (Math.abs(s) / top) ** 2.2)
      const brake = hand ? 0 : braking ? 34 : !on ? 22 : Math.abs(gas) < 0.05 ? 3.5 : 0
      for (let i = 0; i < 4; i++) {
        const front = i < 2
        vc.setWheelSteering(i, front ? c.steer : 0); vc.setWheelEngineForce(i, front ? force * 0.18 : force * 0.32)
        vc.setWheelBrake(i, hand && !front ? 40 : front ? brake : brake * 0.7)
        vc.setWheelFrictionSlip(i, front ? 2.3 : hand ? 0.75 : 2.1)
      }
      vc.updateVehicle(h, this.sim.R.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.CAR, G.STATIC), (col) => this.sim.owner.get(col.handle) !== c)
      const r = c.body.rotation(); q.set(r.x, r.y, r.z, r.w)
      const vel = c.body.linvel(); v.set(vel.x, vel.y, vel.z)
      // Air resistance plus downforce keep it planted when fast.
      c.body.applyImpulse({ x: -v.x * v.length() * 0.55 * h, y: -Math.min(4200, v.lengthSq() * 5) * h, z: -v.z * v.length() * 0.55 * h }, false)
      // Rolled over with someone inside: ease it back onto its wheels.
      w.set(0, 1, 0).applyQuaternion(q); c.flipped = on && w.y < 0.4 && v.length() < 2.5 ? c.flipped + h : 0
      if (c.flipped > 1.1) this.right(c)
    }
  }
  right(c) { const p = c.body.translation(); w.set(0, 0, 1).applyQuaternion(q); c.body.setRotation(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(w.x, w.z)), true); c.body.setTranslation({ x: p.x, y: 0.6, z: p.z }, true); c.body.setAngvel({ x: 0, y: 0, z: 0 }, true); c.flipped = 0 }

  settle() { // after each step: forward speed, and how hard the last knock was
    for (const c of this.list) {
      const n = c.body.linvel(), r = c.body.rotation(); v.set(n.x, n.y, n.z)
      const change = Math.hypot(v.x - c.vel.x, v.z - c.vel.z); c.jolt = Math.max(c.jolt, change > 1.6 ? change : 0); c.vel.copy(v)
      q.set(r.x, r.y, r.z, r.w); w.set(0, 0, 1).applyQuaternion(q); c.speed = v.dot(w)
      w.set(1, 0, 0).applyQuaternion(q); c.slip = Math.abs(v.dot(w))
      for (let i = 0; i < 4; i++) if (!(i > 1 && c === this.driver && c.input.hand)) c.spin[i] += (c.speed / RAD) * STEP
    }
  }

  sync() {
    this.list.forEach((c) => {
      M.compose(c.track.p, c.track.q, ONE)
      const W = c.wheels
      WHEELS.forEach(([side], k) => {
        const [wx, wz] = k < 2 ? W.front : W.back, s = Math.sign(side), len = c.vc.wheelSuspensionLength(k) ?? REST
        w.set(s * wx, HARD - len + W.r - RAD, wz); q.setFromEuler(E.set(c.spin[k], k < 2 ? c.steer : 0, 0, 'YXZ')); if (s < 0) q.multiply(BACK) // the rims face out on both sides
        const m = new THREE.Matrix4().compose(w, q, ONE).premultiply(M); c.set.mesh.setMatrixAt(c.slot * 4 + k, m)
      })
    })
    for (const s of this.sets) s.mesh.instanceMatrix.needsUpdate = true
    const d = this.driver; this.lamps.visible = !!d; if (d) this.lamps.children.forEach((m, i) => { const f = i < 2; m.position.set(m.userData.s * 0.6, f ? 0.62 : 0.68, f ? d.half + 0.04 : -d.half - 0.04).applyQuaternion(d.track.q).add(d.track.p); if (!f) m.material.opacity = d.input.gas * d.speed < -0.6 || d.input.hand ? 1 : 0.45 })
  }

  near(p, reach = 2.1) { // closest car whose side is within reach
    let best = null, bd = reach
    for (const c of this.list) { v.copy(p).sub(c.track.p).applyQuaternion(q.copy(c.track.q).invert()); const d = Math.hypot(Math.max(0, Math.abs(v.x) - 0.9), Math.max(0, Math.abs(v.z) - 2.2)); if (d < bd && Math.abs(v.y) < 2.5) { bd = d; best = c } }
    return best
  }
  exitSpot(c) {
    for (const [x, z] of [[1.55, 0.1], [-1.55, 0.1], [0, -3], [0, 3], [2.4, -1.5], [-2.4, -1.5]]) { v.set(x, 0, z).applyQuaternion(c.track.q).add(c.track.p); if (this.sim.clear({ x: v.x, y: v.y + 1.15, z: v.z }, { x: 0.3, y: 0.7, z: 0.3 }, 0, G.STATIC | G.CAR)) return v.clone() }
    return c.track.p.clone().setY(c.track.p.y + 1.5)
  }
}
