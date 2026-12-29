// Packs chosen pieces of a Quaternius kit (CC0) into one small file: every piece a named mesh, materials and pictures shared.
// node scripts/pack-kit.mjs <folder with .gltf files> <out.glb> <picture size> <piece,piece,...|all> [share of points to keep]
import fs from 'fs'
import path from 'path'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, flatten, join, mergeDocuments, meshopt, prune, simplify, textureCompress, unpartition, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { gz } from './squeeze.mjs'

const [dir, out, size, pick, keep = 1] = process.argv.slice(2)
await MeshoptEncoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureAVIF, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.gltf')).map((f) => [path.basename(f, '.gltf'), path.join(dir, f)])
const want = pick === 'all' ? files.map((f) => f[0]).filter((n) => !n.startsWith('Alien')) : pick.split(',')
const doc = new Document(); const scene = doc.createScene('kit')
for (const name of want) {
  const f = files.find((x) => x[0] === name); if (!f) throw new Error(`no piece called ${name}`)
  let d; try { d = await io.read(f[1]) } catch (e) { if (pick !== 'all') throw e; console.log('skipped', name, e.path && path.basename(e.path)); continue }
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null)
  for (const s of d.getRoot().listSkins()) s.dispose()
  await d.transform(flatten(), join({ keepNamed: false }))
  mergeDocuments(doc, d)
  const s = doc.getRoot().listScenes().at(-1), group = doc.createNode(name); for (const n of s.listChildren()) group.addChild(n); scene.addChild(group); s.dispose()
}
doc.getRoot().setDefaultScene(scene)
await doc.transform(unpartition(), dedup(), prune({ keepLeaves: false }), weld(), ...(+keep < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio: +keep, error: 0.002 })] : []), textureCompress({ encoder: sharp, targetFormat: 'avif', resize: [+size, +size], quality: 60 }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeTexcoord: 14 }))
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, gz(await io.writeBinary(doc)))
console.log(want.length, 'pieces', Math.round(fs.statSync(out).size / 1024), 'KB', doc.getRoot().listTextures().map((t) => `${t.getName() || t.getURI()} ${Math.round(t.getImage().length / 1024)}K`).join(', '))
