import * as THREE from 'three'
import { live } from '../../live.js'
import { guidePose, stride, walk } from '../figure.js'

const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), ease = (r, dt) => 1 - Math.exp(-dt * r)
const q = new THREE.Quaternion(), v = new THREE.Vector3()

// A camping lantern hanging from the hand: a warm pool of light that travels with Hemanth.
// The light itself hangs from the scene, not the hand: hiding Hemanth must never take a light away, because every material
// is compiled for a fixed number of lights and would be rebuilt on the spot, freezing the page for seconds.
export function lantern(hand, body, scene) {
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.6, metalness: 0.5 }), glow = new THREE.MeshBasicMaterial({ color: '#ffc978', fog: false })
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m }
  const ring = add(new THREE.TorusGeometry(0.055, 0.005, 6, 18, Math.PI), dark, -0.06); ring.scale.y = 1.15
  add(new THREE.CylinderGeometry(0.032, 0.056, 0.04, 14), dark, -0.075); add(new THREE.CylinderGeometry(0.06, 0.066, 0.05, 14), dark, -0.245); add(new THREE.CylinderGeometry(0.036, 0.042, 0.125, 12), glow, -0.158)
  for (let i = 0; i < 4; i++) { const m = add(new THREE.CylinderGeometry(0.003, 0.003, 0.135, 4), dark, -0.158); m.position.x = Math.sin(i * 1.571) * 0.054; m.position.z = Math.cos(i * 1.571) * 0.054 }
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,210,140,.85)'); r.addColorStop(0.25, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); halo.position.y = -0.158; halo.scale.setScalar(0.85); g.add(halo)
  const light = new THREE.PointLight('#ffb765', 0, 11, 1.5); scene.add(light); let lit = 0
  g.position.set(0.012, -0.085, 0.025); hand.add(g)
  return { group: g, light, halo,
    // Hangs straight down whatever the arm does, and flickers a little.
    update(t, power) { hand.getWorldQuaternion(q).invert(); g.quaternion.copy(q); g.rotateZ(Math.sin(t * 2.2) * 0.07); const f = power * (0.94 + Math.sin(t * 11) * 0.03 + Math.sin(t * 27) * 0.03); g.updateWorldMatrix(false, false); light.position.set(0, -0.16, 0).applyMatrix4(g.matrixWorld); lit += ((body.visible ? 1 : 0) - lit) * 0.2; light.intensity = 5.5 * f * lit; halo.material.opacity = 0.35 + 0.6 * f } }
}

// Hemanth on the portfolio page. Walks ahead of the visitor from stop to stop, waits there, and does something that fits it.
export class Guide {
  constructor(game) { this.game = game; this.pos = new THREE.Vector3(0.4, 0, 22); this.yaw = 0; this.speed = 0; this.phase = 0; this.act = { wave: 0, talk: 0, point: 0, radio: 0 }; this.since = 0; this.id = null; this.foot = 0 }
  // Placed by the run to the lab: position, heading and speed are given. y lifts him with the lift.
  sprint(dt, t, camera, p, yaw, speed, y, pose) {
    const { body, lamp } = this.game, b = body.userData.bones, run = Math.min(1, Math.max(0, (speed - 2.6) / 3.2)); this.pos.set(p.x, 0, p.z); this.yaw = near(this.turn ?? yaw, yaw); this.turn = (this.turn ?? yaw) + (this.yaw - (this.turn ?? yaw)) * ease(8, dt); this.speed = speed; this.phase += (speed * dt) / stride(run)
    const step = Math.floor(this.phase * 2); if (step !== this.foot) { this.foot = step; if (speed > 0.5) live.audio?.step(true, 0.42, 0.4) }
    walk(b, { phase: this.phase, move: Math.min(1, speed / 1.2), run, t }); const back = speed > 2 ? Math.max(0, Math.sin(t * 1.4) - 0.45) * 1.5 : 0, far = Math.hypot(camera.position.x - p.x, camera.position.z - p.z)
    guidePose(b, { lamp: 1 - run * 0.4, wave: 0, talk: 0, point: 0, radio: 0, look: back, tilt: 0, t }); pose?.(b); body.visible = far > 0.9; body.position.set(p.x, y, p.z); body.rotation.set(0, this.turn, 0); body.updateMatrixWorld(true); lamp.update(t, 0.9)
  }
  greet() { this.hello = 3.2 }
  place(p) { this.pos.set(p.x, 0, p.z); this.fresh = true }
  // to: where to be. id: the stop being read, or null on the way. night dims or lifts the lantern. slow: the calm walk of the opening.
  update(dt, t, camera, to, { id, side, night, slow, still }) {
    const { body, lamp } = this.game, b = body.userData.bones, p = this.pos, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz)
    if (d > 16 && !slow) { p.x = to.x - (dx / d) * 5; p.z = to.z - (dz / d) * 5 } // too far behind to be seen catching up
    const want = d < 0.06 ? 0 : Math.min(slow ? 1.7 : 6, d * 2.4); this.speed += (want - this.speed) * ease(9, dt)
    const go = Math.min(d, this.speed * dt); if (d > 0.001) { p.x += (dx / d) * go; p.z += (dz / d) * go }
    const cx = camera.position.x - p.x, cz = camera.position.z - p.z, far = Math.hypot(cx, cz), face = Math.atan2(cx, cz), moving = this.speed > 0.35 && d > 0.12
    this.yaw = near(this.yaw, moving ? Math.atan2(dx, dz) : face + (side === 'right' ? -0.22 : 0.22)); this.turn = near(this.turn ?? this.yaw, this.yaw); this.turn += (this.yaw - this.turn) * (this.fresh ? 1 : ease(moving ? 7 : 4, dt)); this.fresh = false
    const run = Math.min(1, Math.max(0, (this.speed - 2.6) / 3.2)); this.phase += (this.speed * dt) / stride(run)
    const step = Math.floor(this.phase * 2); if (step !== this.foot) { this.foot = step; if (moving) live.audio?.step(run > 0.5, 0.75 * Math.min(1, 3.5 / Math.max(1, far)), 0.3) }
    if (id !== this.id) { this.id = id; this.since = 0 } this.since += dt; this.hello = Math.max(0, (this.hello || 0) - dt)
    // What the hands do here.
    const at = !moving && id, a = this.act, aim = { wave: at && this.hello > 0.3 ? 1 : 0, radio: at === 'contact' ? 1 : 0, point: 0, talk: 0 }
    const mouth = live.audio?.mouth ?? null; if (mouth !== null && at) aim.talk = aim.radio ? 0 : 1; else if (at && !aim.wave && !aim.radio) { const s = this.since % 11; if (side === 'right' && s < 3.6) aim.point = 1; else if (s < 7) aim.talk = 1 }
    for (const k in a) a[k] += (aim[k] - a[k]) * ease(k === 'wave' ? 7 : 4, dt)
    walk(b, { phase: this.phase, move: Math.min(1, this.speed / 1.2), run, t: still ? 0 : t })
    // Eyes on the visitor when standing, glances back while walking.
    const look = Math.max(-0.95, Math.min(0.95, near(0, face - this.turn))) * (moving ? 0.25 + 0.5 * Math.max(0, Math.sin(t * 0.8)) * (1 - run) : 1)
    guidePose(b, { lamp: 1 - run * 0.4, ...a, look, tilt: 0.02 - Math.atan2(camera.position.y - 1.55, far) * 0.6, t: still ? 0 : t })
    if (b.jaw && !still) { this.lips = (this.lips || 0) + ((mouth ?? 0) - (this.lips || 0)) * ease(26, dt); if (mouth !== null || this.lips > 0.02) b.jaw.rotation.x = this.lips * 0.13 }
    body.visible = far > 1.35; body.position.set(p.x, 0, p.z); body.rotation.set(0, this.turn, 0); body.updateMatrixWorld(true)
    lamp.update(still ? 0 : t, 0.4 + night * 0.6)
  }
  get head() { return v.setFromMatrixPosition(this.game.body.userData.bones.head.matrixWorld) }
}
