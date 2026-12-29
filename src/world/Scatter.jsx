import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './build/rng.js'
import { canvasTexture } from './build/textures.js'
import { reducedMotion } from '../store.js'
import { pace } from './pace.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color()

function tuft() {
  const r = rng(5), pos = [], nor = [], col = []
  for (let b = 0; b < 9; b++) {
    const a = r() * 6.28, ox = r.range(-0.16, 0.16), oz = r.range(-0.16, 0.16), h = r.range(0.35, 0.85), w = 0.018, lean = r.range(0.08, 0.38)
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w
    const at = (t, s) => [ox + dx * lean * t * t + px * s * (1 - t * 0.6), h * t, oz + dz * lean * t * t + pz * s * (1 - t * 0.6)]
    const quad = [at(0, -1), at(0, 1), at(0.55, 1), at(0, -1), at(0.55, 1), at(0.55, -1), at(0.55, -1), at(0.55, 1), at(1, 0)]
    for (const v of quad) { pos.push(...v); nor.push(dx * 0.3, 0.9, dz * 0.3); const k = 0.35 + (v[1] / 0.85) * 0.75; col.push(k, k, k) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

export function Grass({ spots, share, lite }) {
  const ref = useRef(), time = useRef({ value: 0 })
  const still = useMemo(reducedMotion, [])
  const [geo, mat] = useMemo(() => {
    const m = lite ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 })
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = time.current
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float wind = sin(uT * 1.3 + instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.35) * 0.09 + sin(uT * 3.1 + instanceMatrix[3].z) * 0.025;
        transformed.x += wind * position.y * position.y * 1.6;`)
    }
    return [tuft(), m]
  }, [])
  useLayoutEffect(() => {
    const m = ref.current
    spots.forEach(([x, y, z, s, a, t], i) => {
      M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, a, 0)), S.set(s, s, s)); m.setMatrixAt(i, M)
      m.setColorAt(i, C.setHSL(0.13 + t * 0.075, 0.3 + t * 0.14, 0.25 + ((t * 7) % 1) * 0.16))
    })
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true
  }, [spots])
  useLayoutEffect(() => { ref.current.count = Math.floor(spots.length * share) }, [spots, share])
  useFrame((_, dt) => { ref.current.count = Math.floor(spots.length * share * pace.plants); if (!still) time.current.value += Math.min(dt, 0.1) })
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} frustumCulled={false} receiveShadow />
}

export function Rubble({ piles, material }) {
  const ref = useRef()
  const total = piles.reduce((n, p) => n + p.n, 0)
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = {}, r = rng(8)
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join()
      const f = (seen[k] ??= r.range(0.6, 1.15)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f)
    }
    g.computeVertexNormals()
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3))
    return g
  }, [])
  useLayoutEffect(() => {
    const r = rng(31)
    let i = 0
    for (const p of piles) for (let k = 0; k < p.n; k++) {
      const d = r() ** 0.7, a = r() * 6.28, big = r() ** 3, s = 0.06 + big * 0.5 * Math.min(1, p.h + 0.2)
      M.compose(P.set(p.x + Math.cos(a) * d * p.rad, (1 - d) * p.h * r() + s * 0.3, p.z + Math.sin(a) * d * p.rad), Q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)), S.set(s, s * r.range(0.4, 0.9), s * r.range(0.6, 1.2)))
      ref.current.setMatrixAt(i, M); ref.current.setColorAt(i++, C.set('#a0978a').multiplyScalar(r.range(0.6, 1.05)))
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [piles])
  return <instancedMesh ref={ref} args={[geo, material, total]} frustumCulled={false} castShadow receiveShadow />
}

export function Ivy({ walls, share }) {
  const ref = useRef()
  const list = useMemo(() => {
    const out = [], v = new THREE.Vector3(), n = new THREE.Quaternion()
    for (const w of walls) {
      const r = rng(w.seed)
      n.setFromRotationMatrix(w.m)
      // Strands climb from the pavement or hang from the broken top edge.
      for (let s = 0; s < 9; s++) {
        const bay = Math.floor(r() * w.h.length), hang = w.open || r() < 0.5
        let x = -w.w / 2 + ((bay + r()) * w.w) / w.h.length, y = hang ? w.h[bay] + 0.2 : 0
        const len = hang ? r.range(2, w.open ? 5 : 7) : r.range(3, 9)
        for (let t = 0; t < len; t += 0.17) {
          x += r.range(-0.12, 0.12); y += hang ? -0.17 : 0.17
          if (y < 0 || y > w.h[bay] + 0.4 || (w.open && y < 4.4)) break
          const k = r.range(0.3, 0.62) * (1 - (t / len) * 0.5)
          out.push({ p: v.set(x + r.range(-0.22, 0.22), y, 0.1 + r() * 0.12).applyMatrix4(w.m).clone(), q: n.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.5, 0.2), r.range(-0.5, 0.5), r() * 6.28))), s: k, t: r() })
        }
      }
    }
    return out.sort((a, b) => a.t - b.t)
  }, [walls])
  const map = useMemo(() => canvasTexture(128, 128, (c) => {
    const r = rng(3)
    for (let i = 0; i < 20; i++) {
      c.save(); c.translate(r.range(24, 104), r.range(24, 104)); c.rotate(r() * 6.28)
      const l = 45 + r() * 45; c.fillStyle = `hsl(${70 + r() * 25} 22% ${l * 0.45}%)`
      c.beginPath(); c.moveTo(0, -17); c.quadraticCurveTo(14, -8, 8, 6); c.quadraticCurveTo(4, 12, 0, 15); c.quadraticCurveTo(-4, 12, -8, 6); c.quadraticCurveTo(-14, -8, 0, -17); c.fill(); c.restore()
    }
  }), [])
  useLayoutEffect(() => {
    list.forEach((o, i) => { ref.current.setMatrixAt(i, M.compose(o.p, o.q, S.setScalar(o.s))); ref.current.setColorAt(i, C.setScalar(0.65 + o.t * 0.6)) })
    ref.current.instanceMatrix.needsUpdate = true
  }, [list])
  useLayoutEffect(() => { ref.current.count = Math.floor(list.length * share) }, [list, share])
  useFrame(() => { ref.current.count = Math.floor(list.length * share * pace.plants) })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, list.length]} frustumCulled={false} receiveShadow>
      <planeGeometry /><meshStandardMaterial map={map} alphaTest={0.45} side={THREE.DoubleSide} roughness={0.9} />
    </instancedMesh>
  )
}

// Ash and dust drifting around the viewer; points wrap so a few hundred are enough.
export function Dust({ count }) {
  const still = useMemo(reducedMotion, [])
  const [geo, mat] = useMemo(() => {
    const g = new THREE.BufferGeometry(), r = rng(12), n = 700
    g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, () => r() * 24), 3))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } },
      vertexShader: `uniform float uT; varying float vA; void main(){
        vec3 p = position + vec3(uT * 0.35 + sin(uT * 0.4 + position.y) * 0.5, -uT * 0.12, uT * 0.18);
        p = mod(p - cameraPosition, 24.0) - 12.0;
        vA = smoothstep(12.0, 6.0, length(p)) * smoothstep(0.6, 2.0, length(p));
        vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.0);
        gl_PointSize = clamp(16.0 / -mv.z, 1.0, 5.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.86, 0.79, 0.68, vA * 0.42 * smoothstep(0.5, 0.1, d)); }',
    })
    return [g, m]
  }, [])
  useLayoutEffect(() => { geo.setDrawRange(0, count) }, [geo, count])
  useFrame((_, dt) => { if (!still) mat.uniforms.uT.value += Math.min(dt, 0.1) })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}
