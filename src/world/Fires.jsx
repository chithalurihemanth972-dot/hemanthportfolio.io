import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FIRES } from './places.js'
import { mood } from './atmosphere.js'
import { reducedMotion } from '../store.js'

// What is still burning: flames that always face the camera, and the smoke above them. Two draw calls.
export default function Fires() {
  const still = useMemo(reducedMotion, []), mats = useMemo(() => {
    const quads = (list) => { const g = new THREE.BufferGeometry(), at = [], uv = [], k = [], ix = []; list.forEach(([x, y, z, w, h, s], i) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x, y, z); uv.push(a, b); k.push(w, h, s) } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) }); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); return g }
    const NOISE = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }'
    const uT = { value: 0 }, uTint = { value: mood.tint }
    const flame = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT },
      vertexShader: 'attribute vec3 k; varying vec2 vU; varying float vS; void main(){ vU = uv; vS = k.z; vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); vec3 p = position + r * (uv.x - 0.5) * k.x + vec3(0.0, uv.y * k.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: `uniform float uT; varying vec2 vU; varying float vS; ${NOISE} void main(){ vec2 u = vU; float t = uT * 1.5 + vS * 9.0; float a = n(vec2(u.x * 4.0 + vS * 5.0, u.y * 3.2 - t)) * 0.65 + n(vec2(u.x * 9.0, u.y * 7.0 - t * 1.7)) * 0.35; float c = n(vec2(u.x * 16.0 + vS * 3.0, u.y * 9.0 - t * 2.2)); a = a * 0.78 + c * 0.22; float x = abs(u.x - 0.5 + (a - 0.5) * 0.75 * u.y) * 2.0; float b = smoothstep(1.0 - u.y * 0.75, 0.0, x) * (1.0 - u.y) * smoothstep(0.0, 0.08, u.y); float f = smoothstep(0.2, 0.75, b * (0.2 + a * 1.6) - u.y * 0.12); gl_FragColor = vec4(mix(vec3(0.6, 0.07, 0.0), vec3(1.0, 0.45, 0.09), f * f) * f * 0.95, 1.0); }` })
    const smoke = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT, uTint },
      vertexShader: 'attribute vec3 k; uniform float uT; varying vec2 vU; varying float vA; void main(){ vU = uv; float a = fract(uT * 0.05 + k.z); vA = smoothstep(0.0, 0.18, a) * (1.0 - a); float s = k.x * (0.5 + a * 1.9); vec3 c = position + vec3(a * 2.6 + sin(k.z * 40.0) * 0.4, 1.2 + a * k.y, 0.0); vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += (uv - 0.5) * s; vA *= smoothstep(1.5, 6.0, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 uTint; uniform float uT; varying vec2 vU; varying float vA; ${NOISE} void main(){ float d = length(vU - 0.5) * 2.0; float a = n(vU * 3.0 + uT * 0.12) * 0.6 + n(vU * 7.0 - uT * 0.1) * 0.4; gl_FragColor = vec4(vec3(0.21, 0.185, 0.17) * (uTint + 0.12), smoothstep(1.0, 0.15, d + (a - 0.5) * 0.8) * vA * 0.5); }` })
    return [[quads(FIRES.flatMap(([x, y, z, k], i) => [[x, y, z, 1.5 * k, 1.7 * k, i * 0.37], [x + 0.4 * k, y, z + 0.25, 1 * k, 1.1 * k, i * 0.37 + 0.5], [x - 0.45 * k, y, z + 0.15, 0.9 * k, 0.95 * k, i * 0.37 + 0.8]])), flame, uT], [quads(FIRES.filter((f) => f[3] > 0.8).flatMap(([x, y, z, k], i) => Array.from({ length: 6 }, (_, j) => [x, y, z, 2.6 * k, 10 * k, (j / 6 + i * 0.13) % 1]))), smoke]]
  }, [])
  useFrame((_, dt) => { if (!still) mats[0][2].value += Math.min(dt, 0.1) })
  return <><mesh geometry={mats[1][0]} material={mats[1][1]} frustumCulled={false} renderOrder={5} /><mesh geometry={mats[0][0]} material={mats[0][1]} frustumCulled={false} renderOrder={6} /></>
}
