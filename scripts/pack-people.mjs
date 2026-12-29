// Turns the raw people from bake-people.py into the compact files the site loads.
// node scripts/pack-people.mjs <raw folder> [out folder] [name,name]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer'
import { avif, gz } from './squeeze.mjs'
const dir = process.argv[2], out = process.argv[3] || 'public/people'
mkdirSync(out, { recursive: true }); await S.ready; await E.ready
const only = process.argv[4]?.split(',')
await Promise.all(readdirSync(dir).filter((f) => f.endsWith('.raw') && (!only || only.includes(f.slice(0, -4)))).map(async (f) => {
  const name = f.slice(0, -4), h = JSON.parse(readFileSync(`${dir}/${name}.json`)), b = readFileSync(`${dir}/${f}`), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
  let o = 0; const n = h.points, take = (T, k) => { const a = new T(ab, o, k); o += k * 4; return a }
  const P = take(Float32Array, n * 3), N = take(Float32Array, n * 4), U = take(Float32Array, n * 2), C = take(Float32Array, n * 4), J = take(Uint32Array, n * 4), W = take(Float32Array, n * 4), I = take(Uint32Array, h.index)
  const at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set([N[i * 4], N[i * 4 + 1], N[i * 4 + 2], U[i * 2], U[i * 2 + 1]], i * 5) }
  // Hair is loose strips: thinning them by simplifying would tear them, so the small model simply has fewer, and wider.
  const [ls, ln] = h.locks || [I.length, 0], hair = I.subarray(ls, ls + ln), solid = new Uint32Array(I.length - ln); solid.set(I.subarray(0, ls)); solid.set(I.subarray(ls + ln), ls)
  const thin = () => { const out = []; let card = [], from = -1, c = 0; const end = () => { if (c++ % 2 === 0) out.push(...card); card = [] }; for (let i = 0; i < hair.length; i += 6) { if (hair[i] !== from && card.length) end(); card.push(...hair.subarray(i, i + 6)); from = Math.max(...hair.subarray(i, i + 6)) - 1 } end(); return out }
  const cut = (k) => S.simplifyWithAttributes(solid, P, 3, at, 5, [0.3, 0.3, 0.3, 1.5, 1.5], null, Math.floor((solid.length * k) / 3) * 3, 0.03, [])[0]
  for (const [suffix, idx] of [['', name === 'hemanth' ? I : cut(0.62)], ['-lite', ln ? Uint32Array.from([...cut(0.3), ...thin()]) : cut(0.2)]]) {
    // Triangles and points in the order that packs, and draws, best.
    const used = new Int32Array(n).fill(-1), some = []; const ix = Uint32Array.from(idx, (v) => { if (used[v] < 0) { used[v] = some.length; some.push(v) } return used[v] })
    const [to, m] = E.reorderMesh(ix, true, false), order = new Array(m); some.forEach((v, i) => { if (to[i] !== 0xffffffff) order[to[i]] = v })
     if (m > 65535) throw new Error(`${name} has too many points`)
    const pos = new Int16Array(m * 4), nor = new Int8Array(m * 4), uv = new Uint16Array(m * 2), col = new Uint8Array(m * 4), ji = new Uint8Array(m * 4), jw = new Uint8Array(m * 4)
    order.forEach((v, i) => {
      for (let k = 0; k < 3; k++) { pos[i * 4 + k] = Math.round(P[v * 3 + k] * 16000); nor[i * 4 + k] = Math.round(N[v * 4 + k] * 127) }
      nor[i * 4 + 3] = Math.round(N[v * 4 + 3] * 127); uv[i * 2] = Math.round(U[v * 2] * 65535); uv[i * 2 + 1] = Math.round(U[v * 2 + 1] * 65535)
      let left = 255; for (let k = 0; k < 4; k++) { col[i * 4 + k] = Math.round(C[v * 4 + k] * 255); ji[i * 4 + k] = J[v * 4 + k]; const w = Math.round(W[v * 4 + k] * 255); jw[i * 4 + k] = w; left -= w } jw[i * 4] += left
    })
    const parts = [[pos, 8], [nor, 4], [uv, 4], [col, 4], [ji, 4], [jw, 4]].map(([a, b]) => Buffer.from(E.encodeVertexBuffer(new Uint8Array(a.buffer), m, b))); parts.push(Buffer.from(E.encodeIndexBuffer(new Uint8Array(Uint16Array.from(ix).buffer), ix.length, 2)))
    const head = JSON.stringify({ s: parts.map((p) => p.length), n: m, i: ix.length, joints: h.joints, eyes: h.eyes, mouth: h.mouth }), pad = Buffer.from(head.padEnd(Math.ceil(head.length / 4) * 4)), len = Buffer.alloc(4); len.writeUInt32LE(pad.length)
    writeFileSync(`${out}/${name}${suffix}.bin`, gz(Buffer.concat([len, pad, ...parts]))); console.log(name + suffix, m, 'points', ix.length / 3, 'faces')
  }
  const hero = name === 'hemanth', save = async (from, to, w, q) => writeFileSync(`${out}/${to}.avif`, await avif(`${dir}/${from}.png`, w, q))
  await Promise.all([save(name, name, 2048, hero ? 80 : 58), save(name, `${name}-lite`, hero ? 1280 : 768, hero ? 70 : 60), save(`${name}-n`, `${name}-n`, 1024, 66)])
}))
