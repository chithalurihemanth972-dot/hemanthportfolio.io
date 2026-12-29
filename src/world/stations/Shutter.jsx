import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../../live.js'
import { FRAMES } from '../places.js'
import { canvasTexture } from '../build/textures.js'

// The roller shutters of the ruin that hides the lab: a drum under the lintel, steel rails, three curtains of slats.
// lab/trek.js drives them through live.door: sides and mid go from 0 (up) to 1 (down). hits are blows from outside.
export const TOP = 3.62, FLOOR = 0.16, Z = -0.66
const W = 4.02, SLAT = 0.098, BAYS = [-4.12, 0, 4.12], BLOWS = 6

// One curtain. Each slat bulges and hooks into the next, as rolled steel does.
function curtain() {
  const cols = 26, per = 5, rows = Math.ceil((TOP + 0.1) / SLAT) * per, geo = new THREE.PlaneGeometry(W, (rows / per) * SLAT, cols, rows), p = geo.attributes.position, uv = geo.attributes.uv, tall = (rows / per) * SLAT
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + tall / 2, k = Math.round((y / SLAT) * per) % per; p.setY(i, y + (k === 1 ? -0.016 : k === 4 ? 0.013 : 0)); p.setZ(i, [-0.012, 0.007, 0.017, 0.017, 0.007][k]); uv.setXY(i, p.getX(i) / 2.4, y / 2.4) }
  geo.computeVertexNormals(); return geo
}
// Galvanised steel that has stood in the rain: dull zinc, streaks of rust from the joints, old scrapes.
const steel = () => { const t = canvasTexture(512, 512, (c, w, h) => {
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); c.fillStyle = '#74777a'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '40,42,44' : '168,172,174'},${r() * 0.09})`; c.fillRect(r() * w, r() * h, 1 + r() * 46, 1 + r() * 26) }
  for (let i = 0; i < 54; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 130, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(86,54,36,${0.14 + r() * 0.36})`); g.addColorStop(1, 'rgba(92,52,30,0)'); c.fillStyle = g; c.fillRect(x, y, 1 + r() * 7, l) }
  for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(190,194,196,${r() * 0.35})`; c.lineWidth = r() * 1.6; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + r() * 60 - 30, y + r() * 30); c.stroke() }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }
const stripes = () => { const t = canvasTexture(256, 32, (c, w, h) => { c.fillStyle = '#1d1c1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#a5822f'; for (let x = -32; x < w + 32; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, 0); c.lineTo(x + 64, 0); c.lineTo(x + 32, h); c.fill() } c.fillStyle = 'rgba(30,26,22,.4)'; for (let i = 0; i < 90; i++) c.fillRect((i * 97) % w, (i * 41) % h, 3 + (i % 9), 2) }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 6; return t }

function metal(map, shared) {
  const m = new THREE.MeshStandardMaterial({ map, metalness: 0.42, roughness: 0.5, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, m.userData.own)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform vec4 uHits[${BLOWS}]; uniform float uLift, uBay, uShake, uTime; varying float vHigh;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec2 spot = vec2(position.x + uBay, position.y + uLift); vec2 slope = vec2(0.0); float push = 0.0;
        for (int i = 0; i < ${BLOWS}; i++) { vec2 d = spot - uHits[i].xy; float g = uHits[i].z * exp(-dot(d, d) / 0.1); push += g; slope += d * g * 20.0; }
        objectNormal = normalize(objectNormal + vec3(-slope * 1.0, 0.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float edge = 1.0 - pow(abs(position.x) / ${(W / 2).toFixed(2)}, 6.0);
        transformed.z -= push * edge; transformed.z += uShake * edge * 0.022 * sin(position.y * 5.0 + uTime * 47.0) * cos(position.x * 2.6 + uTime * 31.0); vHigh = position.y + uLift;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <map_fragment>', `if (vHigh > ${(TOP + 0.05).toFixed(2)}) discard;\n#include <map_fragment>\ndiffuseColor.rgb *= 0.62 + 0.38 * smoothstep(0.0, 1.1, vHigh);`)
  }
  m.customProgramCacheKey = () => 'shutter'; return m
}

const SPECKS = 70
export default function Shutter() {
  const bays = useRef([]), bars = useRef([]), group = useRef(), dust = useRef()
  const a = useMemo(() => {
    const shared = { uHits: { value: Array.from({ length: BLOWS }, () => new THREE.Vector4()) }, uShake: { value: 0 }, uTime: { value: 0 } }, map = steel()
    const mats = BAYS.map((x) => { const m = metal(map, shared); m.userData.own = { uLift: { value: 9 }, uBay: { value: x } }; return m })
    const plain = new THREE.MeshStandardMaterial({ color: '#55575a', metalness: 0.4, roughness: 0.6, map }), puff = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) })
    const seeds = Array.from({ length: SPECKS }, (_, i) => { const f = (n) => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v) }; return [(f(1) - 0.5) * W, 0.2 + f(2) * 0.9, 0.25 + f(3) * 1.1, (f(4) - 0.5) * 0.7] }), cloud = new THREE.BufferGeometry(); cloud.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPECKS * 3), 3))
    return { shared, mats, plain, geo: curtain(), hazard: new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.7 }), rubber: new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.95 }), seeds, cloud, smoke: new THREE.PointsMaterial({ map: puff, color: '#b7a88f', size: 0.62, transparent: true, depthWrite: false, opacity: 0 }) }
  }, [])
  useFrame(({ clock }) => {
    const D = live.door; group.current.visible = !!D; dust.current.visible = false; if (!D) return
    a.shared.uTime.value = clock.elapsedTime; a.shared.uShake.value = D.shake
    a.shared.uHits.value.forEach((v, i) => { const h = D.hits[i]; if (h) v.set(h.x, h.y, 0.11 * (0.45 + 0.58 * Math.exp(-h.t * 7) * Math.cos(h.t * 24)), 0); else v.set(0, 0, 0, 0) })
    BAYS.forEach((_, i) => { const down = i === 1 ? D.mid : D.sides, y = FLOOR + (1 - down) * (TOP - FLOOR); bays.current[i].position.y = y; a.mats[i].userData.own.uLift.value = y; bars.current[i].position.y = y; bars.current[i].rotation.z = i === 1 ? D.tilt : 0 })
    if (D.dust > 0) { const t = D.dust, p = a.cloud.attributes.position; dust.current.visible = t < 2.6; a.smoke.opacity = 0.55 * Math.min(1, t * 9) * Math.max(0, 1 - t / 2.6); a.smoke.size = 0.3 + 0.5 * Math.min(1, t); a.seeds.forEach(([x, up, out, side], k) => { const e = 1 - Math.exp(-t * 3.2); p.setXYZ(k, x + side * e, FLOOR + 0.04 + up * 0.55 * e, Z - out * e) }); p.needsUpdate = true }
  })
  return (
    <group position={FRAMES.projects.pos} rotation={[0, FRAMES.projects.ry, 0]}>
      <mesh position={[0, TOP + 0.21, Z - 0.02]} material={a.plain}><boxGeometry args={[12.5, 0.46, 0.44]} /></mesh>
      <mesh position={[0, TOP - 0.03, Z - 0.23]} material={a.plain}><boxGeometry args={[12.5, 0.05, 0.03]} /></mesh>
      {[-6.18, -2.06, 2.06, 6.18].map((x) => <group key={x} position={[x, TOP / 2, Z]}>
        <mesh position={[0, 0, -0.055]} material={a.plain}><boxGeometry args={[0.17, TOP, 0.018]} /></mesh><mesh position={[0, 0, 0.055]} material={a.plain}><boxGeometry args={[0.17, TOP, 0.018]} /></mesh><mesh material={a.plain}><boxGeometry args={[0.022, TOP, 0.1]} /></mesh>
        {[-1.4, -0.5, 0.4, 1.3].map((y) => <mesh key={y} position={[0.05, y, -0.068]} rotation={[Math.PI / 2, 0, 0]} material={a.plain}><cylinderGeometry args={[0.014, 0.014, 0.012, 6]} /></mesh>)}
      </group>)}
      <group ref={group} visible={false}>
        {BAYS.map((x, i) => <group key={x}>
          <mesh ref={(m) => { bays.current[i] = m }} position={[x, 9, Z]} geometry={a.geo} material={a.mats[i]} frustumCulled={false} />
          <group ref={(m) => { bars.current[i] = m }} position={[x, 9, Z]}><mesh position={[0, 0.05, 0]} material={a.hazard}><boxGeometry args={[W, 0.1, 0.06]} /></mesh><mesh position={[0, -0.008, 0]} material={a.rubber}><boxGeometry args={[W, 0.03, 0.045]} /></mesh>{[-0.75, 0.75].map((h) => <mesh key={h} position={[h, 0.05, -0.05]} material={a.rubber}><boxGeometry args={[0.24, 0.03, 0.035]} /></mesh>)}</group>
        </group>)}
      </group>
      <points ref={dust} geometry={a.cloud} material={a.smoke} frustumCulled={false} visible={false} />
    </group>
  )
}
