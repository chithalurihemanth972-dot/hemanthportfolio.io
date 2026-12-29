import { take } from '../files.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Every vehicle on the street, packed by scripts/bake-cars.mjs. Front is +z, wheels on y = 0. Who modelled them: public/credits.html
// size: half width, half height, half length of the box you bump into. dirt: how much has settled on it.
export const KINDS = {
  bus: { size: [1.3, 1.47, 5.65], dirt: 0.7 }, police: { size: [0.95, 0.7, 2.62], dirt: 0.4 }, rolled: { size: [1.1, 0.8, 2.7], dirt: 0.4 }, burntwagon: { size: [0.93, 0.68, 2.3], dirt: 0.5 }, burntsedan: { size: [0.93, 0.64, 2.25], dirt: 0.5 },
  rusty: { size: [0.83, 0.73, 2.18], dirt: 0.7 }, stripped: { size: [0.88, 0.66, 2.25], dirt: 0.8 }, van: { size: [0.9, 1.04, 2.2], dirt: 0.9 }, truck: { size: [1.25, 1.6, 3.65], dirt: 0.6 },
  sedan: { size: [0.86, 0.7, 2.1], dirt: 0.7, paint: '#a03a30' }, saloon: { size: [0.86, 0.7, 2.3], dirt: 1, paint: '#c9c39c' }, raider: { size: [0.9, 0.7, 2.4], dirt: 0.35 },
}

// Dust from the road up, soot in blotches and, on the cars that drive, another colour in place of the factory paint.
function coat(m, grime, { dirt, paint }, tint) {
  const from = new THREE.Color(paint || '#fff'), to = new THREE.Color(tint || paint || '#fff')
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGrime: { value: grime }, uFrom: { value: from }, uTo: { value: to }, uDirt: { value: dirt } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp; uniform sampler2D uGrime; uniform vec3 uFrom, uTo; uniform float uDirt;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${tint ? `float same = smoothstep(0.93, 0.985, dot(normalize(diffuseColor.rgb + 1e-4), normalize(uFrom))) * smoothstep(0.01, 0.05, diffuseColor.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTo * dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2)) / dot(uFrom, vec3(0.4, 0.4, 0.2)), same);` : ''}
        vec2 gA = texture2D(uGrime, vec2(vOp.z * 0.21 + vOp.x * 0.13, vOp.y * 0.3 + vOp.x * 0.17)).rg;
        float settled = clamp((1.0 - smoothstep(0.1, 1.0, vOp.y)) * 0.75 + smoothstep(0.35, 0.8, gA.r) * 0.55, 0.0, 1.0) * uDirt * 0.62;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.078, 0.056), settled); diffuseColor.rgb *= mix(1.0, 0.72 + 0.4 * gA.g, uDirt);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(max(roughnessFactor, 0.2), 0.95, settled);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 0.8 - settled * 0.7;')
  }
  m.customProgramCacheKey = () => `car-${!!tint}`
  return m
}

export class Vehicles {
  // plain: no shine or shadows of their own (computers without a graphics card). small: the light file, for phones.
  static async load({ plain, small, grime }) {
    const v = new Vehicles(), { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await take(`/kit/cars${plain || small ? '-lite' : ''}.glb`), '')
    v.parts = {}; v.mats = {}; v.plain = plain; v.grime = grime; scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      if (!o.isMesh) return
      let at = o; while (!KINDS[at.name.split('-')[0]] && at.parent) at = at.parent
      const [kind, part] = at.name.split('-'), g = new THREE.BufferGeometry(), src = o.geometry, p = new THREE.Vector3(), n = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), c = src.attributes.position.count, P = new Float32Array(c * 3), N = new Float32Array(c * 3), U = new Float32Array(c * 2)
      const t = o.material.map; if (t) t.updateMatrix(); const w = new THREE.Vector2()
      for (let i = 0; i < c; i++) { p.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); p.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(n).normalize().toArray(N, i * 3); if (src.attributes.uv) { w.fromBufferAttribute(src.attributes.uv, i); if (t) w.applyMatrix3(t.matrix); w.toArray(U, i * 2) } }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(src.index); (v.parts[kind] ||= {})[part] = g
      if (part !== 'glass') { v.mats[kind] = o.material; if (part === 'wheel') v.parts[kind].wheels = at.userData }
    })
    for (const m of Object.values(v.mats)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m[k]) { m[k].offset.set(0, 0); m[k].repeat.set(1, 1); m[k].rotation = 0; m[k].updateMatrix(); m[k].anisotropy = plain ? 1 : 8 }
    v.glass = plain ? new THREE.MeshLambertMaterial({ color: '#0c1012', transparent: true, opacity: 0.6, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: '#0d1113', transparent: true, opacity: 0.58, roughness: 0.12, metalness: 0.1, depthWrite: false })
    return v
  }
  get pictures() { return Object.values(this.mats).flatMap((m) => [m.map, m.normalMap, m.roughnessMap]).filter(Boolean) }
  skin(kind, tint) {
    const m = this.mats[kind], key = `${kind}${tint || ''}`, made = (this.made ||= {})
    return (made[key] ||= this.plain ? new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide, color: tint ? new THREE.Color(tint).lerp(new THREE.Color('#fff'), 0.55) : '#fff' })
      : coat(new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: m.roughnessMap ? 1 : 0.8, metalness: m.metalnessMap ? 1 : 0.05, side: THREE.DoubleSide, envMapIntensity: 1.1 }), this.grime, KINDS[kind], tint))
  }
  // Close up in full, further off the simple one.
  make(kind, tint) {
    const g = this.parts[kind], m = this.skin(kind, tint), out = new THREE.Group(), solid = (geo) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o }
    if (g.body) { const l = new THREE.LOD(); l.addLevel(solid(g.body), 0).addLevel(solid(g.far), kind === 'bus' || kind === 'truck' ? 42 : 26, 0.1); out.add(l) } else out.add(solid(g.far))
    if (g.glass) { const o = new THREE.Mesh(g.glass, this.glass); o.renderOrder = 1; out.add(o) }
    return out
  }
  // Everything that will never move again.
  wrecks(list) {
    const all = new THREE.Group()
    for (const { kind, m, tint } of list) { const o = this.make(kind, tint), w = this.parts[kind].wheel && this.parts[kind].wheels; o.applyMatrix4(m); if (w) for (const s of [1, -1]) for (const [x, z] of [w.front, w.back]) { const q = new THREE.Mesh(this.parts[kind].wheel, this.skin(kind, tint)); q.position.set(s * x, w.y, z); q.rotation.y = s > 0 ? 0 : Math.PI; q.castShadow = true; o.add(q) } o.updateMatrixWorld(true); o.traverse((q) => { q.matrixAutoUpdate = false }); all.add(o) }
    return all
  }
}
