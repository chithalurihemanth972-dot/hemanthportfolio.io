import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { YARDS } from '../../citymap.js'
import { Kit } from '../build/kit.js'
import { rng } from '../build/rng.js'
import { G, groups } from './sim.js'

const M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0)
// A road cone: heavy rubber foot, a hollow plastic body with two reflective sleeves, faded, scuffed and splashed.
function roadCone() {
  const S = [[0.172, -0.302], [0.172, -0.29], [0.166, -0.284], [0.15, -0.28], [0.146, -0.268], [0.1235, -0.14], [0.1265, -0.138], [0.1005, 0.012], [0.0975, 0.014], [0.086, 0.078], [0.089, 0.08], [0.0725, 0.176], [0.0695, 0.178], [0.043, 0.33], [0.0415, 0.338], [0.036, 0.342], [0.031, 0.338], [0.03, 0.32], [0.05, 0.16]]
  const body = new THREE.LatheGeometry(S.map(([x, y]) => new THREE.Vector2(x, y)), 28), p = body.attributes.position, uv = body.attributes.uv
  for (let i = 0; i < p.count; i++) { const inside = i % S.length > 16; uv.setXY(i, uv.getX(i), inside ? 0.02 : 0.25 + 0.75 * (p.getY(i) + 0.302) / 0.65) }
  const k = 0.205, r = 0.05, f = new THREE.Shape(); f.moveTo(-k + r, -k); f.lineTo(k - r, -k); f.quadraticCurveTo(k, -k, k, -k + r); f.lineTo(k, k - r); f.quadraticCurveTo(k, k, k - r, k); f.lineTo(-k + r, k); f.quadraticCurveTo(-k, k, -k, k - r); f.lineTo(-k, -k + r); f.quadraticCurveTo(-k, -k, -k + r, -k)
  const foot = new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, -0.332, 0), q = foot.attributes.position, u = foot.attributes.uv
  for (let i = 0; i < q.count; i++) u.setXY(i, 0.5 + q.getX(i) * 1.1, 0.11 + q.getZ(i) * 0.48)
  const g = mergeGeometries([body.toNonIndexed(), foot]); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g
}
function conePicture() {
  const c = document.createElement('canvas'), W = (c.width = 512), H = (c.height = 512), x = c.getContext('2d', { willReadFrequently: true }), r = rng(17), Y = (y) => H * (1 - (0.25 + (0.75 * (y + 0.302)) / 0.65))
  let g = x.createLinearGradient(0, 0, 0, H * 0.75); g.addColorStop(0, '#c9562a'); g.addColorStop(0.5, '#d4481a'); g.addColorStop(1, '#b53c17'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#1b1918'; x.fillRect(0, H * 0.75, W, H * 0.25)
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '90,84,78' : '10,9,9'},${0.1 + r() * 0.25})`; x.fillRect(r() * W, H * (0.75 + r() * 0.25), 1 + r() * 3, 1 + r() * 2) }
  for (const [a, b] of [[-0.139, 0.013], [0.079, 0.177]]) { // reflective sleeves: a fine honeycomb under the dirt
    const t = Y(b), h = Y(a) - t; x.fillStyle = '#cfcbc2'; x.fillRect(0, t, W, h); x.strokeStyle = 'rgba(120,118,112,.5)'; x.lineWidth = 0.8; for (let i = -H; i < W; i += 7) for (const s of [1, -1]) { x.save(); x.beginPath(); x.rect(0, t, W, h); x.clip(); x.beginPath(); x.moveTo(s > 0 ? i : W - i, t); x.lineTo(s > 0 ? i + h : W - i - h, t + h); x.stroke(); x.restore() }
    x.fillStyle = 'rgba(40,30,24,.55)'; x.fillRect(0, t, W, 2); x.fillRect(0, t + h - 2, W, 2.5)
  }
  for (let i = 0; i < 46; i++) { const a = r() * W, b = r() * H * 0.72; x.strokeStyle = r() < 0.55 ? `rgba(22,18,16,${0.18 + r() * 0.4})` : `rgba(236,170,130,${0.12 + r() * 0.25})`; x.lineWidth = 0.6 + r() * (r() < 0.2 ? 7 : 1.6); x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 70, b + (r() - 0.3) * 60); x.stroke() }
  for (let i = 0; i < 260; i++) { const h = r() ** 2, a = r() * W, b = H * 0.75 - h * H * 0.6, s = 2 + r() * 16 * (1 - h); g = x.createRadialGradient(a, b, 0, a, b, s); g.addColorStop(0, `rgba(46,34,25,${0.5 - h * 0.3})`); g.addColorStop(1, 'rgba(46,34,25,0)'); x.fillStyle = g; x.fillRect(a - s, b - s, s * 2, s * 2) }
  for (let i = 0; i < 26; i++) { const a = r() * W, b = r() * H * 0.4, h = 40 + r() * 150; g = x.createLinearGradient(0, b, 0, b + h); g.addColorStop(0, 'rgba(30,22,17,.34)'); g.addColorStop(1, 'rgba(30,22,17,0)'); x.fillStyle = g; x.fillRect(a, b, 1.5 + r() * 5, h) }
  g = x.createLinearGradient(0, H * 0.5, 0, H * 0.75); g.addColorStop(0, 'rgba(38,28,21,0)'); g.addColorStop(1, 'rgba(38,28,21,.62)'); x.fillStyle = g; x.fillRect(0, H * 0.5, W, H * 0.25)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t
}

// Loose things with real mass: they topple, roll, stack, float down the street in front of a bumper.
const TYPES = {
  drum: { mass: 28, shape: (R) => R.ColliderDesc.cylinder(0.44, 0.29), build: (k) => { k.rod('p', [0, -0.44, 0], [0, 0.44, 0], 0.28, { c: '#ffffff', sides: 16 }); for (const y of [-0.43, -0.15, 0.15, 0.41]) k.rod('p', [0, y, 0], [0, y + 0.03, 0], 0.297, { c: '#e8e2da', sides: 16 }) }, map: 'metal' },
  crate: { mass: 16, shape: (R) => R.ColliderDesc.cuboid(0.36, 0.36, 0.36), build: (k) => { k.box('p', 0.68, 0.68, 0.68, 0, -0.34, 0, { c: '#c9b08a' }); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box('p', 0.09, 0.72, 0.09, a * 0.32, -0.36, b * 0.32, { c: '#e2cba4' }); k.box('p', 0.72, 0.09, 0.09, 0, a * 0.315 - 0.045, b * 0.32, { c: '#e2cba4' }); k.box('p', 0.09, 0.09, 0.72, b * 0.32, a * 0.315 - 0.045, 0, { c: '#e2cba4' }) } }, map: 'wood' },
  cone: { mass: 3, shape: (R) => R.ColliderDesc.cone(0.34, 0.2), make: roadCone, picture: conePicture },
  bin: { mass: 11, shape: (R) => R.ColliderDesc.cylinder(0.42, 0.3), build: (k) => { k.rod('p', [0, -0.42, 0], [0, 0.34, 0], 0.27, { c: '#7d8a88', sides: 14 }); k.rod('p', [0, 0.34, 0], [0, 0.4, 0], 0.31, { c: '#98a5a2', sides: 14 }); k.box('p', 0.16, 0.04, 0.04, 0, 0.4, 0, { c: '#5b6664' }); for (let i = 0; i < 8; i++) k.box('p', 0.03, 0.72, 0.03, Math.sin(i * 0.785) * 0.275, -0.4, Math.cos(i * 0.785) * 0.275, { c: '#65716f' }) }, map: 'metal' },
  ball: { mass: 0.5, bounce: 0.82, shape: (R) => R.ColliderDesc.ball(0.3), build: (k) => { for (let i = 0; i < 6; i++) k.add('p', new THREE.SphereGeometry(0.3, 4, 12, (i / 6) * 6.283, 6.283 / 6), { c: ['#ff5f8f', '#fff6ea', '#36c5bb', '#fff6ea', '#ffbe4a', '#fff6ea'][i], vary: 0 }) } },
}

export class Props {
  constructor(sim, nav, { tex, lite, share }) {
    this.sim = sim; this.group = new THREE.Group(); this.list = []
    const r = rng(71), want = { drum: [], crate: [], cone: [], bin: [], ball: [] }
    const add = (t, x, y, z, ry = r() * 6, boom) => nav.open(x, z) && want[t].push({ x, y, z, ry, boom })
    for (const [x0, x1, z0, z1] of YARDS) { // stacks in the yards
      const x = (x0 + x1) / 2 - 4, z = (z0 + z1) / 2 + r.range(-8, 8)
      for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) add('crate', x + i * 0.78 + l * 0.39, 0.32 + l * 0.725, z, 0)
      for (let i = 0; i < 3; i++) add('drum', x + r.range(-3, 3), 0.4, z + 3 + i * 0.75, 0, i === 1)
    }
    for (const [x, z] of [[7.3, 26], [-7.6, 9.8], [7.6, -29], [-7.5, -44], [7.6, -66], [-67.5, 40], [-67.5, -20], [53, -25], [52.5, 26], [-52.6, -70], [67.6, -60], [67.6, 12]]) { add('drum', x, 0.6, z, 0, true); add('drum', x + 0.72, 0.6, z + 0.3, 0); if (r() < 0.6) add('drum', x + 0.3, 0.6, z + 0.95, 0) }
    for (const [x, z] of [[2, 14.6], [-1.5, -26.6], [57, -43], [-57, 15.6], [18, 4], [-16, 10.2], [34, -89], [-34, 61]]) for (let i = 0; i < 4; i++) { add('cone', x + i * 1.15 - 1.7, 0.4, z + r.range(-0.2, 0.2), r() * 6); if (i === 2 && want.cone.length) want.cone.at(-1).tip = true } // one in each row has been knocked over
    for (const [x, z] of [[-9.3, 18], [9.2, -11], [-9.3, -46.5], [9.3, -73], [-52, 20], [52, -60], [-68, -48], [-68, 30], [12, 1], [-30, -40.5]]) { add('bin', x, 0.56, z); if (r() < 0.5) add('bin', x + 0.1, 0.56, z + 0.8) }
    for (let i = 0; i < 9; i++) add('ball', r.range(73, 82), 0.2, r.range(-80, 60))
    for (const [t, spots] of Object.entries(want)) {
      const T = TYPES[t], n = Math.max(2, Math.ceil(spots.length * share)), kit = new Kit(); T.build?.(kit)
      const surf = T.picture ? { map: T.picture() } : T.map ? tex[T.map] : {}, mat = lite ? new THREE.MeshLambertMaterial({ vertexColors: true, map: surf.map || null }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: t === 'ball' ? 0.35 : t === 'cone' ? 0.62 : 0.8, metalness: T.map === 'metal' ? 0.3 : 0, ...surf })
      const mesh = new THREE.InstancedMesh(T.make ? T.make() : kit.build({ p: mat }).children[0].geometry, mat, n); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh)
      const stepBy = spots.length / n
      for (let i = 0; i < n; i++) {
        const s = spots[Math.floor(i * stepBy)], { R, world } = sim
        const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(s.x, s.y, s.z).setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(s.tip ? 1.45 : 0, s.ry, 0, 'YXZ'))).setLinearDamping(0.08).setAngularDamping(t === 'ball' ? 0.25 : 0.6))
        const col = world.createCollider(T.shape(R).setMass(T.mass).setFriction(0.75).setRestitution(T.bounce ?? 0.12).setCollisionGroups(groups(G.PROP, 63)), body)
        const o = { kind: 'prop', type: t, body, col, mesh, i, home: s, track: sim.track(body, null) }
        sim.owner.set(col.handle, o); this.list.push(o)
        mesh.setColorAt(i, t === 'cone' ? new THREE.Color().setScalar(r.range(0.62, 1)) : new THREE.Color(t !== 'drum' ? '#ffffff' : s.boom ? '#b0392f' : r.pick(['#3f8f8a', '#d9a23e', '#8a8f96'])))
      }
    }
  }
  sync() {
    for (const o of this.list) { if (o.track.p.y < -6) { o.body.setTranslation(o.home, true); o.body.setLinvel(ZERO, true); o.track.jump() } o.mesh.setMatrixAt(o.i, M.compose(o.track.p, o.track.q, ONE)); o.mesh.instanceMatrix.needsUpdate = true }
  }
}
