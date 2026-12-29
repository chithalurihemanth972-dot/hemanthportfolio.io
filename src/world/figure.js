import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { take } from './files.js'
import { picture } from './pictures.js'

// People: a real body, skin and clothes baked by scripts/bake-people.py, moved by a procedural gait.
const skin = (url, srgb) => picture(url, { srgb }).then((t) => { t.anisotropy = 8; return t })
export const NAMES = ['hemanth', 'dead-shirt', 'dead-woman', 'dead-suit', 'dead-worker']
// Hemanth stands close to the camera, so phones get his full model too.
const model = (name, { lite, small }) => (lite || (small && name !== 'hemanth') ? '-lite' : '')

const people = {}
// Returns { geo, far, mat, joints, eyes, mouth }. far is the same person with fewer points, for a distance and for shadows.
// lite: no real shading, small picture. small: full shading, but only the small model.
export const loadPerson = (name, { grime, lite, small }) => (people[name] ||= (async () => {
  const low = lite || small ? '-lite' : '', body = (n) => take(`/people/${n}.bin`).then(unpack)
  const [near, far, map, normalMap] = await Promise.all([body(name + model(name, { lite, small })), low ? null : body(`${name}-lite`), skin(`/people/${name}${low}.avif`, true), low ? null : skin(`/people/${name}-n.avif`)])
  return { name, geo: near.geo, far: far?.geo || near.geo, joints: near.head.joints, eyes: near.head.eyes, mouth: near.head.mouth, mat: personMaterial(map, normalMap, grime, lite, name === 'hemanth') }
})())
async function unpack(buf) {
  await MeshoptDecoder.ready
  const len = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), { n } = head, geo = new THREE.BufferGeometry()
  let o = 4 + len, i = 0
  // Each list of numbers was packed by meshoptimizer; b is how many bytes one point takes in it.
  const list = (T, b) => { const out = new Uint8Array(n * b); MeshoptDecoder.decodeVertexBuffer(out, n, b, new Uint8Array(buf, o, head.s[i])); o += head.s[i++]; return new T(out.buffer) }
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(Float32Array.from(list(Int16Array, 8), (v) => v / 16000), 4), 3, 0))
  const nor = new THREE.InterleavedBuffer(list(Int8Array, 4), 4)
  geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(nor, 3, 0, true)); geo.setAttribute('gloss', new THREE.InterleavedBufferAttribute(nor, 1, 3, true))
  geo.setAttribute('uv', new THREE.BufferAttribute(list(Uint16Array, 4), 2, true))
  geo.setAttribute('stain', new THREE.BufferAttribute(list(Uint8Array, 4), 4, true))
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(list(Uint8Array, 4), 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(list(Uint8Array, 4), 4, true))
  const ix = new Uint8Array(head.i * 2); MeshoptDecoder.decodeIndexBuffer(ix, head.i, 2, new Uint8Array(buf, o, head.s[i])); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(ix.buffer), 1))
  return { geo, head }
}

// Per point: how rough it is, then blood, dirt, holes. The noise is sampled on the rest pose, so it sticks to the cloth.
// hero: a little light of his own on the face, and a glint in the eyes, so he can be read in the dark.
function personMaterial(map, normalMap, grime, lite, hero) {
  const m = lite ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshStandardMaterial({ map, normalMap, roughness: 1 })
  m.alphaTest = 0.42; m.alphaToCoverage = !lite; m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrime = { value: grime }
    if (hero) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float isHead = step(0.25, vMapUv.x) * step(vMapUv.y, 0.5), isEye = step(0.5, vMapUv.x) * step(vMapUv.x, 0.625) * step(0.75, vMapUv.y) * step(vMapUv.y, 0.875);
      float glint = pow(max(dot(normal, normalize(vec3(-0.22, 0.34, 0.91))), 0.0), 220.0);
      totalEmissiveRadiance += diffuseColor.rgb * (isHead * 0.07 + isEye * 0.16) + vec3(1.0, 0.95, 0.85) * glint * isEye * 0.9;`)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float gloss; attribute vec4 stain; varying vec4 vStain; varying vec3 vRest; varying float vGloss;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStain = stain; vRest = position; vGloss = gloss;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vStain; varying vec3 vRest; varying float vGloss; uniform sampler2D uGrime; float wet;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 at = vRest.xy + vRest.z * vec2(0.71, 0.37);
        float n1 = texture2D(uGrime, at * 1.9).r, n2 = texture2D(uGrime, at.yx * 6.3 + 0.3).g, n = n1 * 0.62 + n2 * 0.38;
        float hole = vStain.z * 1.25 - n;
        if (vStain.z > 0.02 && hole > 0.0) discard;
        diffuseColor.rgb *= mix(1.0, smoothstep(-0.12, 0.0, -hole) * 0.0 + smoothstep(0.0, 0.1, -hole), step(0.02, vStain.z) * 0.75);
        float dirt = clamp(vStain.y * (0.35 + n * 1.3), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.042, 0.032), dirt * 0.62);
        wet = smoothstep(0.42, 0.62, vStain.x * 0.95 + (n - 0.5) * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.07, 0.006, 0.005), vec3(0.018, 0.003, 0.003), n2), wet * 0.86);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vGloss, 0.34, wet * 0.8);')
  }
  m.customProgramCacheKey = () => `person-${!!lite}-${!!normalMap}-${!!hero}`
  return m
}

export function makeFigure(person) {
  const bones = {}, rest = {}, list = []
  for (const [name, parent, x, y, z] of person.joints) {
    const b = (bones[name] = new THREE.Bone()), p = parent ? rest[parent] : [0, 0, 0]
    rest[name] = [x, y, z]; b.position.set(x - p[0], y - p[1], z - p[2])
    if (parent) bones[parent].add(b)
    list.push(b)
  }
  const gap = (a, b) => Math.hypot(rest[a][1] - rest[b][1], rest[a][2] - rest[b][2])
  Object.defineProperty(bones, 'legs', { value: { thigh: gap('thighL', 'shinL'), shin: gap('shinL', 'footL'), sole: rest.footL[1], hip: rest.hips[1] - rest.thighL[1] } })
  const mesh = new THREE.SkinnedMesh(person.geo, person.mat), root = new THREE.Group()
  mesh.add(bones.hips); mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(list)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7) // given, because working it out visits every point of the body
  const local = (p, b) => new THREE.Vector3(p[0] - rest[b][0], p[1] - rest[b][1], p[2] - rest[b][2])
  // Swap models by distance, with a gap between the two limits so nobody flickers.
  const detail = (d) => { const far = mesh.geometry === person.far; if (far ? d < 9 : d > 10.5) mesh.geometry = far ? person.geo : person.far; mesh.castShadow = d < 26 }
  root.add(mesh); Object.assign(root.userData, { detail, bones, rest, person, eyes: person.eyes.map((e) => local(e, 'head')) })
  return root
}

const bump = (p, c, w) => { let d = Math.abs(((p - c) % 1 + 1.5) % 1 - 0.5); return d < w ? 0.5 + 0.5 * Math.cos((d / w) * Math.PI) : 0 }
const mix = (a, b, t) => a + (b - a) * t
export const stride = (run) => mix(1.5, 3.0, run) // metres covered by one full cycle

// phase 0..1 is one full cycle, move 0..1 fades idle into walking, run 0..1 walking into sprinting.
export function walk(b, { phase, move, run, t }) {
  const TAU = Math.PI * 2, breath = Math.sin(t * 1.5), sway = Math.sin(t * 0.45), L = b.legs
  let reach = 0
  for (const [s, S, off] of [[1, 'L', 0], [-1, 'R', 0.5]]) {
    const p = (((phase + off) % 1) + 1) % 1, c = Math.cos(p * TAU)
    const hip = mix(0.02, mix(0.09 + 0.43 * c, 0.3 + 0.72 * c, run), move) + (1 - move) * sway * s * 0.025
    const knee = mix(0.05, mix(0.1 + 0.2 * bump(p, 0.13, 0.13) + 0.95 * bump(p, 0.73, 0.24), 0.28 + 0.3 * bump(p, 0.12, 0.14) + 1.6 * bump(p, 0.74, 0.27), run), move)
    const push = bump(p, 0.58, 0.14) * mix(0.35, 0.6, run) * move
    b['thigh' + S].rotation.set(-hip, 0, s * mix(0.05, 0.01, move)); b['shin' + S].rotation.x = knee
    const a = hip - knee
    b['foot' + S].rotation.x = mix(a, a * 0.75, move) + push - bump(p, 0.02, 0.12) * 0.22 * move
    reach = Math.max(reach, L.thigh * Math.cos(hip) + L.shin * Math.cos(a) + L.sole + Math.sin(Math.max(0, push)) * 0.1)
    const swing = -Math.cos(p * TAU) * mix(0.36, 0.75, run) * move
    b['arm' + S].rotation.set(-swing + mix(0.03, 0.05, move), 0, -s * mix(0.13, 0.08, run) + s * breath * 0.008)
    b['fore' + S].rotation.set(-mix(0.18, mix(0.32 + swing * 0.35, 1.45 + swing * 0.3, run), move), 0, 0)
    b['hand' + S].rotation.set(-0.1, 0, 0)
  }
  const c1 = Math.cos(phase * TAU), c2 = Math.cos(phase * TAU * 2)
  b.hips.position.y = reach + L.hip + (run * move * (0.03 + 0.035 * c2))
  b.hips.rotation.set(mix(0, mix(0.04, 0.16, run), move), c1 * mix(0.09, 0.14, run) * move, Math.sin(phase * TAU) * 0.035 * move + sway * 0.012 * (1 - move))
  b.spine.rotation.set(mix(0.02, mix(0.03, 0.12, run), move), -c1 * 0.09 * move, -b.hips.rotation.z)
  b.chest.rotation.set(0.02 + breath * 0.012, -c1 * mix(0.1, 0.16, run) * move, 0)
  b.neck.rotation.x = -mix(0.02, mix(0.03, 0.14, run), move)
  b.head.rotation.set(-0.02 - run * move * 0.08, c1 * 0.06 * move + (1 - move) * Math.sin(t * 0.31) * 0.22, 0)
}

// The infected: the same gait, broken. alert raises the arms, attack 0..1 is one swipe, stun rocks them back.
export function lurch(b, { phase, move, run, t, seed, alert, attack, stun }) {
  walk(b, { phase, move, run, t: t + seed * 9 })
  const side = seed % 2 ? 1 : -1, sway = Math.sin(t * (1.1 + (seed % 5) * 0.13) + seed), twitch = Math.max(0, Math.sin(t * 0.9 + seed * 3) - 0.9) * 5, limp = 1 - run
  b.hips.rotation.z += sway * 0.06 * limp; b.hips.position.y -= 0.03
  b.spine.rotation.x += 0.17 + (seed % 3) * 0.05 - stun * 0.65; b.spine.rotation.z += sway * 0.07; b.chest.rotation.x += 0.12 - stun * 0.3
  b.neck.rotation.set(0.05 + stun * 0.4, 0, 0.14 * side); b.head.rotation.set(-0.2 + twitch * 0.25, 0.2 * Math.sin(t * 0.6 + seed), 0.26 * side)
  const drag = side > 0 ? 'R' : 'L'
  b['shin' + drag].rotation.x *= 1 - 0.6 * limp; b['foot' + drag].rotation.x += 0.18 * limp
  const hit = attack > 0 ? Math.sin(Math.min(1, attack) * Math.PI) : 0, wind = attack > 0 && attack < 0.4 ? 1 - attack / 0.4 : 0
  for (const [S, s, k] of [['L', 1, seed % 3], ['R', -1, (seed + 1) % 3]]) {
    const up = -0.25 - alert * (0.95 + k * 0.17) + sway * 0.1 * s
    b['arm' + S].rotation.set(up - wind * 1.1 * alert + hit * 0.35, 0, s * (0.06 - alert * 0.14)); b['fore' + S].rotation.set(-0.5 + alert * 0.12 + hit * 0.3 - wind * 0.5, 0, 0); b['hand' + S].rotation.set(0.55 - hit * 0.7, 0, 0)
  }
  b.chest.rotation.y += hit * 0.35 * side; b.spine.rotation.x += hit * 0.2
  if (b.jaw) b.jaw.rotation.x = 0.04 + alert * (0.1 + 0.07 * Math.sin(t * 7 + seed)) + stun * 0.2
}

const to = (r, k, x, z) => { r.x += (x - r.x) * k; r.y += -r.y * k; r.z += (z - r.z) * k }
export function airPose(b, k, rise, land) {
  if (k > 0.01) {
    to(b.thighL.rotation, k, -0.85 + rise * 0.2, 0.03); to(b.shinL.rotation, k, 1.05, 0); to(b.thighR.rotation, k, 0.05 - rise * 0.2, -0.03); to(b.shinR.rotation, k, 0.75, 0); to(b.footL.rotation, k, 0.25, 0); to(b.footR.rotation, k, 0.5, 0)
    to(b.armL.rotation, k, -0.35, 0.6); to(b.armR.rotation, k, 0.1, -0.6); to(b.foreL.rotation, k, -0.7, 0); to(b.foreR.rotation, k, -0.7, 0)
  }
  if (land > 0.01) { b.hips.position.y -= land * 0.2; b.spine.rotation.x += land * 0.3; for (const S of ['L', 'R']) { b['thigh' + S].rotation.x -= land * 0.62; b['shin' + S].rotation.x += land * 1.15; b['foot' + S].rotation.x -= land * 0.5 } }
}
export function shovePose(b, k) { for (const [S, s] of [['L', 1], ['R', -1]]) { to(b['arm' + S].rotation, k, -1.5, s * -0.1); to(b['fore' + S].rotation, k, -0.1, 0); to(b['hand' + S].rotation, k, -1.1, 0) } b.spine.rotation.x += k * 0.25 }

// Light in the eyes: one arm over the face, the other pushed out, weight thrown back.
export function cowerPose(b, k, side, t) {
  if (k < 0.01) return
  const A = side > 0 ? 'L' : 'R', B = side > 0 ? 'R' : 'L', shiver = Math.sin(t * 19) * 0.03
  b.spine.rotation.x += k * (-0.42 - b.spine.rotation.x + 0.1); b.chest.rotation.y += k * side * 0.35; b.neck.rotation.x += k * 0.2; b.head.rotation.y += k * side * 0.65; b.head.rotation.x += k * 0.22
  to(b['arm' + A].rotation, k, -2.05 + shiver, -side * 0.42); to(b['fore' + A].rotation, k, -1.55, -side * 0.5); to(b['hand' + A].rotation, k, -0.25, 0)
  to(b['arm' + B].rotation, k, -1.15 + shiver, -side * 0.1); to(b['fore' + B].rotation, k, -0.45, 0); to(b['hand' + B].rotation, k, -0.9, 0)
}
// Hemanth's hands: the right carries the lantern, the left waves, explains, points or holds the radio.
export function guidePose(b, { lamp = 1, wave = 0, talk = 0, point = 0, radio = 0, look = 0, tilt = 0, t }) {
  to(b.armR.rotation, lamp, -0.62 + Math.sin(t * 1.3) * 0.02, -0.16); to(b.foreR.rotation, lamp, -0.85, 0); to(b.handR.rotation, lamp, 0.1, 0)
  if (talk > 0.01) { const a = Math.sin(t * 2.1) * 0.5 + Math.sin(t * 3.4) * 0.3; to(b.armL.rotation, talk, -0.42 - a * 0.12, 0.12); to(b.foreL.rotation, talk, -1.18 - a * 0.28, 0); b.foreL.rotation.z += talk * (0.25 + a * 0.2); b.head.rotation.x += talk * Math.sin(t * 2.6) * 0.035 }
  if (point > 0.01) { to(b.armL.rotation, point, -0.55, 0.95); to(b.foreL.rotation, point, -0.4, 0.15); to(b.handL.rotation, point, 0.05, 0) }
  if (wave > 0.01) { to(b.armL.rotation, wave, -0.5, 2.15); to(b.foreL.rotation, wave, -0.35, 0.55 + Math.sin(t * 8.5) * 0.38); to(b.handL.rotation, wave, 0, 0) }
  if (radio > 0.01) { to(b.armL.rotation, radio, -0.72, -0.3); to(b.foreL.rotation, radio, -2.15, -0.25); to(b.handL.rotation, radio, -0.1, 0) }
  b.head.rotation.y += look; b.head.rotation.x += tilt
  if (b.jaw) b.jaw.rotation.x = Math.max(talk, radio) * Math.max(0, Math.sin(t * 9) * Math.sin(t * 2.3 + 1)) * 0.09
}

// Hands on the bar of a jammed shutter. low 0..1: from pulling at chest height to driving it into the floor.
export function haulPose(b, k, low, t) {
  if (k < 0.01) return
  const strain = Math.sin(t * 27) * 0.03 * (1 - low), up = -1.12 + strain + low * 0.42
  for (const [S, s] of [['L', 1], ['R', -1]]) { to(b['arm' + S].rotation, k, up, s * 0.06); to(b['fore' + S].rotation, k, -0.32 + low * 0.2, 0); to(b['hand' + S].rotation, k, 0.25, 0); b['thigh' + S].rotation.x -= k * low * 0.75; b['shin' + S].rotation.x += k * low * 1.25; b['foot' + S].rotation.x -= k * low * 0.5 }
  b.hips.position.y -= k * low * 0.2; b.spine.rotation.x += k * (0.12 + low * 0.45); b.head.rotation.x -= k * low * 0.2
}
