import * as THREE from 'three'
import { Kit } from './kit.js'
import { rng } from './rng.js'
import { building, room } from './buildings.js'
import { KINDS } from './vehicles.js'
import { FRAMES, TERMINALS, toWorld } from '../places.js'
import * as P from './props.js'
import { AVENUES, LOTS, STREETS, WALKS, YARDS, inStreet } from '../../citymap.js'

// Paint gone grey with ash.
const PLASTER = ['#a8998a', '#8c948f', '#b8a88c', '#a88d76', '#8f8a84', '#bdb4a6', '#98796c', '#949a9a']

// Returns the static scene as plain data plus where to scatter instanced plants and rubble.
// whole: put complete buildings from the Downtown kit on some plots (needs a real GPU).
export async function buildCity(kit, tick, whole) {
  const r = rng(2026)
  const walls = [] // colliders: [minX, maxX, minZ, maxZ, height]
  const vehicles = [] // { kind, m: where it stands, tint }
  const solids = [] // turned boxes: { x, y, z, hx, hy, hz, ry }
  const piles = [], grass = [], ivy = [], neon = [], glows = [], palms = [], towers = []
  const side = (s, z, fn) => kit.at(s * 10, 0, z, s < 0 ? Math.PI / 2 : -Math.PI / 2, fn)
  const pile = (x, z, rad, n, h = 0.6) => piles.push({ x, z, rad, n, h })

  // --- Ground
  const road = new THREE.PlaneGeometry(12.4, 190, 24, 240).rotateX(-Math.PI / 2)
  const rp = road.attributes.position
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), z = rp.getZ(i)
    rp.setY(i, 0.05 * Math.sin(x * 0.9 + z * 0.23) * Math.sin(z * 0.37) - Math.abs(x) * 0.006)
  }
  road.computeVertexNormals()
  kit.add('asphalt', road, { p: [0, 0, -42], uv: 0.26, vary: 0 })
  for (const x of [-60, 60]) {
    const g = new THREE.PlaneGeometry(12.4, 166, 8, 90).rotateX(-Math.PI / 2), p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, 0.012 * Math.sin(p.getX(i) * 0.8 + p.getZ(i) * 0.3) - Math.abs(p.getX(i)) * 0.002)
    g.computeVertexNormals(); kit.add('asphalt', g, { p: [x, 0, -14], uv: 0.26, vary: 0 })
  }
  for (const z of STREETS) kit.add('asphalt', new THREE.PlaneGeometry(132, 11.6, 34, 4).rotateX(-Math.PI / 2), { p: [0, -0.035, z], uv: 0.2, vary: 0 })
  kit.add('dirt', new THREE.PlaneGeometry(280, 420, 2, 2).rotateX(-Math.PI / 2), { p: [-70, -0.12, -50], uv: 0.3, vary: 0 })
  // Beach: slopes under the sea.
  const sand = new THREE.PlaneGeometry(50, 420, 20, 90).rotateX(-Math.PI / 2), sp = sand.attributes.position
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) + 25; sp.setY(i, 0.04 - x * 0.034 + (x > 1 ? 0.05 * Math.sin(x * 0.7 + sp.getZ(i) * 0.31) * Math.sin(sp.getZ(i) * 0.17) : 0)) }
  sand.computeVertexNormals(); kit.add('sand', sand, { p: [95, 0, -50], uv: 0.35, vary: 0, c: '#c4a176' })
  // Pavement slabs and kerbs
  for (const [x0, x1, z0, z1] of WALKS) {
    const long = z1 - z0 > x1 - x0, len = long ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(len / 3.4)), k = len / n
    for (let i = 0; i < n; i++) {
      const at = (long ? z0 : x0) + (i + 0.5) * k, x = long ? (x0 + x1) / 2 : at, z = long ? at : (z0 + z1) / 2
      kit.box('concrete', long ? x1 - x0 : k - 0.04, 0.26, long ? k - 0.04 : z1 - z0, x, -0.14 + r.range(-0.02, 0.012), z, { c: '#b3a596', r: [r.range(-0.008, 0.008), 0, r.range(-0.008, 0.008)], uv: 0.35 })
      if (!long || r() > 0.93) continue
      const road = AVENUES.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))
      kit.box('concrete', 0.24, 0.3, k - 0.1, road + Math.sign(x - road) * 6.12, -0.14, z, { c: '#cfc0ac' })
    }
  }
  // Lane paint: worn double yellow on the avenues, dashes on the streets, crossings at each corner.
  for (const x of AVENUES) for (let z = 67; z > (x ? -96 : -104); z -= 4) if (!inStreet(z, 7.5) && r() < 0.86) for (const s of [-1, 1]) kit.box('concrete', 0.1, 0.02, r.range(2.2, 3.7), x + s * 0.13, x ? 0.006 : 0.035, z, { c: '#d9a84a', vary: 0.4 })
  for (const z of STREETS) for (let x = -52; x < 53; x += 5) if (Math.abs(x) > 8 && r() < 0.75) kit.box('concrete', 2.4, 0.02, 0.12, x, -0.045, z, { c: '#d8cbb4', vary: 0.4 })
  for (const x of AVENUES) for (const z of STREETS) for (const s of [-1, 1]) {
    if ((z === 63 && s > 0) || (z === -91 && s < 0 && x)) continue
    for (let i = 0; i < 9; i++) if (r() < 0.85) kit.box('concrete', 0.5, 0.02, 2.4, x - 4.6 + i * 1.15, x ? 0.004 : 0.03, z + s * 8.6, { c: '#cbbfa8', vary: 0.4 })
  }
  await tick('Laying the road')

  // --- Buildings along the street
  let seed = 10, count = 0, plot = 0
  for (const { x, z, ry, st, row, rect } of LOTS) {
    const main = row === 'main', mat = st ? 'plaster' : r.pick(['plaster', 'plaster', 'plaster', 'brick', 'concrete'])
    const tint = mat === 'brick' ? r.pick(['#c79c86', '#b0887a']) : mat === 'concrete' ? '#b9a99c' : r.pick(PLASTER)
    const floors = st ? 4 : main ? Math.floor(r.range(4, 8)) : row === 'inner' ? Math.floor(r.range(3, 7)) : Math.floor(r.range(5, 11))
    const o = { w: 13.3, d: 11, floors, seed: seed++, damage: main ? r.range(0.8, 2.8) : r.range(0.2, 2), mat, tint, open: !!st, simple: floors > 8 }
    const keep = whole && main && !st && plot++ % 2 === 0
    kit.at(x, 0, z, ry, () => {
      if (keep) { towers.push({ m: kit.top().clone(), kind: towers.length % 2 }); ivy.push({ m: kit.top().clone(), w: o.w, h: [9, 12, 7, 5], seed: seed * 7, open: false }); if (r() < 0.45 && r() < 0.45) r.pick([-1, 1]); return } // draws the same luck as a ruin, so the rest of the street stays put
      const b = building(kit, o), y = (t) => 4 + (t - 1) * 3.5
      if (st) room(kit, { w: 13.3 })
      for (let k = 0; k < (main ? 2 : 1); k++) if (main || r() < 0.4) ivy.push({ m: kit.top().clone(), w: o.w, h: b.tops.map(y), seed: seed * 7 + k, open: !!st })
      if (!st && r() < (main ? 0.45 : 0.6)) { // a sign that still has power
        const tall = r() < 0.45, bay = Math.floor(b.tops.length / 2)
        neon.push({ m: kit.top().clone(), tall, x: tall ? r.pick([-1, 1]) * 4.6 : 0, y: tall ? Math.min(8, y(Math.min(...b.tops)) - 1) : 3.62, k: neon.length })
        kit.box('dark', tall ? 0.16 : 5.6, tall ? 5.4 : 1.15, tall ? 1.3 : 0.1, neon.at(-1).x, tall ? neon.at(-1).y - 2.7 : 3.05, tall ? 0.75 : 0.16, { c: '#1b1520' })
      }
      // Art-deco bands along each surviving floor line.
      if (mat === 'plaster' && !o.simple) for (let f = 1; f <= Math.min(...b.tops); f++) kit.box('plaster', o.w, 0.12, 0.16, 0, y(f) - 0.2, 0.06, { c: '#f3e6d4', vary: 0.05 })
    })
    if (main) pile(x - Math.sign(x) * 0.8, z + r.range(-5, 5), 2, 20)
    if (st) {
      const s = Math.sign(x), x0 = s * 10, x1 = s * 17.2
      walls.push([Math.min(x1, x1 + s * 4), Math.max(x1, x1 + s * 4), z - 7, z + 7], [Math.min(x0, x1), Math.max(x0, x1), z + 6, z + 7], [Math.min(x0, x1), Math.max(x0, x1), z - 7, z - 6])
    } else walls.push([rect[0], rect[1], rect[2] - 0.35, rect[3] + 0.35])
    if (++count % 9 === 0) await tick('Raising the city')
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, d = r.range(128, 168), h = r.range(18, 58), x = Math.sin(a) * d, z = -20 + Math.cos(a) * d
    if ((Math.abs(x) < 26 && z < -120) || x > 62) continue
    const w = r.range(12, 24)
    kit.at(x, 0, z, a, () => { // window bands and pilasters on the side that faces the street
      kit.box('dark', w, h, 14, 0, 0, 0, { c: '#5d574c' }); kit.box('dark', r.range(5, 9), h * 0.14, 10, 0, h, 0, { c: '#4b463e' })
      for (let y = 3; y < h - 2; y += 3.4) kit.box('dark', w * r.range(0.72, 0.94), 1.7, 0.3, 0, y, -7, { c: '#141210' })
      for (let k = 0, n = Math.round(w / 3); k <= n; k++) kit.box('dark', 0.7, h, 0.5, -w / 2 + (k / n) * w, 0, -7.1, { c: '#665f53' })
    })
  }
  await tick('Raising the city')

  // --- Landmarks and wrecks
  P.flyover(kit, -35, r)
  // Overturned barriers narrow the side streets but leave room to drive.
  for (const [x, z, a] of [[19.4, 3.4, 0.2], [19.6, 10.8, -0.3], [-19.4, 11, 0.15], [-20, -32, 0.1], [-44, -87.5, 1.3], [44, 59, 1.5]]) { P.jersey(kit, x, z, a); solids.push({ x, y: 0.45, z, hx: 0.4, hy: 0.45, hz: 1.45, ry: a }) }
  walls.push([7.4, 14, -39.5, -30.5], [-14.2, -11.8, -36, -34], [34.8, 37.2, -36.2, -33.8], [-37.2, -34.8, -36.2, -33.8])
  pile(8, -35, 4.4, 150, 1.3); pile(-7.4, -35, 3, 90, 0.9)
  // kind, x, z, heading, and how it leans. What they look like is in vehicles.js.
  const park = (kind, x, z, ry, { tilt = 0, sink = 0, tint } = {}) => kit.at(x, -sink, z, ry, () => {
    const m = kit.top().clone(), e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ'), [hx, hy, hz] = KINDS[kind].size; vehicles.push({ kind, m, tint }); solids.push({ x: m.elements[12], y: hy, z: m.elements[14], hx, hy, hz, ry: e.y })
    if (kind === 'stripped') for (const [bx, bz] of [[-0.62, 0.95], [0.62, 0.95], [-0.62, -1.3], [0.62, -1.3]]) for (let i = 0; i < 2; i++) kit.box('concrete', 0.2, 0.15, 0.4, bx, i * 0.15, bz, { c: '#8f887c', r: [0, i * 0.4 - 0.2 + bx * 0.3, 0] }) // someone took the wheels and left it on blocks
  }, 0, tilt)
  for (const [kind, x, z, ry, o] of [
    ['burntwagon', -3.6, 15.5, 3.3], ['rusty', 4.3, 24, 2.95, { tilt: 0.02 }], ['police', -4.3, 2.5, 2.1], ['stripped', -4.9, -11.5, 3.05, { sink: 0.03 }], ['burntsedan', 4.6, -25, 3.5], ['police', -4.7, -47, 0.05],
    ['burntwagon', 4.7, -66, 2.9], ['van', -4.6, -62, 0.14], ['burntsedan', 4.4, -84, 3.05], ['rolled', 26, 4.4, 1.77], ['van', -31, 9.6, 4.45], ['rusty', -63.6, 26, 3.05], ['stripped', -56.2, -52, 0.05, { sink: 0.03 }],
    ['saloon', 63.7, -24, 3.05, { tint: '#8d7b52' }], ['police', 56.4, 36, 0.1], ['stripped', -64, -72, 2.97, { sink: 0.03 }], ['van', 28, -38, 1.65], ['rolled', 4.9, 44.5, 3.15],
    ['bus', 4.5, -9, 0.2], ['truck', 4.2, -102, -0.35],
  ]) park(kind, x, z, ry, o)
  side(-1, -77, () => park('truck', 5, -4.4, 0.28))
  walls.push([-18, -11.5, -84, -80, 3], [-20, -14.6, -80.5, -73.6, 2.8])
  // A barricade across the road that did not hold, and barrels people lit to keep warm
  for (const [x, z, a] of [[-4.9, -16.2, 1.45], [-2.5, -16.6, 1.66], [5.2, -17, 1.5]]) { P.jersey(kit, x, z, a); solids.push({ x, y: 0.45, z, hx: 0.4, hy: 0.45, hz: 1.45, ry: a }) }
  P.sandbags(kit, -4.1, -15, 0.1, 5, 3, r); P.hedgehog(kit, 3.6, -14.6, 0.7); solids.push({ x: 3.6, y: 0.6, z: -14.6, hx: 0.7, hy: 0.6, hz: 0.7, ry: 0 })
  for (const [x, z] of [[-7.3, 33], [7.1, 3.4], [-5.2, -17.6], [-2.9, -96.6]]) { P.barrel(kit, x, z, '#4a3228'); solids.push({ x, y: 0.45, z, hx: 0.32, hy: 0.45, hz: 0.32, ry: 0 }) }
  await tick('Placing wrecks')

  // --- Checkpoint
  for (const [x, a, t] of [[-4.9, 1.5, 0], [-2.1, 1.72, 0.02], [5.4, 1.4, 0]]) P.jersey(kit, x, -99.5, a, t)
  P.sandbags(kit, -4.2, -101.5, 0.15, 6, 4, r); P.sandbags(kit, -6.6, -104, 1.5, 5, 3, r)
  for (const [x, z] of [[-2.4, -105.4], [7.4, -98.6]]) P.hedgehog(kit, x, z, r() * 3)
  walls.push([-7, -0.7, -102.2, -98.8, 1.1], [4, 7, -100.2, -98.8, 1])

  // --- Street furniture
  const lamp = (x, z, s, lean) => { P.lamp(kit, x, z, s, lean); solids.push({ x, y: 2, z, hx: 0.11, hy: 2, hz: 0.11, ry: 0 }); if (Math.abs(lean) < 0.1 && r() < 0.8) glows.push([x + s * 2.1, 7.86, z]) }
  for (let z = 44, i = 0; z > -104; z -= 18, i++) lamp(i % 2 ? 6.7 : -6.7, z, i % 2 ? -1 : 1, i === 3 ? 0.35 : r.range(-0.04, 0.04))
  for (const ax of [-60, 60]) for (let z = 50, i = 0; z > -94; z -= 24, i++) lamp(ax + (i % 2 ? 6.8 : -6.8), z, i % 2 ? -1 : 1, r.range(-0.03, 0.03))
  P.trafficLight(kit, 6.9, 13.8, -1); P.trafficLight(kit, -6.9, 0.4, 1)
  for (const x of [-60, 60]) for (const z of [7, -91]) P.trafficLight(kit, x + 6.9, z + 6.8, -1)
  const pz = [46, 20, -4, -26, -54, -80, -104]
  pz.forEach((z, i) => { P.pole(kit, 9, z); if (i) for (const dx of [-0.8, 0, 0.8]) P.wire(kit, [9.1 + dx, 8.45, pz[i - 1]], [9.1 + dx, 8.45, z], r.range(0.8, 1.7)) })
  for (const z of [30, -16, -58]) P.wire(kit, [-10, 11, z], [10, 9.5, z - 6], 1.6)
  // Overhead road sign
  kit.at(0, 0, -57, 0, () => {
    kit.rod('metal', [-6.9, 0, 0], [-6.9, 7, 0], 0.12, { c: '#5b564c', sides: 8 }); kit.rod('metal', [6.9, 0, 0], [6.9, 7, 0], 0.12, { c: '#5b564c', sides: 8 })
    for (const y of [6.4, 7]) kit.rod('metal', [-6.9, y, 0], [6.9, y, 0], 0.07, { c: '#5b564c', sides: 6 })
    kit.box('metal', 3.6, 1.7, 0.08, -2.6, 5.5, 0.12, { c: '#4f5f52', r: [0, 0, -0.07] })
  })

  // --- Trees
  for (const [x, z, k] of [[8.7, -19, 0.8], [-9.5, -100, 1.2], [13, -112, 1.4], [-15, -118, 1.5], [-28, 24, 1.2], [30, -14, 1.1], [-31, -60, 1.2], [16, -128, 1.3], [-11, -140, 1.4]]) { P.deadTree(kit, x, z, r, k); solids.push({ x, y: 2, z, hx: 0.2 * k, hy: 2, hz: 0.2 * k, ry: 0 }) }
  const palm = (x, z, h = r.range(6.5, 10.5)) => { palms.push([x, z, h, r() * 6.28, r.range(0.02, 0.11)]); solids.push({ x, y: 2, z, hx: 0.17, hy: 2, hz: 0.17, ry: 0 }) }
  for (const [x, z] of [[-8.6, 24], [8.6, 33], [-8.8, -2.6], [-8.5, -56], [8.6, -70], [-8.8, 41], [8.8, -24], [-8.8, -64]]) palm(x, z)
  for (let z = 54; z > -84; z -= 13) if (!inStreet(z, 7)) { palm(52.4, z); if (z % 2) palm(-52.4, z - 4) }
  for (let z = 66; z > -98; z -= 11) palm(69.2, z + r.range(-1, 1)) // Ocean side
  for (let i = 0; i < 12; i++) palm(r.range(72.5, 80), r.range(-130, 90), r.range(5, 9))
  await tick('Placing wrecks')

  // --- Yards behind the buildings: containers, dumpsters, parking bays
  for (const [x0, x1, z0, z1] of YARDS) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    kit.add('asphalt', new THREE.PlaneGeometry(x1 - x0, z1 - z0, 6, 12).rotateX(-Math.PI / 2), { p: [cx, -0.06, cz], uv: 0.22, vary: 0 })
    for (let z = z0 + 5; z < z1 - 3; z += 2.9) if (r() < 0.8) kit.box('concrete', 4.4, 0.02, 0.1, x0 + 2.6, -0.07, z, { c: '#cbbfa8', vary: 0.4 })
    for (let i = 0; i < 2; i++) {
      const x = cx + r.range(1.5, 5.5), z = z0 + (i + 0.5) * ((z1 - z0) / 2) + r.range(-3, 3), ry = r.range(-0.25, 0.25), stack = r() < 0.4
      P.container(kit, x, 0, z, ry, r.pick(['#d3707a', '#4f9a96', '#d59a4e', '#5a5c58'])); if (stack) P.container(kit, x + 0.2, 2.6, z + 0.3, ry + 0.12, r.pick(['#4f9a96', '#c9b48c']))
      solids.push({ x, y: stack ? 2.6 : 1.3, z, hx: 1.22, hy: stack ? 2.6 : 1.3, hz: 3.05, ry })
    }
    const dx = x1 - 1.4, dz = cz + r.range(-6, 6)
    P.dumpster(kit, dx, dz, r.pick(['#3f7f7a', '#94506a'])); solids.push({ x: dx, y: 0.65, z: dz, hx: 0.75, hy: 0.75, hz: 1.1, ry: 0 })
  }
  // --- Beach
  for (const z of [38, -22, -70]) { P.lifeguard(kit, 79, z, z === -22 ? '#8fd0c6' : z > 0 ? '#ef9d9a' : '#f0c37c'); solids.push({ x: 79, y: 1.2, z, hx: 1.3, hy: 1.6, hz: 1.4, ry: 0 }) }
  for (let i = 0; i < 16; i++) { const x = r.range(73, 84), z = r.range(-92, 64); if ([38, -22, -70].some((k) => Math.abs(k - z) < 5)) continue; P.parasol(kit, x, -0.034 * (x - 70), z, r.pick(['#ef7f8a', '#58b8ae', '#f2b65c', '#a68ad0']), r) }
  // Low sea wall with gaps to walk or drive through
  for (let z = 68; z > -96; z -= 4) if (Math.abs(((z + 400) % 28) - 14) > 5) { kit.box('concrete', 0.4, 0.62, 3.9, 70.3, 0, z, { c: '#efd9c4' }); solids.push({ x: 70.3, y: 0.3, z, hx: 0.2, hy: 0.32, hz: 1.95, ry: 0 }) }
  await tick('Opening the beach')

  // --- Tower compound
  P.tower(kit, 3.5, -134)
  kit.at(-6.5, 0, -124, 0.5, () => {
    kit.box('plaster', 5, 2.9, 4, 0, 0, 0, { c: '#a39a88' }); kit.box('metal', 5.6, 0.14, 4.6, 0, 2.95, 0, { c: '#6d675b', r: [0.05, 0, 0] })
    kit.box('dark', 1.1, 2.1, 0.05, 0.9, 0, 2.02, { c: '#0b0a09' }); kit.box('glass', 1.2, 0.9, 0.05, -1.2, 1.2, 2.02, { c: '#23272a' })
  })
  walls.push([-10.5, -2.6, -128, -120], [-0.6, 7.6, -138, -129.5], [-60, 60, -150, -143], [-37, -34, -143, -98], [34, 37, -143, -98])
  for (let x = -24; x <= 24; x += 3) if (Math.abs(x) > 4) kit.rod('metal', [x, 0, -109], [x + r.range(-0.15, 0.15), 2.7, -109 + r.range(-0.2, 0.2)], 0.045, { c: '#6a6358', sides: 6 })
  walls.push([-40, -4.6, -109.4, -108.6], [4.6, 40, -109.4, -108.6])
  pile(-6, -110, 2, 24); pile(9, -122, 3, 30, 0.4)

  stationDressing(kit, r)
  const solid = (id, x0, x1, z0, z1, h) => { const a = toWorld(id, [x0, 0, z0]), b = toWorld(id, [x1, 0, z1]); walls.push([Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z), h]) }
  solid('about', 1.7, 4.2, -7.3, -6.2, 1); solid('about', 4.7, 5.7, -7.3, -6.3, 1); solid('about', -6.2, -5.3, -5.8, -2.4, 1.5)
  for (const x of [-2.06, 2.06]) solid('projects', x - 0.1, x + 0.1, -0.76, -0.56, 3.6) // the shutter's rails
  solid('projects', -3.1, 3.1, -5.6, -4.2, 1.8); solid('projects', -6.4, -5.1, -5.8, -0.9, 1.1); solid('projects', 4.2, 6.3, -3.5, -2, 1); solid('projects', -6, 6, -7.4, -6.2, 2.3)
  solid('skills', -3.1, 3.1, -6.95, -5.85, 1); solid('skills', -3.2, 3.2, -7.3, -6, 2.7); solid('contact', -1.8, 1.8, -1.6, -0.4, 1); solid('contact', 2.6, 4.2, -2.2, -1.1, 1)

  // --- Scatter
  const clear = (x, z) => !walls.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)
  for (let i = 0; i < 9000; i++) {
    const z = r.range(-150, 50), k = r()
    let x
    if (k < 0.34) x = r.pick([-1, 1]) * (6.05 + r() ** 2 * 0.7)          // gutter
    else if (k < 0.6) x = r.pick([-1, 1]) * r.range(8.6, 9.9)            // against walls
    else if (k < 0.68) x = r.range(-5.5, 5.5)                            // cracks in the road
    else if (k < 0.8) x = r.pick([-1, 1]) * r.range(21, 39)
    else if (k < 0.92) x = r.pick([-60, 60]) + r.pick([-1, 1]) * (6.05 + r() ** 2 * 3.6)
    else x = 70.6 + r() ** 2 * 8
    if (z < -106) x = r.range(-34, 34)
    else if (Math.abs(x) > 10 && Math.abs(x) < 21 && !(x < 0 && z < -70 && z > -84)) continue
    if (inStreet(z, 7) && r() < 0.93) continue
    if (Math.abs(x) < 6 && z > -106 && r() < 0.6) continue
    if (!clear(x, z)) continue
    if (z < -103 && Math.abs(x) < 2.2) continue
    if (x < -5.5 && x > -15 && z < -72.5 && z > -81.5) continue // keep the skill crates in view
    const edge = Math.abs(x) > 50 && x < 70 ? 0.08 : x > 70 ? -0.034 * (x - 70) : z < -106 || Math.abs(x) > 10 ? -0.1 : Math.abs(x) > 6 ? 0.08 : 0
    grass.push([x, edge, z, r.range(0.5, 1.25) * (Math.abs(x) < 6 && z > -106 ? 0.55 : 1), r() * 6.28, r()])
  }
  return { walls, solids, piles, grass, ivy, neon, glows, palms, towers, vehicles }
}

// The bench the smaller builds stand on, along the lab's left wall. The machines are in stations/Bench.jsx.
export function bench(kit, clean) { // clean: the white one down in the real lab
  kit.box(clean ? 'glass' : 'wood', 0.9, 0.07, 5, -5.72, 0.86, -3.3, { c: clean ? '#b9c3c8' : '#8d7a60' })
  for (const z of [-5.6, -3.3, -1]) for (const x of [-6.05, -5.4]) kit.box(clean ? 'metal' : 'wood', 0.08, 0.86, 0.08, x, 0.05, z, { c: clean ? '#8b969c' : '#6b5a46' })
}

function stationDressing(kit, r) {
  const inside = (id, fn) => kit.at(...FRAMES[id].pos, FRAMES[id].ry, fn)
  inside('about', () => {
    // The hideout. What hangs and stands on it is in stations/Hideout.jsx.
    for (let i = 0; i < 9; i++) kit.box('wood', 0.515, 2.5, 0.07, -0.9 - 2.12 + i * 0.53, 0.68, -7.32, { c: '#8a7558', vary: 0.3 }) // the wall of proof
    for (const y of [0.62, 3.14]) kit.box('wood', 4.95, 0.1, 0.12, -0.9, y, -7.28, { c: '#4f3f2f' })
    kit.box('wood', 2.65, 0.2, 0.07, -4.35, 2.38, -7.31, { c: '#6b543c' }); kit.box('wood', 2.65, 0.05, 0.16, -4.35, 2.58, -7.28, { c: '#4f3f2f' }) // the rail
    kit.box('wood', 2.5, 0.05, 0.32, -4.35, 1.1, -7.2, { c: '#6b543c' }); for (const x of [-5.4, -3.3]) kit.box('metal', 0.04, 0.26, 0.26, x, 0.86, -7.22, { c: '#33302b' }) // a shelf below it
    for (let i = 0; i < 13; i++) { const h = r.range(0.2, 0.32); if (i !== 6 && i !== 7) kit.box('fabric', r.range(0.05, 0.1), h, 0.2, -5.4 + i * 0.13, 1.15, -7.2, { c: r.pick(['#7b3a2c', '#44503c', '#b59a68', '#39424a', '#8d7a60']), r: [0, 0, i === 12 ? -0.22 : 0] }) }
    kit.rod('metal', [-3.5, 1.15, -7.18], [-3.5, 1.27, -7.18], 0.055, { c: '#8f8b80', sides: 14 }); kit.rod('metal', [-3.25, 1.15, -7.2], [-3.25, 1.37, -7.2], 0.045, { c: '#7d2f26', sides: 12 })
    for (let i = 0; i < 3; i++) { // filing cabinets
      kit.at(-5.75, 0.08, -5.2 + i * 1.12, Math.PI / 2 + r.range(-0.05, 0.05), () => {
        kit.box('metal', 0.95, 1.45, 0.65, 0, 0, 0, { c: '#6f7466' })
        for (let k = 0; k < 4; k++) { const out = r() < 0.3 ? 0.28 : 0; kit.box('metal', 0.86, 0.31, 0.05 + out, 0, 0.06 + k * 0.345, 0.34 + out / 2, { c: '#7c8172' }); kit.box('dark', 0.2, 0.03, 0.03, 0, 0.22 + k * 0.345, 0.38 + out, { c: '#1a1815' }) }
      })
    }
    kit.box('wood', 2.4, 0.07, 0.95, 3, 0.85, -6.75, { c: '#8d7a60' }); for (const x of [1.9, 4.1]) for (const z of [-7.12, -6.38]) kit.box('wood', 0.08, 0.85, 0.08, x, 0, z, { c: '#6b5a46' }) // the radio desk
    kit.box('wood', 0.6, 0.5, 0.75, 2.25, 0.3, -6.75, { c: '#7b6850' }); for (const y of [0.36, 0.58]) kit.box('wood', 0.5, 0.19, 0.03, 2.25, y, -6.36, { c: '#8d7a60' })
    for (let i = 0; i < 7; i++) kit.box('fabric', 0.21, 0.008 + r() * 0.02, 0.3, r.pick([2.02, 4.05]) + r.range(-0.08, 0.08), 0.92, -6.6 + r.range(-0.2, 0.2), { c: '#c9bfa6', r: [0, r() * 3, 0] })
    kit.rod('metal', [3.36, 0.92, -6.42], [3.36, 1.02, -6.42], 0.04, { c: '#a08a4c', sides: 14 })
    for (const [x, z, c] of [[5.95, -6.75, '#5b6158'], [5.95, -6.3, '#7d2f26'], [4.52, -6.9, '#5b6158']]) { kit.box('metal', 0.18, 0.44, 0.34, x, 0.16, z, { c }); kit.box('metal', 0.05, 0.05, 0.18, x, 0.6, z, { c }) } // fuel cans
    kit.box('fabric', 3.6, 0.012, 2.3, -0.9, 0.16, -5.1, { c: '#5d2f28', r: [0, 0.04, 0] }); kit.box('fabric', 3.2, 0.014, 1.9, -0.9, 0.161, -5.1, { c: '#8a6a4c', r: [0, 0.04, 0] }) // rug
    for (let i = 0; i < 22; i++) kit.box('fabric', 0.21, 0.005, 0.3, r.range(-5, 5), 0.175, r.range(-4.5, 0), { c: '#b7ad95', r: [0, r() * 3, 0] })
    kit.box('fabric', 0.95, 0.24, 2, 5.4, 0.16, -2.6, { c: '#6d6a55' }); kit.box('fabric', 0.7, 0.14, 0.4, 5.4, 0.38, -3.3, { c: '#a39a84' })
  })
  inside('projects', () => {
    for (const { x } of TERMINALS) {
      kit.box('metal', 1.75, 0.06, 0.95, x, 0.86, -4.7, { c: '#7f7d73' })
      for (const [a, b] of [[-0.8, -4.3], [0.8, -4.3], [-0.8, -5.1], [0.8, -5.1]]) kit.box('metal', 0.05, 0.86, 0.05, x + a, 0, b, { c: '#55524a' })
      kit.box('metal', 0.98, 0.8, 0.62, x, 0.98, -4.9, { c: '#a59d8a' }); kit.box('metal', 0.66, 0.55, 0.4, x, 1.08, -5.35, { c: '#8f8876' })
      kit.box('metal', 0.55, 0.06, 0.4, x, 0.92, -4.85, { c: '#6f6a5e' }); kit.box('rubber', 0.72, 0.035, 0.24, x, 0.92, -4.4, { c: '#3a3732', r: [0.06, 0, 0] })
      P.wire(kit, [x + 0.3, 1.2, -5.5], [x + r.range(-1, 1), 3.9, -7], 0.5)
    }
    for (const x of [-5.2, -4.3, 4.4, 5.3]) { // server racks
      kit.box('metal', 0.8, 2.2, 0.9, x, 0.1, -6.8, { c: '#3a3934' })
      for (let k = 0; k < 9; k++) kit.box('metal', 0.7, 0.17, 0.05, x, 0.25 + k * 0.225, -6.33, { c: r.pick(['#24231f', '#4a4840', '#33322d']) })
    }
    // One object per project: patient files, a camera on a tripod.
    for (let i = 0; i < 9; i++) kit.box('fabric', 0.24, 0.035, 0.32, -2.82, 0.92 + i * 0.036, -4.5, { c: i % 3 ? '#c4b99e' : '#8d5a4a', r: [0, r.range(-0.2, 0.2), 0] })
    kit.at(1.08, 0, -4.15, 0.4, () => { for (const a of [0, 2.1, 4.2]) kit.rod('metal', [Math.sin(a) * 0.36, 0.08, Math.cos(a) * 0.36], [0, 1.2, 0], 0.016, { c: '#35322d', sides: 5 }); kit.box('metal', 0.18, 0.14, 0.28, 0, 1.2, 0, { c: '#2b2925' }); kit.rod('dark', [0, 1.27, 0.12], [0, 1.27, 0.26], 0.05, { c: '#121110', sides: 10 }) })
    kit.box('metal', 3, 0.08, 0.3, 0, 3.55, -4.4, { c: '#5d594f' })
    bench(kit)
    for (let i = 0; i < 5; i++) P.barrel(kit, 4.6 + (i % 3) * 0.65, -2.4 - Math.floor(i / 3) * 0.7, '#6f7059')
  })
  inside('skills', () => {
    const c = '#7c5343', L = 6.2, D = 2.5, H = 2.6 // open-sided container
    kit.box('metal', L, 0.16, D, 0, 0, -6, { c: '#4a443b' }); kit.box('metal', L, 0.1, D, 0, H, -6, { c })
    for (let i = 0; i < 31; i++) kit.box('metal', 0.22, H, 0.06, -L / 2 + 0.1 + i * 0.2, 0, -7.2 + (i % 2) * 0.06, { c, vary: 0.03 })
    for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) kit.box('metal', 0.06, H, 0.22, s * (L / 2 - (i % 2) * 0.06), 0, -7.1 + i * 0.2, { c, vary: 0.03 }); kit.box('metal', 0.18, H + 0.1, 0.18, s * (L / 2), 0, -4.8, { c: '#694638' }) }
    for (const s of [-1, 1]) kit.at(s * 3.1, 0, -4.75, s * -0.35, () => { kit.box('metal', 1.5, H, 0.07, s * 0.75, 0.05, 0, { c }); for (const k of [0.4, 1.1]) kit.rod('metal', [s * k, 0.2, 0.09], [s * k, H - 0.1, 0.09], 0.025, { c: '#8d877a' }) })
    kit.box('wood', 6, 0.07, 1.02, 0, 0.86, -6.42, { c: '#8d7a60' }); for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) for (const z of [-6.86, -5.98]) kit.box('wood', 0.09, 0.8, 0.09, x, 0.08, z, { c: '#6b5a46' }) // the counter. What stands on it is in stations/Store.jsx.
    kit.box('wood', 5.8, 0.04, 0.8, 0, 0.3, -6.42, { c: '#6b5a46' }); for (let i = 0; i < 20; i++) kit.box(r.pick(['wood', 'metal', 'fabric']), r.range(0.2, 0.42), r.range(0.16, 0.4), 0.5, -2.7 + i * 0.285, 0.34, -6.4, { c: r.pick(['#7d6d55', '#5d5f4b', '#8a8068', '#6b3a30']), r: [0, r.range(-0.15, 0.15), 0] })
    for (const x of [-2.1, 2.1]) kit.box('metal', 0.05, 0.34, 0.05, x, H + 0.06, -4.74, { c: '#4a443b' })
    P.sandbags(kit, -5, -2.4, 0.2, 5, 3, r)
    P.barrel(kit, 3.2, -1.8, '#6d4a38'); P.barrel(kit, 3.9, -2.2, '#5d5f4b')
  })
  inside('contact', () => {
    kit.box('wood', 3.4, 0.08, 1, 0, 0.86, -1, { c: '#85725a' })
    for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, -1.4], [1.6, -1.4]]) kit.box('wood', 0.09, 0.86, 0.09, x, -0.1, z, { c: '#6b5a46' })
    kit.box('metal', 1.5, 0.95, 0.9, 3.4, -0.1, -1.6, { c: '#7a6a45' }); kit.rod('metal', [3.9, 0.8, -1.8], [3.9, 1.5, -1.8], 0.05, { c: '#3b3832', sides: 8 })
    P.wire(kit, [2.7, 0.3, -1.6], [-0.2, 1, -1.3], 0.3)
    for (let i = 0; i < 4; i++) P.barrel(kit, -3 - (i % 2) * 0.66, -2.2 - Math.floor(i / 2) * 0.7, '#6d4a38')
  })
}
