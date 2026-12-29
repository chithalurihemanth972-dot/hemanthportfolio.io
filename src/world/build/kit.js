import * as THREE from 'three'
import { rng } from './rng.js'

// Collects thousands of small shapes and emits one mesh per material, so the whole city costs a few dozen draw calls.
const flat = new WeakMap()
const V = new THREE.Vector3(), Nn = new THREE.Vector3(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), C = new THREE.Color()
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1)
const unit = new THREE.BoxGeometry(1, 1, 1)
const cyls = {}, MANY = new Set(['concrete', 'plaster', 'brick', 'asphalt'])

export class Kit {
  constructor() { this.bins = {}; this.stack = [new THREE.Matrix4()]; this.r = rng(99) }

  at(x, y, z, ry, fn, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), ONE)
    this.stack.push(this.top().clone().multiply(m))
    fn()
    this.stack.pop()
  }
  top() { return this.stack[this.stack.length - 1] }

  // pos is the centre. uv is texture repeats per metre.
  add(mat, geo, { p = [0, 0, 0], r, s = [1, 1, 1], c = '#ffffff', uv = 0.25, vary = 0.14 } = {}) {
    let g = flat.get(geo)
    if (!g) { g = geo.index ? geo.toNonIndexed() : geo; flat.set(geo, g) }
    const pos = g.attributes.position.array, nor = g.attributes.normal.array
    Q.identity(); if (r) Q.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ'))
    M.compose(P.set(p[0], p[1], p[2]), Q, ONE).premultiply(this.top())
    // Split by city block so whatever is off screen, or outside the shadow area, is skipped. Materials with little in them get bigger blocks: fewer things to draw.
    const k = MANY.has(mat) ? 1 : 2.5, bin = (this.bins[`${mat}|${Math.round(M.elements[14] / 40 / k)}|${Math.round(M.elements[12] / 60 / k)}`] ||= { p: [], n: [], u: [], c: [] })
    NM.setFromMatrix4(M)
    const shade = 1 - vary / 2 + this.r() * vary, ou = this.r() * 7, ov = this.r() * 7
    C.set(c)
    const cr = C.r * shade, cg = C.g * shade, cb = C.b * shade
    for (let i = 0; i < pos.length; i += 3) {
      V.set(pos[i] * s[0], pos[i + 1] * s[1], pos[i + 2] * s[2])
      Nn.set(nor[i] / s[0], nor[i + 1] / s[1], nor[i + 2] / s[2]).normalize()
      const ax = Math.abs(Nn.x), ay = Math.abs(Nn.y), az = Math.abs(Nn.z)
      if (ax >= ay && ax >= az) bin.u.push(V.z * uv + ou, V.y * uv + ov)
      else if (ay >= az) bin.u.push(V.x * uv + ou, V.z * uv + ov)
      else bin.u.push(V.x * uv + ou, V.y * uv + ov)
      V.applyMatrix4(M); Nn.applyMatrix3(NM)
      bin.p.push(V.x, V.y, V.z); bin.n.push(Nn.x, Nn.y, Nn.z); bin.c.push(cr, cg, cb)
    }
  }

  // x and z are the centre, y is the underside.
  box(mat, w, h, d, x, y, z, o = {}) { this.add(mat, unit, { ...o, p: [x, y + h / 2, z], s: [w, h, d] }) }

  // Rod between two points.
  rod(mat, a, b, radius, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length()
    const sides = o.sides || 5
    const g = (cyls[sides] ||= new THREE.CylinderGeometry(1, 1, 1, sides, 1))
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), 'YXZ')
    this.add(mat, g, { ...o, p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z], s: [radius, len, radius] })
  }

  build(materials) {
    const group = new THREE.Group()
    for (const [key, b] of Object.entries(this.bins)) {
      const name = key.split('|')[0]
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2))
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3))
      const m = new THREE.Mesh(g, materials[name])
      m.name = name; m.receiveShadow = true; m.castShadow = name !== 'asphalt' && name !== 'dirt' && name !== 'sand'; m.matrixAutoUpdate = false
      group.add(m)
    }
    this.bins = {}
    return group
  }
}
