import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { take } from '../files.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Pieces of the Modular SciFi and Downtown City MegaKits by Quaternius (CC0), packed by scripts/pack-kit.mjs.
// Each piece becomes plain numbers, so a whole room can be merged into one mesh per material.
export async function loadParts(url) {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await take(url), ''), parts = {}, mats = {}, v = new THREE.Vector3(), n = new THREE.Matrix3()
  scene.updateMatrixWorld(true)
  for (const piece of scene.children) {
    const list = (parts[piece.name] = [])
    piece.traverse((m) => {
      if (!m.isMesh) return
      const { position: P, normal: N, uv: U } = m.geometry.attributes, c = P.count, p = new Float32Array(c * 3), q = new Float32Array(c * 3), u = new Float32Array(c * 2); n.getNormalMatrix(m.matrixWorld)
      for (let i = 0; i < c; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(n).normalize().toArray(q, i * 3); if (U) { u[i * 2] = U.getX(i); u[i * 2 + 1] = U.getY(i) } }
      const t = m.material.map; if (t && U) { t.updateMatrix(); const w = new THREE.Vector2(); for (let i = 0; i < c; i++) { w.set(u[i * 2], u[i * 2 + 1]).applyMatrix3(t.matrix); u[i * 2] = w.x; u[i * 2 + 1] = w.y } }
      mats[m.material.name] = m.material; list.push({ mat: m.material.name, p, q, u, ix: m.geometry.index.array })
    })
  }
  for (const m of Object.values(mats)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) { m[k].offset.set(0, 0); m[k].repeat.set(1, 1); m[k].rotation = 0; m[k].updateMatrix(); m[k].wrapS = m[k].wrapT = THREE.RepeatWrapping; m[k].anisotropy = 8 }
  return { parts, mats }
}

// place(name, x, y, z, { ry, rx, rz, s }) as often as needed, then build(materials, skip).
export class Assembly {
  constructor(parts) { this.parts = parts; this.bins = {} }
  place(name, x, y, z, { ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
    const k = Array.isArray(s) ? s : [s, s, s], M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...k)), flip = M.determinant() < 0
    for (const part of this.parts[name]) (this.bins[part.mat] ||= []).push([part, M, flip])
    return this
  }
  build(materials, skip = []) {
    const group = new THREE.Group(), v = new THREE.Vector3(), n = new THREE.Matrix3()
    for (const [name, list] of Object.entries(this.bins)) {
      if (skip.includes(name) || !materials[name]) continue
      let c = 0, f = 0; for (const [a] of list) { c += a.p.length / 3; f += a.ix.length }
      const p = new Float32Array(c * 3), q = new Float32Array(c * 3), u = new Float32Array(c * 2), ix = new Uint32Array(f); let o = 0, e = 0
      for (const [a, M, flip] of list) {
        n.getNormalMatrix(M); const m = a.p.length / 3
        for (let i = 0; i < m; i++) { v.fromArray(a.p, i * 3).applyMatrix4(M).toArray(p, (o + i) * 3); v.fromArray(a.q, i * 3).applyMatrix3(n).normalize().toArray(q, (o + i) * 3) }
        u.set(a.u, o * 2); for (let i = 0; i < a.ix.length; i += 3) { ix[e + i] = a.ix[i] + o; ix[e + i + 1] = a.ix[i + (flip ? 2 : 1)] + o; ix[e + i + 2] = a.ix[i + (flip ? 1 : 2)] + o } o += m; e += a.ix.length
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1))
      const mesh = new THREE.Mesh(g, materials[name]); mesh.name = name; mesh.receiveShadow = false; group.add(mesh)
    }
    return group
  }
}

// Lamps of the hall. They live only in the kit's own shader, so the rest of the city pays nothing for them. Each: place, reach, colour, power.
export const LIGHTS = 10
export const lamps = { at: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -99, 0, 1)) }, color: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3()) } }
function lit(m, key) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uLa = lamps.at; s.uniforms.uLc = lamps.color
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHw;').replace('#include <project_vertex>', '#include <project_vertex>\nvHw = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHw; uniform vec4 uLa[${LIGHTS}]; uniform vec3 uLc[${LIGHTS}];`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 hN = inverseTransformDirection(normal, viewMatrix), hV = normalize(cameraPosition - vHw); float hP = mix(90.0, 6.0, material.roughness);
        for (int i = 0; i < ${LIGHTS}; i++) {
          vec3 l = uLa[i].xyz - vHw; float d = length(l), k = d / uLa[i].w; if (k > 1.0) continue;
          l /= d; float a = (1.0 - k * k); a = a * a / (1.0 + d * d * 0.16);
          vec3 c = uLc[i] * a * max(dot(hN, l), 0.0);
          reflectedLight.directDiffuse += c * material.diffuseColor;
          reflectedLight.directSpecular += c * material.specularColor * pow(max(dot(hN, normalize(l + hV)), 0.0), hP) * (hP + 8.0) * 0.05;
        }
        float hO = mix(0.5, 1.0, smoothstep(0.0, 1.1, vHw.y + (1.0 - abs(hN.y)) * 0.1 + step(0.5, hN.y) * 0.8));
        reflectedLight.indirectDiffuse *= hO; reflectedLight.indirectSpecular *= hO;`)
  }
  m.customProgramCacheKey = () => `kit-${key}`
  return m
}

// The kit's materials, made ready for this scene. lite: plain light only.
export function kitMaterials(src, lite) {
  const out = {}, tint = { MI_Trim_03: '#9aa5ab', MI_Trim_02_Rails: '#c9a24a' }
  for (const [name, m] of Object.entries(src)) {
    if (!name.startsWith('MI_') || /Decal/.test(name)) continue
    const color = new THREE.Color(tint[name] || '#ffffff'), o = { map: m.map, color }
    if (!m.map) o.color = new THREE.Color('#2a2f33')
    out[name] = lite ? new THREE.MeshLambertMaterial(o) : lit(new THREE.MeshStandardMaterial({ ...o, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.roughnessMap, roughness: m.roughnessMap ? 0.92 : 0.6, metalness: m.metalnessMap ? 0.85 : 0.4 }), m.map ? 'map' : 'plain')
  }
  // Plain painted and bare metal, for the few parts made here
  for (const [name, color, roughness, metalness] of [['paint', '#8f999e', 0.45, 0.1], ['steel', '#4a5257', 0.38, 0.8]]) out[name] = lite ? new THREE.MeshLambertMaterial({ color }) : lit(new THREE.MeshStandardMaterial({ color, roughness, metalness }), 'plain')
  const mark = (c) => new THREE.MeshBasicMaterial({ alphaMap: src.M_Decal_White?.map || src.MI_Decal_Grey?.map || src.M_Decal_Screen?.map, color: c, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  out.M_Decal_White = out.MI_Decal_Grey = mark('#7d868b'); out.MI_Decal_Red = mark('#8a1410'); out.MI_Decal_Line = new THREE.MeshBasicMaterial({ color: '#8a5c12', polygonOffset: true, polygonOffsetFactor: -2 })
  out.M_Black = new THREE.MeshBasicMaterial({ color: '#030405' }); out.M_Light = new THREE.MeshBasicMaterial({ fog: false }); out.M_Decal_Screen = new THREE.MeshBasicMaterial({ color: '#0b3a46', fog: false }); out.M_LightFade_Red = new THREE.MeshBasicMaterial({ color: '#3a0503' })
  return out
}
