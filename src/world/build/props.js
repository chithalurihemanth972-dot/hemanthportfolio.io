import * as THREE from 'three'

const ex = (shape, depth, bevel = 0, seg = 6) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg })
  g.translate(0, 0, -depth / 2)
  return g
}
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
const lens = new THREE.CylinderGeometry(0.33, 0.33, 0.2, 18).rotateX(Math.PI / 2)

const barrier = ex(poly([[-0.4, 0], [0.4, 0], [0.4, 0.12], [0.17, 0.4], [0.1, 0.9], [-0.1, 0.9], [-0.17, 0.4], [-0.4, 0.12]]), 2.9, 0.02)
const lump = (() => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.x = Math.sign(v.x) * Math.abs(v.x) ** 0.6; v.z = Math.sign(v.z) * Math.abs(v.z) ** 0.7; p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals()
  return g
})()
const dish = new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, 0.75).rotateX(Math.PI / 2).translate(0, 0, -0.8)
const drum = new THREE.CylinderGeometry(0.29, 0.29, 0.88, 14)

// Cast concrete road barrier: slots for the forklift, lifting loops, steel joints at the ends, hazard paint worn through, chipped edges.
const stripe = ex(poly([[0, 0], [0.2, 0], [0.42, 0.34], [0.22, 0.34]]), 0.006), chip = new THREE.DodecahedronGeometry(1, 0)
export const jersey = (kit, x, z, ry, tilt = 0) => kit.at(x, 0, z, ry, () => {
  kit.add('concrete', barrier, { c: '#8f877a', uv: 0.55 })
  for (const e of [-0.72, 0.72]) kit.box('dark', 0.83, 0.1, 0.34, 0, -0.005, e, { c: '#0c0b0a' })
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) if ((i * 7 + Math.round(x * 3) + s) % 9) kit.add('concrete', stripe, { p: [s * 0.158, 0.485, s * (-1.3 + i * 0.43)], r: [0, -s * Math.PI / 2, 0], c: i % 2 ? '#b3aa98' : '#7c2c20', uv: 0.9, vary: 0.4 })
    kit.box('dark', 0.86 - 0.02, 0.012, 0.03, 0, 0.12, s * 1.46, { c: '#2a2622' })
    for (const y of [0.24, 0.68]) kit.rod('metal', [-0.05, y, s * 1.45], [-0.05, y, s * 1.54], 0.013, { c: '#5a3a28' }), kit.rod('metal', [0.05, y, s * 1.45], [0.05, y, s * 1.54], 0.013, { c: '#5a3a28' }), kit.rod('metal', [-0.055, y, s * 1.54], [0.055, y, s * 1.54], 0.013, { c: '#5a3a28' })
    kit.rod('metal', [0, 0.88, s * 0.72 - 0.09], [0, 0.965, s * 0.72 - 0.06], 0.011, { c: '#5a3a28' }); kit.rod('metal', [0, 0.965, s * 0.72 - 0.06], [0, 0.965, s * 0.72 + 0.06], 0.011, { c: '#5a3a28' }); kit.rod('metal', [0, 0.965, s * 0.72 + 0.06], [0, 0.88, s * 0.72 + 0.09], 0.011, { c: '#5a3a28' })
  }
  for (const [a, b, c, r] of [[0.1, 0.9, -1.1, 0.07], [-0.1, 0.89, 0.34, 0.05], [0.4, 0.1, 0.9, 0.07], [-0.4, 0.08, -0.4, 0.06], [0.09, 0.9, 1.42, 0.09]]) kit.add('concrete', chip, { p: [a, b, c], r: [a * 9, c * 5, b], s: [r, r * 0.6, r * 1.5], c: '#6d665b', uv: 1.4 })
  for (const [a, c, r] of [[0.55, -0.9, 0.05], [-0.52, 0.5, 0.06], [0.6, 1.2, 0.035], [0.5, 0.2, 0.03]]) kit.add('concrete', chip, { p: [a, r * 0.5, c], r: [c, a * 7, 0.3], s: [r * 1.3, r, r], c: '#7f776b', uv: 1.4 })
}, 0, tilt)

export function sandbags(kit, x, z, ry, len, rows, r) {
  kit.at(x, 0, z, ry, () => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < len - j; i++) {
      kit.add('fabric', lump, { p: [(i - (len - j) / 2 + 0.5) * 0.62, 0.13 + j * 0.23, r.range(-0.05, 0.05)], r: [r.range(-0.08, 0.08), r.range(-0.12, 0.12), r.range(-0.06, 0.06)], s: [0.32, 0.135, 0.22], c: '#94886d', uv: 1.5, vary: 0.3 })
    }
  })
}

export function hedgehog(kit, x, z, ry) {
  kit.at(x, 0.62, z, ry, () => {
    for (const [a, b] of [[[-0.8, -0.6, -0.5], [0.8, 0.65, 0.5]], [[0.8, -0.6, -0.5], [-0.8, 0.65, 0.5]], [[0, -0.6, 0.85], [0, 0.65, -0.85]]]) kit.rod('metal', a, b, 0.085, { c: '#5f574c', sides: 4 })
  })
}

export function lamp(kit, x, z, side, lean = 0) {
  kit.at(x, 0, z, 0, () => {
    kit.rod('metal', [0, 0, 0], [0, 0.5, 0], 0.14, { c: '#4f4a42', sides: 8 })
    kit.rod('metal', [0, 0, 0], [0, 7.4, 0], 0.075, { c: '#5b564c', sides: 8 })
    kit.rod('metal', [0, 7.35, 0], [side * 0.8, 7.9, 0], 0.05, { c: '#5b564c', sides: 6 })
    kit.rod('metal', [side * 0.78, 7.89, 0], [side * 2, 8, 0], 0.045, { c: '#5b564c', sides: 6 })
    kit.box('metal', 0.75, 0.12, 0.28, side * 2.1, 7.93, 0, { c: '#4a463f' })
  }, 0, lean)
}

export function trafficLight(kit, x, z, side) {
  kit.at(x, 0, z, 0, () => {
    kit.rod('metal', [0, 0, 0], [0, 6, 0], 0.1, { c: '#4f4a42', sides: 8 })
    kit.rod('metal', [0, 5.8, 0], [side * 5, 6.1, 0], 0.06, { c: '#4f4a42', sides: 6 })
    for (const [dx, a] of [[2.6, 0.05], [4.7, 0.32]]) kit.at(side * dx, 5.9, 0, 0, () => {
      kit.box('metal', 0.36, 1.05, 0.28, 0, -1.05, 0, { c: '#38352f' })
      for (let i = 0; i < 3; i++) { kit.add('glass', lens, { p: [0, -0.22 - i * 0.32, 0.12], s: [0.36, 0.36, 0.5], c: ['#4a1a15', '#4b3a18', '#1d3122'][i] }); kit.box('metal', 0.3, 0.03, 0.16, 0, -0.1 - i * 0.32, 0.2, { c: '#38352f' }) }
    }, 0, a)
  }, 0, side * -0.04)
}

export function pole(kit, x, z) {
  kit.rod('wood', [x, 0, z], [x + 0.1, 9, z], 0.13, { c: '#74695a', sides: 7 })
  kit.box('wood', 2, 0.14, 0.14, x + 0.1, 8.3, z, { c: '#74695a' })
}
export function wire(kit, a, b, sag) {
  let prev = a
  for (let i = 1; i <= 9; i++) {
    const t = i / 9, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]
    kit.rod('dark', prev, q, 0.018, { c: '#161412', sides: 3 }); prev = q
  }
}

// Elevated road, broken where it used to cross the street.
export function flyover(kit, z, r) {
  const deck = (x0, x1, y = 8.6, o = {}) => {
    const w = x1 - x0, x = (x0 + x1) / 2
    kit.box('concrete', w, 0.7, 9, x, y, z, { c: '#8e877a', ...o })
    kit.box('concrete', w, 1.2, 1, x, y - 1.2, z - 2.6, { c: '#7d766a' }); kit.box('concrete', w, 1.2, 1, x, y - 1.2, z + 2.6, { c: '#7d766a' })
    for (const s of [-1, 1]) kit.box('concrete', w, 0.95, 0.25, x, y + 0.7, z + s * 4.38, { c: '#9a9284' })
  }
  deck(-70, -5.2); deck(7.6, 47)
  for (const x of [-36, -13, 14, 36]) {
    kit.rod('concrete', [x, 0, z], [x, 7, z], 0.95, { c: '#8a8376', sides: 16 })
    kit.box('concrete', 1.9, 0.9, 7.6, x, 6.6, z, { c: '#8a8376' })
  }
  for (const [x, s] of [[-5.2, 1], [7.6, -1], [47, 1]]) for (let i = 0; i < 20; i++) {
    const zz = z - 4.2 + i * 0.44, y = 8.7 + r() * 0.5
    kit.rod('metal', [x, y, zz], [x + s * r.range(0.4, 1.7), y - r.range(-0.1, 1.2), zz + r.range(-0.2, 0.2)], 0.024, { c: '#6a5140', sides: 3 })
  }
  // Fallen slab leaning on the right-hand stub.
  kit.at(8.4, 0, z, 0, () => { kit.box('concrete', 7.5, 0.7, 8.4, 0.4, 3.2, 0, { c: '#8e877a' }); kit.box('concrete', 7.5, 0.95, 0.25, 0.4, 3.9, 4.1, { c: '#9a9284' }) }, 0, 0.72)
}

export function tower(kit, x, z, H = 48) {
  kit.at(x, 0, z, 0.35, () => {
    const half = (y) => 3.2 * (1 - y / H) + 0.38, c = '#7f6a60', levels = 15
    const corner = (i, y) => { const h = half(y), s = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4]; return [s[0] * h, y, s[1] * h] }
    for (let l = 0; l < levels; l++) {
      const a = H * (l / levels) ** 0.88, b = H * ((l + 1) / levels) ** 0.88
      for (let i = 0; i < 4; i++) {
        kit.rod('metal', corner(i, a), corner(i, b), 0.11, { c, sides: 6 })
        kit.rod('metal', corner(i, a), corner(i + 1, b), 0.045, { c, sides: 4 }); kit.rod('metal', corner(i + 1, a), corner(i, b), 0.045, { c, sides: 4 })
        kit.rod('metal', corner(i, b), corner(i + 1, b), 0.05, { c, sides: 4 })
      }
    }
    for (let i = 0; i < 4; i++) kit.box('concrete', 1.3, 0.7, 1.3, corner(i, 0)[0], -0.1, corner(i, 0)[2], { c: '#8f887b' })
    kit.rod('metal', [0, H, 0], [0, H + 5, 0], 0.05, { c, sides: 5 })
    for (const [y, a, s] of [[31, 0.2, 1.5], [25, 2.2, 1.25], [36, -1.3, 1], [19, -0.5, 1.6]]) {
      const h = half(y) + 0.45
      kit.at(Math.sin(a) * h, y, Math.cos(a) * h, a, () => { kit.add('metal', dish, { s: [s, s, s], c: '#b3ab9c' }); kit.add('metal', dish, { s: [s * 0.98, s * 0.98, s * 0.9], c: '#8f887b', r: [0, Math.PI, 0], p: [0, 0, -s * 1.5] }); kit.rod('metal', [0, 0, -0.5], [0, 0, s * 0.7], 0.03, { c }) }, -0.12)
    }
    for (const y of [17, 34]) kit.box('metal', half(y) * 2 + 1.3, 0.08, half(y) * 2 + 1.3, 0, y, 0, { c: '#5d564c' })
  })
}

export const barrel = (kit, x, z, c = '#6d4a38', lying = false, y = 0) => kit.add('metal', drum, { p: [x, y + (lying ? 0.3 : 0.44), z], r: lying ? [Math.PI / 2, 0.6, 0] : [0, 0, 0], c, uv: 0.6 })

export function deadTree(kit, x, z, r, size = 1) {
  const grow = (p, dir, len, rad, depth) => {
    let q = p
    for (let i = 0; i < 2; i++) {
      dir = dir.clone().add(new THREE.Vector3(r.range(-0.2, 0.2), r.range(-0.03, 0.12), r.range(-0.2, 0.2))).normalize()
      const n = q.clone().addScaledVector(dir, len / 2)
      kit.rod('wood', q.toArray(), n.toArray(), rad * (1 - i * 0.22), { c: '#574e43', sides: depth > 2 ? 7 : 4, uv: 0.5 })
      q = n
    }
    if (depth === 0) return
    const kids = depth > 2 ? 3 : 2 + (r() < 0.4 ? 1 : 0)
    for (let i = 0; i < kids; i++) grow(q, dir.clone().add(new THREE.Vector3(r.range(-0.95, 0.95), r.range(-0.05, 0.6), r.range(-0.95, 0.95))).normalize(), len * r.range(0.62, 0.82), rad * 0.58, depth - 1)
  }
  grow(new THREE.Vector3(x, -0.1, z), new THREE.Vector3(r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)), 2.5 * size, 0.2 * size, 4)
}

export function container(kit, x, y, z, ry, c) {
  kit.at(x, y, z, ry, () => {
    kit.box('metal', 2.3, 2.5, 5.95, 0, 0.05, 0, { c, vary: 0.03 })
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) kit.box('metal', 0.07, 2.3, 0.2, s * 1.17, 0.15, -2.8 + i * 0.4, { c, vary: 0.06 })
    for (const e of [-1, 1]) { for (const s of [-1, 1]) kit.box('metal', 0.16, 2.6, 0.16, s * 1.14, 0, e * 2.98, { c }); kit.box('metal', 2.4, 0.16, 0.16, 0, 2.46, e * 2.98, { c }) }
    for (const k of [-0.7, -0.25, 0.25, 0.7]) kit.rod('metal', [k, 0.2, 3.04], [k, 2.4, 3.04], 0.025, { c: '#cfc4b2' })
  })
}
export function dumpster(kit, x, z, c) {
  kit.at(x, 0, z, 0, () => { kit.box('metal', 1.4, 1.1, 2.1, 0, 0.1, 0, { c }); kit.box('metal', 1.5, 0.08, 2.2, 0, 1.18, 0, { c }); kit.box('rubber', 1.3, 0.07, 1, -0.05, 1.28, -0.55, { c: '#2a2628', r: [0, 0, 0.08] }) })
}
export function lifeguard(kit, x, z, c) {
  kit.at(x, -0.3, z, Math.PI / 2, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.rod('wood', [a * 1.2, 0, b * 1.1], [a, 1.6, b * 0.95], 0.08, { c: '#f0e4d2' })
    kit.box('wood', 2.7, 0.12, 2.6, 0, 1.55, 0, { c: '#f0e4d2' }); kit.box('wood', 2, 1.9, 1.7, 0, 1.67, -0.35, { c })
    kit.box('dark', 1.3, 0.8, 0.05, 0, 2.4, 0.51, { c: '#1b1520' }); kit.box('wood', 2.7, 0.12, 2.6, 0, 3.55, -0.1, { c: '#f7efe2', r: [0.1, 0, 0] })
    for (let i = 0; i < 6; i++) kit.box('wood', 1, 0.06, 0.3, 0, 0.25 + i * 0.24, 2.7 - i * 0.26, { c: '#e6d5bd' })
    for (const s of [-1, 1]) kit.rod('wood', [s * 1.3, 2.4, 1.25], [s * 1.3, 1.6, 1.25], 0.04, { c: '#f0e4d2' }); kit.rod('wood', [-1.3, 2.4, 1.25], [1.3, 2.4, 1.25], 0.04, { c: '#f0e4d2' })
  })
}
const canopy = new THREE.ConeGeometry(1.25, 0.5, 10, 1, true)
export function parasol(kit, x, y, z, c, r) {
  kit.at(x, y, z, r() * 6, () => {
    kit.rod('wood', [0, -0.2, 0], [0, 2.2, 0], 0.03, { c: '#f0e4d2' }); kit.add('fabric', canopy, { p: [0, 2.15, 0], c }); kit.add('fabric', canopy, { p: [0, 2.14, 0], s: [1, -1, 1], r: [Math.PI, 0, 0], c })
    for (const s of [-1, 1]) if (r() < 0.75) { kit.box('wood', 0.62, 0.07, 1.4, s * 0.95, 0.28, 0.1, { c: '#f3e8d6' }); kit.box('wood', 0.62, 0.06, 0.65, s * 0.95, 0.42, -0.85, { c: '#f3e8d6', r: [0.7, 0, 0] }); for (const a of [-0.5, 0.6]) kit.box('wood', 0.55, 0.3, 0.05, s * 0.95, 0, a, { c: '#dccbb0' }) }
  }, r.range(-0.1, 0.1), r.range(-0.1, 0.1))
}
