import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HAZE, SUN, SUN_HAZE, FOG_DENSITY } from './atmosphere.js'
import { canvasTexture } from './build/textures.js'
import { rng } from './build/rng.js'
import { reducedMotion } from '../store.js'

const vec = (a) => `vec3(${a.map((n) => n.toFixed(3)).join(',')})`
export const SEA_LEVEL = -0.52

// Sea: three crossing swells, sky reflected by viewing angle, a glitter path under the sun, foam at the shore.
export function Sea({ lite }) {
  const still = useMemo(reducedMotion, [])
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true,
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `
      uniform float uT; varying vec3 vW;
      vec2 wave(vec2 p, vec2 d, float f, float s, float a){ return d * cos(dot(p, d) * f + uT * s) * a * f; }
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vW.xz; vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        float calm = 1.0 / (1.0 + dist * 0.018);
        vec2 g = wave(p, vec2(-0.96, 0.28), 0.55, 1.1, 0.09) + wave(p, vec2(-0.7, -0.71), 1.3, 1.7, 0.035) + wave(p, vec2(-0.3, 0.95), 2.9, 2.6, 0.012);
        ${lite ? '' : 'g += (vec2(n(p * 2.3 + uT * 0.6), n(p * 2.3 - uT * 0.5 + 9.0)) - 0.5) * 0.34;'}
        vec3 N = normalize(vec3(-g.x * calm, 1.0, -g.y * calm)), R = reflect(-V, N); R.y = abs(R.y);
        float s = max(dot(R, ${vec(SUN.toArray())}), 0.0), F = 0.06 + 0.94 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 sky = mix(mix(${vec(HAZE)}, ${vec(SUN_HAZE)}, pow(s, 7.0)), vec3(0.42, 0.3, 0.55), smoothstep(0.03, 0.5, R.y));
        float depth = smoothstep(84.0, 104.0, vW.x);
        vec3 col = mix(mix(vec3(0.32, 0.58, 0.56), vec3(0.07, 0.25, 0.34), depth), sky, F);
        col += vec3(1.0, 0.72, 0.42) * (pow(s, 220.0) * 1.6 + pow(s, 24.0) * 0.22);
        float edge = vW.x - 84.4 - sin(uT * 0.55 + p.y * 0.05) * 1.1 - n(p * 0.7) * 1.4;
        float foam = smoothstep(1.1, 0.1, abs(edge)) + smoothstep(0.5, 0.0, abs(edge - 4.2 - n(p * 0.35 + uT * 0.1) * 2.2)) * 0.55;
        col = mix(col, vec3(1.0, 0.9, 0.86), clamp(foam * (0.45 + 0.7 * n(p * 3.1 + uT * 0.4)), 0.0, 0.9));
        float fog = 1.0 - exp(-${(FOG_DENSITY ** 2).toFixed(7)} * dist * dist); vec3 hz = mix(${vec(HAZE)}, ${vec(SUN_HAZE)}, pow(max(dot(-V, ${vec(SUN.toArray())}), 0.0), 7.0) * 0.85);
        gl_FragColor = vec4(mix(col, hz, fog), smoothstep(-0.6, 0.9, edge) * (0.72 + 0.28 * depth));
      }`,
  }), [lite])
  useFrame((_, dt) => { if (!still) mat.uniforms.uT.value += Math.min(dt, 0.1) })
  return <mesh material={mat} position={[230, SEA_LEVEL, -50]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}><planeGeometry args={[300, 640]} /></mesh>
}

// One palm, drawn many times. The trunk bends in the shader so every tree leans its own way.
function palmGeometry() {
  const pos = [], nor = [], uv = [], col = [], r = rng(44)
  const tri = (...v) => v.forEach(([p, n, t, c]) => { pos.push(...p); nor.push(...n); uv.push(...t); col.push(...c) })
  const quad = (a, b, c, d) => tri(a, b, c, a, c, d)
  for (let i = 0; i < 22; i++) for (let k = 0; k < 7; k++) { // trunk, height 0..1
    const at = (j, y, w) => { const a = (j / 7) * 6.283, R = (0.15 - 0.055 * y) * (w ? 1.09 : 1) + (y < 0.06 ? 0.07 : 0); return [[Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a), 0, Math.sin(a)], [0.02, 0.02], w ? [0.3, 0.22, 0.17] : [0.15, 0.105, 0.085]] }
    quad(at(k, i / 22, 0), at(k, (i + 1) / 22, 1), at(k + 1, (i + 1) / 22, 1), at(k + 1, i / 22, 0))
  }
  for (let f = 0; f < 17; f++) { // fronds, measured in metres from the crown and stored above y = 1
    const a = f * 2.399, lift = r.range(-0.35, 0.95), len = r.range(2.1, 2.9), dry = lift < -0.1, c = dry ? [0.62, 0.47, 0.27] : [0.3 + r() * 0.12, 0.46 + r() * 0.12, 0.24], pts = []
    let x = 0.05, y = 0, ang = lift
    for (let i = 0; i <= 7; i++) { pts.push([x, y]); x += Math.cos(ang) * (len / 7); y += Math.sin(ang) * (len / 7); ang -= dry ? 0.2 : 0.27 }
    const ca = Math.cos(a), sa = Math.sin(a)
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const at = (j, e) => { const t = j / 7, w = e * 0.52 * Math.sin(Math.min(1, t * 1.15 + 0.16) * Math.PI) ** 0.7, [px, py] = pts[j]; const lx = px, lz = s * w, ly = py - e * w * 0.45; return [[lx * ca - lz * sa, 1 + ly, lx * sa + lz * ca], [ca * 0.2, 0.95, sa * 0.2], [0.06 + t * 0.92, 0.5 + s * e * 0.48], c.map((n) => n * (0.7 + t * 0.4))] }
      s > 0 ? quad(at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)) : quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1))
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k))
  return g
}

export function Palms({ list, lite }) {
  const ref = useRef(), time = useRef({ value: 0 }), still = useMemo(reducedMotion, [])
  const [geo, mat, depth] = useMemo(() => {
    const map = canvasTexture(256, 128, (c, w, h) => { // leaflets either side of a midrib
      c.fillStyle = '#fff'; c.fillRect(0, h - 12, 12, 12); c.fillRect(10, h / 2 - 2, w, 4)
      for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const x = 12 + i * 5.5; c.beginPath(); c.moveTo(x, h / 2); c.lineTo(x + 4.6, h / 2); c.lineTo(x + 19, h / 2 + s * h * 0.49); c.fill() }
    })
    const bend = (s) => {
      s.uniforms.uT = time.current
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; attribute vec2 palm;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float leaf = step(0.04, uv.x), up = mix(position.y, 1.0, leaf), reach = length(position.xz) * leaf;
          float gust = sin(uT * 1.1 + instanceMatrix[3].z * 0.21) * 0.6 + sin(uT * 2.7 + instanceMatrix[3].x) * 0.25;
          transformed.y = up * palm.x + leaf * (position.y - 1.0) + reach * reach * 0.03 * sin(uT * 2.1 + reach * 1.4 + position.x * 2.0);
          transformed.x += up * up * palm.x * (palm.y + gust * 0.006);`)
    }
    const M = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial
    const m = new M({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, ...(lite ? {} : { roughness: 0.75 }) }); m.onBeforeCompile = bend
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.4, side: THREE.DoubleSide }); d.onBeforeCompile = bend
    const g = palmGeometry(); g.setAttribute('palm', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => [p[2], p[4]])), 2))
    return [g, m, d]
  }, [list, lite])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    list.forEach(([x, z, , a], i) => { o.position.set(x, x > 71 ? -0.034 * (x - 70) : 0, z); o.rotation.y = a; o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix) })
    ref.current.instanceMatrix.needsUpdate = true
  }, [list])
  useFrame((_, dt) => { if (!still) time.current.value += Math.min(dt, 0.1) })
  return <instancedMesh ref={ref} args={[geo, mat, list.length]} customDepthMaterial={depth} frustumCulled={false} castShadow receiveShadow />
}

// Signs that still have power. All of them share one texture and one draw call.
const WORDS = [['MOTEL', '#ff5a3c'], ['DINER', '#38e0d0'], ['ARCADE', '#ffb03a'], ['RECORDS', '#ffd08a'], ['LAUNDRY', '#38b8ff'], ['CAFE', '#ff6a5a'], ['PHARMACY', '#5dff9a'], ['SURF SHOP', '#ff9c4a']]
export function Neon({ list }) {
  const still = useMemo(reducedMotion, [])
  const [geo, mat] = useMemo(() => {
    const map = canvasTexture(1024, 1024, (c, w) => {
      WORDS.forEach(([word, color], i) => {
        c.save(); c.translate(w / 2, i * 128 + 64); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 84px "Big Shoulders Stencil Variable", sans-serif'; c.letterSpacing = '12px'
        c.shadowColor = color; c.lineWidth = 5; c.strokeStyle = color
        for (const b of [34, 16, 6]) { c.shadowBlur = b; c.strokeText(word, 0, 6) }
        c.shadowBlur = 4; c.fillStyle = '#fff6f0'; c.globalAlpha = 0.85; c.fillText(word, 0, 6); c.globalAlpha = 1
        const m = c.measureText(word).width / 2 + 42; c.shadowBlur = 14; c.lineWidth = 4; c.beginPath(); c.moveTo(-m, 48); c.lineTo(m, 48); c.stroke(); c.restore()
      })
    })
    const pos = [], uv = [], ph = [], v = new THREE.Vector3()
    const plate = (m, corners, k, id) => { const V0 = 1 - (k + 1) / 8, V1 = 1 - k / 8; [0, 1, 2, 0, 2, 3].forEach((i) => { v.set(...corners[i]).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(i === 1 || i === 2 ? 0.92 : 0.08, i > 1 ? V1 : V0); ph.push(id) }) }
    list.forEach(({ m, tall, x, y, k }) => {
      if (!tall) return plate(m, [[x - 2.7, y - 0.52, 0.24], [x + 2.7, y - 0.52, 0.24], [x + 2.7, y + 0.52, 0.24], [x - 2.7, y + 0.52, 0.24]], k % 8, k)
      for (const s of [-1, 1]) { const X = x + s * 0.1; plate(m, [[X, y + 2.6, 0.75 + s * -0.6], [X, y - 2.6, 0.75 + s * -0.6], [X, y - 2.6, 0.75 + s * 0.6], [X, y + 2.6, 0.75 + s * 0.6]], k % 8, k) }
    })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1))
    const mt = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float ph; varying vec2 vU; varying float vP, vD; void main(){ vU = uv; vP = ph; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform sampler2D map; uniform float uT; varying vec2 vU; varying float vP, vD;
        void main(){ float bad = step(0.7, fract(vP * 0.37)); float f = mix(1.0, step(0.25, fract(sin(floor(uT * 11.0) + vP * 17.0) * 43758.5)) * step(0.0, sin(uT * 0.9 + vP)) * 0.9 + 0.1, bad);
          vec4 t = texture2D(map, vU); gl_FragColor = vec4(t.rgb * t.a * f * 1.25 * exp(-vD * 0.006), 1.0); }` })
    return [g, mt]
  }, [list])
  useFrame((_, dt) => { if (!still) mat.uniforms.uT.value += Math.min(dt, 0.1) })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
}

export function Glows({ list }) { // street lamps just coming on
  const [geo, mat] = useMemo(() => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3))
    return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 } },
      vertexShader: 'uniform float uH; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(uH * 1.5 / -mv.z, 2.0, 220.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - d, 0.0), 3.0); gl_FragColor = vec4(vec3(1.0, 0.76, 0.5) * a * 0.75 + vec3(1.0) * smoothstep(0.12, 0.0, d), 1.0); }' })]
  }, [list])
  useFrame(({ size, gl }) => { mat.uniforms.uH.value = size.height * gl.getPixelRatio() })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}
