// Turns downloaded vehicles into the ones on the street: same direction (front +z), real size, one picture sheet each, wheels cut loose where they turn.
// node scripts/bake-cars.mjs <folder with the .glb files named as in FILES> ; needs @gltf-transform/*, meshoptimizer and sharp (npm i --no-save)
// Writes public/kit/cars.glb and cars-lite.glb. Who made them: public/credits.html
import fs from 'fs'
import path from 'path'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { avif, gz } from './squeeze.mjs'

// len: metres. only: material names to keep. big: this material gets the large square of the sheet. turn: front was at the back. cut: free the wheels.
const FILES = {
  bus: { file: '0', len: 11.4, tris: 16000, big: 'vehbus_05' },
  police: { file: '1', only: 'Material_98', len: 5.3, tris: 9000 },
  rolled: { file: '1', only: 'Material_99', len: 5.6, tris: 8000, rest: true },
  burntwagon: { file: '3', only: 'Material_25', len: 4.7, tris: 9999, turn: 1 },
  burntsedan: { file: '3', only: 'Material_26', len: 4.6, tris: 9999, turn: 1 },
  rusty: { file: '20', len: 4.4, tris: 13000, big: 'alfa2', glass: ['windows'] },
  stripped: { file: '42', len: 4.6, tris: 8656 },
  van: { file: '66', len: 4.5, tris: 9999, turn: 1 },
  truck: { file: 'm2', len: 7.4, tris: 8492 },
  sedan: { file: '17', len: 4.2, tris: 14000, turn: 1, big: 'CarBody', glass: ['Windows', 'Details_Transparent'], cut: true },
  saloon: { file: '91', len: 4.7, tris: 16000, turn: 1, glass: ['lambert9SG'], cut: true },
  raider: { file: '12', len: 4.9, tris: 18000, big: 'BODY', glass: ['gLASS'], cut: true },
}
const [dir, pick] = process.argv.slice(2); await MeshoptEncoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const out = { full: new Document(), lite: new Document() }, info = {}
for (const d of Object.values(out)) { d.createBuffer(); d.createScene('cars') }

// Every triangle as nine positions, nine normals, six picture coordinates, sorted by material.
function read(doc, only) {
  const T = []
  for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() || []) {
    const mat = p.getMaterial(); if (only && mat.getName() !== only) continue
    const M = n.getWorldMatrix(), P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), ix = p.getIndices(), c = ix ? ix.getCount() : P.getCount()
    for (let i = 0; i < c; i += 3) { const t = { mat, p: [], n: [], u: [] }; for (let k = 0; k < 3; k++) { const j = ix ? ix.getScalar(i + k) : i + k, a = P.getElement(j, []), b = N.getElement(j, []); for (let r = 0; r < 3; r++) { t.p.push(M[r] * a[0] + M[4 + r] * a[1] + M[8 + r] * a[2] + M[12 + r]); t.n.push(M[r] * b[0] + M[4 + r] * b[1] + M[8 + r] * b[2]) } t.u.push(...(U ? U.getElement(j, []) : [0, 0])) } T.push(t) }
  }
  return T
}
const each = (T, f) => { for (const t of T) for (let k = 0; k < 9; k += 3) f(t.p, k, t.n) }
const bounds = (T) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; each(T, (p, k) => { for (let r = 0; r < 3; r++) { b[r] = Math.min(b[r], p[k + r]); b[r + 3] = Math.max(b[r + 3], p[k + r]) } }); return b }
const spin = (T, a) => { const c = Math.cos(a), s = Math.sin(a), f = (v, k) => { const x = v[k], z = v[k + 2]; v[k] = c * x + s * z; v[k + 2] = -s * x + c * z }; each(T, (p, k, n) => { f(p, k); f(n, k) }) }

// The rectangle that fits closest round the car, seen from above, gives its direction.
function square(T, turn) {
  let best = [1e18, 0]; for (let a = 0; a < 90; a += 0.25) { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; each(T, (p, k) => { const x = c * p[k] + s * p[k + 2], z = -s * p[k] + c * p[k + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }); const A = (x1 - x0) * (z1 - z0); if (A < best[0]) best = [A, a, x1 - x0 > z1 - z0] }
  spin(T, (best[1] * Math.PI) / 180 + (best[2] ? Math.PI / 2 : 0) + (turn ? Math.PI : 0))
}

const islands = (T) => {
  const up = [], id = new Map(), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a }, key = (p, k) => `${Math.round(p[k] * 2e3)},${Math.round(p[k + 1] * 2e3)},${Math.round(p[k + 2] * 2e3)}`
  for (const t of T) { t.v = [0, 3, 6].map((k) => { const q = key(t.p, k); if (!id.has(q)) { id.set(q, up.length); up.push(up.length) } return id.get(q) }); up[find(t.v[1])] = find(t.v[0]); up[find(t.v[2])] = find(t.v[0]) }
  const bag = new Map(); for (const t of T) { const r = find(t.v[0]); if (!bag.has(r)) bag.set(r, []); bag.get(r).push(t) }
  return [...bag.values()].map((L) => ({ L, b: bounds(L) }))
}
// Lets it fall over until it lies still: the lean at which its middle is lowest.
function settle(T) {
  const P = []; let i = 0, m = [0, 0, 0]; each(T, (p, k) => { if (i++ % 7 === 0) P.push([p[k], p[k + 1], p[k + 2]]) }); for (const p of P) for (let r = 0; r < 3; r++) m[r] += p[r] / P.length
  const lean = (p, a, b) => { const y = p[1] * Math.cos(a) - p[2] * Math.sin(a), z = p[1] * Math.sin(a) + p[2] * Math.cos(a); return [p[0] * Math.cos(b) - y * Math.sin(b), p[0] * Math.sin(b) + y * Math.cos(b), z] }
  let best = [1e9, 0, 0]; for (const step of [0.04, 0.008]) { const [, a0, b0] = best; for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const A = a0 + a * step, B = b0 + b * step; let lo = 1e9; for (const p of P) lo = Math.min(lo, lean(p, A, B)[1]); const h = lean(m, A, B)[1] - lo; if (h < best[0]) best = [h, A, B] } }
  each(T, (p, k, n) => { for (const v of [p, n]) { const q = lean([v[k], v[k + 1], v[k + 2]], best[1], best[2]); v[k] = q[0]; v[k + 1] = q[1]; v[k + 2] = q[2] } })
}
// Pieces that hang together, then those lying inside one of the four wheel wells.
function loosen(T, name) {
  const parts = islands(T)
  // tyres: the largest round thing in each corner
  const wells = []; for (const sx of [1, -1]) for (const sz of [1, -1]) { const c = parts.filter(({ b }) => { const h = b[4] - b[1], d = b[5] - b[2], x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; return h > 0.45 && h < 0.85 && Math.abs(h - d) < 0.09 && b[3] - b[0] < 0.4 && b[1] < 0.12 && x * sx > 0.4 && z * sz > 0.6 }).sort((a, b) => b.L.length - a.L.length)[0]; if (!c) throw new Error(`${name}: no tyre at ${sx} ${sz}`); wells.push({ x: (c.b[0] + c.b[3]) / 2, y: (c.b[1] + c.b[4]) / 2, z: (c.b[2] + c.b[5]) / 2, r: (c.b[4] - c.b[1]) / 2, half: (c.b[3] - c.b[0]) / 2 }) }
  const inWell = (b) => wells.findIndex((w) => b[1] > w.y - w.r - 0.02 && b[4] < w.y + w.r + 0.02 && b[2] > w.z - w.r - 0.02 && b[5] < w.z + w.r + 0.02 && b[0] > w.x - w.half - 0.05 && b[3] < w.x + w.half + 0.05)
  const wheel = [], rest = []; for (const { L, b } of parts) { const w = inWell(b); if (w < 0) rest.push(...L); else if (w === 0) wheel.push(...L) } // one wheel is enough: the game draws it four times
  each(wheel, (p, k) => { p[k] -= wells[0].x; p[k + 1] -= wells[0].y; p[k + 2] -= wells[0].z })
  const r3 = (v) => +v.toFixed(3); return { rest, wheel, wheels: { r: r3(wells[0].r), y: r3(wells[0].y), front: [r3((wells[0].x - wells[2].x) / 2), r3((wells[0].z + wells[2].z) / 2)], back: [r3((wells[1].x - wells[3].x) / 2), r3((wells[1].z + wells[3].z) / 2)] } }
}

// One sheet per car. With a big picture the sheet is twice as wide as tall: the big one on the left, up to four small ones on the right.
async function sheet(mats, big) {
  const n = mats.length, wide = n > 1, W = wide ? 2048 : 1024, H = 1024, cell = new Map(), order = [...mats].sort((a, b) => (b.getName() === big) - (a.getName() === big))
  if (n > 5) { order.forEach((m, i) => cell.set(m, i === 0 ? [0, 0, 1024] : i < 4 ? [1024 + (i % 2) * 512, (i >> 1) * 512, 512] : [1024 + ((i - 4) % 2) * 256, 0 + ((i - 4) >> 1) * 256, 256])) } else order.forEach((m, i) => cell.set(m, i === 0 ? [0, 0, 1024] : [1024 + ((i - 1) % 2) * 512, ((i - 1) >> 1) * 512, 512]))
  const draw = async (get, blank) => { const L = []; for (const [m, [x, y, s]] of cell) { const t = get(m); L.push({ input: t ? await sharp(Buffer.from(t.getImage())).removeAlpha().resize(s, s, { fit: 'fill' }).png().toBuffer() : await sharp({ create: { width: s, height: s, channels: 3, background: blank(m) } }).png().toBuffer(), left: x, top: y }) } return sharp({ create: { width: W, height: H, channels: 3, background: '#444' } }).composite(L).png().toBuffer() }
  const c255 = (f) => ({ r: Math.round(255 * f[0] ** (1 / 2.2)), g: Math.round(255 * f[1] ** (1 / 2.2)), b: Math.round(255 * f[2] ** (1 / 2.2)) })
  return { W, H, cell, color: await draw((m) => m.getBaseColorTexture(), (m) => c255(m.getBaseColorFactor())), normal: mats.some((m) => m.getNormalTexture()) && (await draw((m) => m.getNormalTexture(), () => ({ r: 128, g: 128, b: 255 }))), rough: mats.some((m) => m.getMetallicRoughnessTexture()) && (await draw((m) => m.getMetallicRoughnessTexture(), () => ({ r: 255, g: 215, b: 0 }))) }
}
function place(T, { W, H, cell }) {
  for (const t of T) { const [x, y, s] = cell.get(t.mat), pad = 2 / s; for (const r of [0, 1]) { const v = [t.u[r], t.u[2 + r], t.u[4 + r]], lo = Math.min(...v), f = Math.floor(lo + 1e-4), over = Math.max(1, Math.max(...v) - f); v.forEach((q, k) => { const w = Math.min(1 - pad, Math.max(pad, (q - f) / over)); t.u[k * 2 + r] = r ? (y + w * s) / H : (x + w * s) / W }) } }
}

function indexed(T) {
  const id = new Map(), p = [], n = [], u = [], ix = []
  for (const t of T) for (let k = 0; k < 3; k++) { const N = t.n.slice(k * 3, k * 3 + 3), l = Math.hypot(...N) || 1, a = t.p.slice(k * 3, k * 3 + 3), b = t.u.slice(k * 2, k * 2 + 2), q = [...a.map((v) => Math.round(v * 5e3)), ...N.map((v) => Math.round((v / l) * 20)), ...b.map((v) => Math.round(v * 4096))].join(); let i = id.get(q); if (i === undefined) { i = id.size; id.set(q, i); p.push(...a); n.push(...N.map((v) => v / l)); u.push(...b) } ix.push(i) }
  return { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), ix: new Uint32Array(ix) }
}
function thin(g, tris, err, sloppy) {
  if (g.ix.length / 3 <= tris) return g
  let [ix] = MeshoptSimplifier.simplifyWithAttributes(g.ix, g.p, 3, (() => { const a = new Float32Array((g.p.length / 3) * 5); for (let i = 0; i < g.p.length / 3; i++) { a.set(g.n.subarray(i * 3, i * 3 + 3), i * 5); a.set(g.u.subarray(i * 2, i * 2 + 2), i * 5 + 3) } return a })(), 5, [0.4, 0.4, 0.4, 0.6, 0.6], null, tris * 3, err, [])
  if (sloppy && ix.length / 3 > tris * 1.5) ix = MeshoptSimplifier.simplifySloppy(g.ix, g.p, 3, null, tris * 3, 0.06)[0]
  const map = new Map(), p = [], n = [], u = [], o = new Uint32Array(ix.length); ix.forEach((v, i) => { let k = map.get(v); if (k === undefined) { k = map.size; map.set(v, k); p.push(...g.p.subarray(v * 3, v * 3 + 3)); n.push(...g.n.subarray(v * 3, v * 3 + 3)); u.push(...g.u.subarray(v * 2, v * 2 + 2)) } o[i] = k }); return { p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), ix: o }
}
function put(doc, name, g, mat, extras = {}) { const B = doc.getRoot().listBuffers()[0], acc = (a, t) => doc.createAccessor().setArray(a).setType(t).setBuffer(B), prim = doc.createPrimitive().setAttribute('POSITION', acc(g.p, 'VEC3')).setAttribute('NORMAL', acc(g.n, 'VEC3')).setAttribute('TEXCOORD_0', acc(g.u, 'VEC2')).setIndices(acc(g.ix, 'SCALAR')).setMaterial(mat); doc.getRoot().listScenes()[0].addChild(doc.createNode(name).setExtras(extras).setMesh(doc.createMesh(name).addPrimitive(prim))) }

for (const [name, o] of Object.entries(FILES)) {
  if (pick && !pick.split(',').includes(name)) continue
  const src = await io.read(path.join(dir, `${o.file}.glb`)); let T = read(src, o.only); const solid = T.filter((t) => !o.glass?.includes(t.mat.getName()))
  if (o.rest) settle(T)
  square(T, o.turn); let b = bounds(solid); const k = o.len / (b[5] - b[2]); each(T, (p, i) => { p[i] = (p[i] - (b[0] + b[3]) / 2) * k; p[i + 1] = (p[i + 1] - b[1]) * k; p[i + 2] = (p[i + 2] - (b[2] + b[5]) / 2) * k })
  let body = solid, wheel, wheels; if (o.cut) { const c = loosen(solid, name); body = c.rest; wheel = c.wheel; wheels = c.wheels }
  const glass = T.filter((t) => o.glass?.includes(t.mat.getName())), mats = [...new Set(solid.map((t) => t.mat))], sh = await sheet(mats, o.big); place(solid, sh); b = bounds(solid)
  const pic = async (doc, label, png, w, q) => doc.createTexture(label).setMimeType('image/avif').setImage(new Uint8Array(await avif(png, w, q)))
  for (const [kind, doc] of Object.entries(out)) {
    const lite = kind === 'lite', m = doc.createMaterial(name).setBaseColorTexture(await pic(doc, `${name}-color`, sh.color, lite ? sh.W / 2 : sh.W, 58)).setRoughnessFactor(sh.rough ? 1 : 0.85).setMetallicFactor(sh.rough ? 1 : 0).setDoubleSided(true)
    if (!lite) { if (sh.normal) m.setNormalTexture(await pic(doc, `${name}-normal`, sh.normal, sh.W / (sh.W > 1024 ? 2 : 1), 46)); if (sh.rough) m.setMetallicRoughnessTexture(await pic(doc, `${name}-rough`, sh.rough, sh.W / 2, 45)) }
    const G = indexed(body), plainer = indexed(islands(body).filter(({ b }) => Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > 0.55).flatMap((i) => i.L)); // from afar: no bolts, chains or handles
    if (!lite) put(doc, `${name}-body`, thin(G, o.tris, 0.01), m); put(doc, `${name}-far`, thin(plainer, 3200, 0.12), m)
    if (wheel) put(doc, `${name}-wheel`, thin(indexed(wheel), lite ? 260 : 1100, 0.05, lite), m, wheels)
    if (glass.length) put(doc, `${name}-glass`, thin(indexed(glass), 400, 0.05), doc.createMaterial(`${name}-glass`).setAlphaMode('BLEND'))
  }
  info[name] = { size: [b[3] - b[0], b[4], b[5] - b[2]].map((v) => +v.toFixed(2)), ...(wheels && { wheels }) }; console.log(name, JSON.stringify(info[name]), 'triangles', body.length, wheel?.length || '', 'glass', glass.length, 'pictures', mats.length)
}
for (const [kind, doc] of Object.entries(out)) { await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 13 })); const f = new URL(`../public/kit/cars${kind === 'lite' ? '-lite' : ''}.glb`, import.meta.url); doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_texture_avif')).setRequired(true); const bin = gz(await io.writeBinary(doc)); fs.writeFileSync(f, bin); console.log(kind, Math.round(bin.length / 1024), 'KB') }
