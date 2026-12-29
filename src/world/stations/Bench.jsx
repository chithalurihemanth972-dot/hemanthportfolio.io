import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BENCH } from '../places.js'
import { live } from '../../live.js'
import { canvasTexture } from '../build/textures.js'
import { rng } from '../build/rng.js'
import { DARK, ease, Fixed, FONT, Glow, HALF, RED, Screen, STEEL, std } from './gear.jsx'

// The six smaller builds as working machines on the bench. While a page is open its toy drives the machine (live.toy);
// otherwise each one idles by itself. x is to the right and z towards whoever stands in front of the bench.
const toy = (id) => (live.toy?.id === id ? live.toy : null)

const LOOP = Array.from({ length: 80 }, (_, i) => { const a = (i / 79) * Math.PI * 2; return [0.5 + Math.cos(a) * 0.36, 0.5 + Math.sin(a) * 0.3 + Math.sin(a * 2) * 0.07] })
function Line() {
  const car = useRef(), wheels = useRef()
  const draw = (c, w, h) => { const q = toy('line-follower'), pts = q?.pts?.length > 1 ? q.pts : LOOP; c.fillStyle = '#cfc7b2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a89f8a'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo((i * w) / 8, 0); c.lineTo((i * w) / 8, h); c.stroke() } c.strokeStyle = '#14110e'; c.lineWidth = 13; c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (const [x, y] of pts) c.lineTo(x * w, y * h); c.stroke() }
  useFrame(({ clock }) => {
    const q = toy('line-follower'), t = clock.elapsedTime * 0.7; let x, y, a
    if (q) ({ x, y, a } = q); else { const i = ((t * 12) % 79) | 0, f = (t * 12) % 1, p = LOOP[i], n = LOOP[i + 1]; x = p[0] + (n[0] - p[0]) * f; y = p[1] + (n[1] - p[1]) * f; a = Math.atan2((n[1] - p[1]) * 0.6, n[0] - p[0]) }
    car.current.position.set((x - 0.5) * 0.76, 0, (y - 0.5) * 0.48); car.current.rotation.y = -a; for (const w of wheels.current.children) w.rotation.y -= 0.12
  })
  return (
    <group position={[0, 0.17, 0]} rotation={[0.42, 0, 0]}>
      <Fixed make={(k) => { k.box('paint', 0.8, 0.03, 0.52, 0, -0.032, 0, { c: '#6b5138' }); for (const x of [-0.34, 0.34]) k.box('steel', 0.03, 0.2, 0.03, x, -0.23, -0.2, { c: '#5d5b55' }) }} />
      <Screen size={[0.76, 0.48]} px={[512, 324]} draw={draw} fps={8} position={[0, 0.001, 0]} rotation={[-HALF, 0, 0]} glow={0.5} />
      <group ref={car} scale={0.85}>
        <Fixed make={(k) => { k.box('paint', 0.17, 0.012, 0.11, 0, 0.03, 0, { c: '#a3202c' }); k.box('paint', 0.06, 0.03, 0.07, -0.04, 0.042, 0, { c: '#1b1a18' }); k.box('paint', 0.05, 0.012, 0.045, 0.03, 0.042, 0, { c: '#24516a' }); k.box('paint', 0.02, 0.012, 0.12, 0.09, 0.02, 0, { c: '#1f5a3c' }); for (let i = 0; i < 3; i++) k.rod('paint', [0, 0.07, -0.01 + i * 0.01], [0.085, 0.034, -0.03 + i * 0.03], 0.003, { c: ['#d8a03c', '#24516a', '#d8d0bc'][i], sides: 4 }) }} />
        <group ref={wheels}>{[-1, 1].map((s) => <mesh key={s} material={DARK} position={[-0.03, 0.032, s * 0.068]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.032, 0.032, 0.022, 16]} /></mesh>)}</group>
        {[-0.03, 0, 0.03].map((z) => <mesh key={z} position={[0.101, 0.026, z]}><sphereGeometry args={[0.006, 8, 6]} /><meshBasicMaterial color="#ff8a4a" fog={false} /></mesh>)}
      </group>
    </group>
  )
}

const SKIN = ['#d9a06f', '#a86c45', '#8fa081', '#bd8155']
function Face() {
  const siren = useRef(), glow = useRef(), eye = useRef()
  const draw = (c, w, h, t) => {
    const q = toy('face-security'), i = q?.hit ?? ((t / 2.5) | 0) % 4, bad = i === 2, seen = q ? q.hit != null : true; c.fillStyle = bad && seen ? '#4a1016' : '#14201f'; c.fillRect(0, 0, w, h)
    if (!seen) { c.fillStyle = '#9fb5b0'; c.font = `700 26px ${FONT}`; c.textAlign = 'center'; c.fillText('Waiting at the door', w / 2, h / 2 + 8); return }
    c.fillStyle = '#2f3a36'; c.beginPath(); c.ellipse(w / 2, h + 6, 92, 62, 0, 0, 7); c.fill(); c.fillStyle = SKIN[i]; c.beginPath(); c.ellipse(w / 2, h * 0.47, 46, 60, 0, 0, 7); c.fill(); c.fillStyle = '#1b1614'; c.beginPath(); c.ellipse(w / 2, h * 0.25, 47, 28, 0, 0, 7); c.fill()
    c.fillStyle = bad ? '#ffe08a' : '#15110f'; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2 + s * 18, h * 0.46, 6, 0, 7); c.fill() } c.fillRect(w / 2 - 14, h * 0.63, 28, bad ? 12 : 4)
    c.strokeStyle = bad ? '#ff5a4a' : '#a9e08a'; c.lineWidth = 5; c.strokeRect(w / 2 - 66, h * 0.1, 132, h * 0.68); c.fillStyle = c.strokeStyle; c.font = `800 25px ${FONT}`; c.textAlign = 'center'; c.fillText(bad ? 'Unknown' : 'Registered', w / 2, h - 12)
  }
  useFrame(({ clock }) => { const q = toy('face-security'), t = clock.elapsedTime, bad = q ? q.hit === 2 : ((t / 2.5) | 0) % 4 === 2, k = bad ? 0.55 + 0.45 * Math.sin(t * 5) : 0.06; siren.current.color.setRGB(0.25 + k * 1.3, 0.03 + k * 0.1, 0.03); glow.current.visible = bad; glow.current.scale.setScalar(0.35 + k * 0.4); eye.current.rotation.y = Math.sin(t * 0.7) * 0.35 })
  return (
    <>
      <Fixed make={(k) => { k.box('paint', 0.44, 0.36, 0.09, 0.12, 0.06, -0.08, { c: '#3c423b' }); k.box('paint', 0.2, 0.06, 0.18, 0.12, 0, -0.06, { c: '#2b2f2a' }); for (const a of [0.3, 2.4, 4.5]) k.rod('steel', [-0.23 + Math.sin(a) * 0.1, 0, 0.06 + Math.cos(a) * 0.1], [-0.23, 0.3, 0.06], 0.009, { c: '#35322d', sides: 6 }); k.rod('paint', [0.12, 0.42, -0.08], [0.12, 0.445, -0.08], 0.045, { c: '#1b1a18', sides: 18 }) }} />
      <Screen size={[0.39, 0.3]} px={[320, 246]} draw={draw} fps={6} position={[0.12, 0.24, -0.033]} />
      <group ref={eye} position={[-0.23, 0.34, 0.06]}><mesh material={DARK} castShadow><boxGeometry args={[0.1, 0.09, 0.16]} /></mesh><mesh material={STEEL} position={[0, 0, 0.1]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.036, 0.034, 0.06, 18]} /></mesh><mesh position={[0, 0, 0.131]}><circleGeometry args={[0.026, 16]} /><meshBasicMaterial color="#3a6f86" fog={false} /></mesh></group>
      <mesh position={[0.12, 0.475, -0.08]}><sphereGeometry args={[0.038, 18, 12, 0, 6.3, 0, 1.6]} /><meshBasicMaterial ref={siren} fog={false} /></mesh><group ref={glow} position={[0.12, 0.5, -0.02]}><Glow color="#ff3a30" /></group>
    </>
  )
}

const LINES = ['A. Sample Person', '4821 7730 1906', '12 Example Road']
function Reader() {
  const bar = useRef(), card = useMemo(() => canvasTexture(256, 160, (c) => { c.fillStyle = '#b9b09a'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#857b67'; c.fillRect(16, 34, 66, 86); c.fillStyle = '#26211b'; c.font = `700 18px ${FONT}`; LINES.forEach((t, i) => c.fillText(t, 96, 52 + i * 32)) }), [])
  const draw = (c, w, h, t) => { const q = toy('ocr-pipeline'), n = q ? q.n : ((t / 2.2) | 0) % 3; c.fillStyle = '#141311'; c.fillRect(0, 0, w, h); c.font = `800 28px ${FONT}`; LINES.forEach((s, i) => { const y = 24 + i * 58; c.fillStyle = n ? '#8b8b8b' : '#b9b09a'; c.fillRect(20, y, w - 40, 42); c.fillStyle = '#1b1814'; if (n < 2) c.fillText(s, 32, y + 31); else { c.fillStyle = '#141311'; c.fillRect(20, y, w - 40, 42); c.fillStyle = '#ffb25c'; c.fillText(s, 32, y + 31) } if (n < 2) { c.strokeStyle = '#e0394f'; c.lineWidth = 4; c.strokeRect(20, y, w - 40, 42) } }) }
  useFrame(({ clock }) => { bar.current.position.x = -0.18 + (0.5 + 0.5 * Math.sin(clock.elapsedTime * 1.4)) * 0.3 })
  return (
    <>
      <Fixed make={(k) => { k.box('paint', 0.4, 0.09, 0.34, -0.03, 0, 0.1, { c: '#8d8876' }); k.box('paint', 0.36, 0.006, 0.28, -0.03, 0.09, 0.1, { c: '#1b1d1e' }); k.box('paint', 0.5, 0.33, 0.06, 0, 0.13, -0.14, { c: '#8d8876' }); k.box('paint', 0.1, 0.14, 0.08, 0, 0, -0.14, { c: '#6f6b5c' }); k.box('steel', 0.02, 0.02, 0.3, -0.21, 0.095, 0.1, { c: '#5d5b55' }) }} />
      <mesh position={[-0.03, 0.099, 0.1]} rotation={[-HALF, 0, 0]}><planeGeometry args={[0.3, 0.1875]} /><meshStandardMaterial map={card} roughness={0.8} /></mesh>
      <mesh ref={bar} position={[0, 0.112, 0.1]}><boxGeometry args={[0.01, 0.012, 0.28]} /><meshBasicMaterial color="#ff8a5a" fog={false} /></mesh>
      <Screen size={[0.45, 0.28]} px={[320, 200]} draw={draw} fps={4} position={[0, 0.295, -0.108]} />
    </>
  )
}

function Tickets() {
  const r = useMemo(() => rng(12), [])
  const draw = (c, w, h) => { const list = toy('priorix')?.list || ['Clinic has no power', 'Gate camera offline', 'Radio crackles', 'Printer is slow']; c.fillStyle = '#171412'; c.fillRect(0, 0, w, h); c.font = `700 26px ${FONT}`; if (!list.length) { c.fillStyle = '#a9e08a'; c.textAlign = 'center'; c.font = `800 38px ${FONT}`; c.fillText('Queue clear', w / 2, h / 2 + 12); return } list.slice(0, 4).forEach((t, i) => { c.fillStyle = '#3a322b'; c.fillRect(14, 14 + i * 54, w - 28, 44); c.fillStyle = '#f0e6d4'; c.fillText(t, 28, 45 + i * 54) }) }
  return (
    <>
      <Fixed make={(k) => { k.box('paint', 0.56, 0.4, 0.07, 0, 0.1, -0.12, { c: '#4b4d42' }); k.box('paint', 0.3, 0.1, 0.16, 0, 0, -0.1, { c: '#33342d' }); k.box('paint', 0.22, 0.13, 0.18, 0.2, 0, 0.14, { c: '#6f6b5c' }); k.box('paint', 0.15, 0.004, 0.14, 0.2, 0.125, 0.22, { c: '#cfc3a4', r: [0.35, 0, 0] }); k.rod('steel', [-0.2, 0, 0.16], [-0.2, 0.16, 0.16], 0.005, { c: '#b5b1a6', sides: 6 }); k.rod('steel', [-0.2, 0, 0.16], [-0.2, 0.012, 0.16], 0.05, { c: '#5d5b55', sides: 18 }); for (let i = 0; i < 6; i++) k.box('cloth', 0.13, 0.003, 0.09, -0.2, 0.02 + i * 0.013, 0.16, { c: ['#cfc3a4', '#b58a4a', '#a3503c'][i % 3], r: [0, r() * 2.4, 0] }) }} />
      <Screen size={[0.5, 0.335]} px={[340, 228]} draw={draw} fps={4} position={[0, 0.3, -0.083]} />
    </>
  )
}

function Fire() {
  const flames = useRef(), spray = useRef(), nozzle = useRef(), lamps = useRef()
  const map = useMemo(() => canvasTexture(64, 128, (c) => { for (const [k, a] of [[1, '#c22a1a'], [0.68, '#ff7a2c'], [0.36, '#ffe2a0']]) { const w = 30 * k, h = 118 * (0.45 + k * 0.55); c.fillStyle = a; c.beginPath(); c.moveTo(32 - w * 0.5, 126); c.quadraticCurveTo(32 - w * 1.15, 126 - h * 0.42, 32, 126 - h); c.quadraticCurveTo(32 + w * 1.15, 126 - h * 0.42, 32 + w * 0.5, 126); c.fill() } }), [])
  const drops = useMemo(() => { const g = new THREE.BufferGeometry(), r = rng(8), p = []; for (let i = 0; i < 70; i++) { const y = r(); p.push((r() - 0.5) * 0.16 * y, -y * 0.34, (r() - 0.5) * 0.12 * y) } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g }, [])
  useFrame(({ clock }, dt) => {
    const q = toy('agnirakshak'), t = clock.elapsedTime, cyc = (t % 9) / 9, idle = [0, 1, 2].map((i) => (cyc < 0.55 ? Math.min(1, cyc * 3) : Math.min(1, Math.max(0, 1 - (cyc - 0.55) * 9 + i * 0.9))))
    const at = q ? q.at : cyc > 0.55 && cyc < 0.92 ? (cyc - 0.55) / 0.37 : null; let hot = 0
    flames.current.children.forEach((m, i) => { const f = q ? q.fires[i] : { x: 0.22 + i * 0.28, h: idle[i] || 0 }, u = m.userData; u.h = ease(u.h || 0, f ? f.h : 0, 8, dt); if (f) m.position.x = (f.x - 0.5) * 0.44 - 0.06; m.visible = u.h > 0.04; m.scale.set(0.16 * u.h, 0.27 * u.h * (0.9 + Math.sin(t * 11 + i * 2) * 0.1), 1); m.position.y = 0.05 + m.scale.y / 2; hot = Math.max(hot, u.h) })
    nozzle.current.position.x = ease(nozzle.current.position.x, ((at ?? 0.5) - 0.5) * 0.44 - 0.06, 9, dt); spray.current.visible = at != null; spray.current.position.y = -0.035 - ((t * 1.7) % 1) * 0.03; lamps.current.children.forEach((l, i) => l.material.color.set(i < 2 ? (hot > 0.1 ? '#ff4a3a' : '#3a0f0c') : hot > 0.1 ? '#17331c' : '#8dff9a'))
  })
  return (
    <>
      <Fixed make={(k) => { k.box('steel', 0.54, 0.05, 0.26, -0.06, 0, 0.06, { c: '#4a4743' }); k.box('paint', 0.5, 0.01, 0.22, -0.06, 0.046, 0.06, { c: '#14110f' }); for (const x of [-0.33, 0.21]) k.box('steel', 0.022, 0.46, 0.022, x, 0, 0.06, { c: '#7f7b70' }); k.box('steel', 0.56, 0.022, 0.022, -0.06, 0.45, 0.06, { c: '#7f7b70' }); k.rod('paint', [0.3, 0, 0.02], [0.3, 0.36, 0.02], 0.055, { c: '#a3202c', sides: 22 }); k.rod('steel', [0.3, 0.36, 0.02], [0.3, 0.42, 0.02], 0.02, { c: '#2b2925', sides: 10 }); k.rod('paint', [0.3, 0.41, 0.02], [0.18, 0.46, 0.06], 0.009, { c: '#1b1a18', sides: 8 }); k.box('paint', 0.3, 0.2, 0.08, -0.1, 0, -0.16, { c: '#5b6158' }); k.box('paint', 0.24, 0.1, 0.08, -0.1, 0.2, -0.16, { c: '#5b6158' }) }} />
      <group ref={flames}>{[0, 1, 2, 3].map((i) => <sprite key={i} position={[0, 0.1, 0.08]}><spriteMaterial map={map} transparent depthWrite={false} fog={false} /></sprite>)}</group>
      <group ref={nozzle} position={[-0.06, 0.44, 0.06]}><mesh material={STEEL} position={[0, -0.02, 0]}><cylinderGeometry args={[0.014, 0.03, 0.05, 14]} /></mesh><points ref={spray} geometry={drops}><pointsMaterial color="#cfeeff" size={0.011} transparent opacity={0.85} depthWrite={false} fog={false} /></points></group>
      <group ref={lamps}>{[0, 1, 2, 3].map((i) => <mesh key={i} position={[-0.18 + i * 0.053, 0.25, -0.117]}><sphereGeometry args={[0.012, 10, 8]} /><meshBasicMaterial fog={false} /></mesh>)}</group>
    </>
  )
}

const ROWS = Array.from({ length: 15 }, (_, i) => ({ x: -0.28 + (i % 5) * 0.14, z: -0.08 + ((i / 5) | 0) * 0.14, weed: [1, 4, 7, 10, 13].includes(i) }))
function Field() {
  const plants = useRef(), eye = useRef(), ray = useRef(), leaf = useMemo(() => std({ color: '#4f8a3a', roughness: 0.8, side: THREE.DoubleSide }), []), bad = useMemo(() => std({ color: '#9a8a34', roughness: 0.85, side: THREE.DoubleSide }), [])
  useFrame(({ clock }, dt) => { const q = toy('weed-detection'), t = clock.elapsedTime, x = Math.sin(t * 0.6) * 0.28; eye.current.position.x = x; ray.current.opacity = 0.16 + 0.05 * Math.sin(t * 7); plants.current.children.forEach((g, i) => { const u = g.userData, gone = q?.seen.includes(i) && ROWS[i].weed; u.k = ease(u.k ?? 1, gone ? 0 : 1, 6, dt); g.visible = u.k > 0.02; g.scale.setScalar(u.k); g.position.y = 0.13 + (1 - u.k) * 0.12; g.rotation.z = Math.sin(t * 1.3 + i) * 0.04 }) })
  return (
    <>
      <Fixed make={(k) => { k.box('paint', 0.76, 0.12, 0.46, 0, 0, 0.06, { c: '#6b5138' }); k.box('cloth', 0.71, 0.012, 0.41, 0, 0.118, 0.06, { c: '#38281d' }); const r = rng(6); for (let i = 0; i < 60; i++) k.box('cloth', 0.02, 0.014, 0.02, r.range(-0.33, 0.33), 0.125, r.range(-0.12, 0.24), { c: '#4a3626', r: [r() * 2, r() * 3, 0] }); for (const x of [-0.37, 0.37]) k.box('steel', 0.022, 0.5, 0.022, x, 0, -0.16, { c: '#7f7b70' }); k.box('steel', 0.76, 0.026, 0.026, 0, 0.49, -0.16, { c: '#7f7b70' }) }} />
      <group ref={plants}>{ROWS.map((p, i) => <group key={i} position={[p.x, 0.13, p.z]}>{(p.weed ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3]).map((k) => <mesh key={k} material={p.weed ? bad : leaf} rotation={[0, k * (p.weed ? 1.05 : 1.57) + i, p.weed ? 0.5 : 0.85]}><coneGeometry args={p.weed ? [0.011, 0.19, 4] : [0.03, 0.12, 4]} /></mesh>)}</group>)}</group>
      <group ref={eye} position={[0, 0.46, -0.13]}><mesh material={DARK}><boxGeometry args={[0.08, 0.06, 0.08]} /></mesh><mesh material={RED} position={[0, 0.036, 0]}><boxGeometry args={[0.05, 0.012, 0.05]} /></mesh><mesh position={[0, -0.18, 0.13]} rotation={[-0.62, 0, 0]}><coneGeometry args={[0.13, 0.36, 4, 1, true]} /><meshBasicMaterial ref={ray} color="#8dff9a" transparent depthWrite={false} side={THREE.DoubleSide} fog={false} /></mesh></group>
    </>
  )
}

const MACHINE = { 'line-follower': Line, 'face-security': Face, 'ocr-pipeline': Reader, priorix: Tickets, agnirakshak: Fire, 'weed-detection': Field }
export default function Bench({ position = [0, 0, 0] }) {
  return <group position={position}>{BENCH.map(({ m, z }) => { const M = MACHINE[m.id]; return M && <group key={m.id} position={[-5.66, 0.93, z]} rotation={[0, HALF, 0]}><M /></group> })}</group>
}
