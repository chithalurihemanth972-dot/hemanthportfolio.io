import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FILE_AT, FRAMES } from '../places.js'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { canvasTexture } from '../build/textures.js'
import { rng } from '../build/rng.js'
import { achievements, education, hackfusion, person } from '../../data/portfolio.js'

// Hemanth's hideout, the room behind "About me": a wall of proof, a radio, what was won, and a generator.
// Everything written here comes from portfolio.js.
const FONT = '"Overpass Variable", sans-serif', STENCIL = '"Big Shoulders Stencil Variable", sans-serif', WALL = -7.24
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o })
const wrap = (c, text, x, y, w, lh) => { let line = ''; for (const word of text.split(' ')) { if (line && c.measureText(line + word).width > w) { c.fillText(line, x, y); y += lh; line = '' } line += word + ' ' } c.fillText(line, x, y); return y + lh }
const aged = (c, w, h, seed, tint) => { const r = rng(seed); c.fillStyle = tint; c.fillRect(0, 0, w, h); for (let k = 0; k < 46; k++) { c.fillStyle = `rgba(90,66,40,${r() * 0.07})`; c.beginPath(); c.arc(r() * w, r() * h, r() * 80, 0, 7); c.fill() } }
// A drawing with a photograph in it: drawn at once, then again when the picture has arrived.
const withPhoto = (w, h, src, draw) => { const t = canvasTexture(w, h, (c) => draw(c, null)), i = new Image(); i.onload = () => { draw(t.image.getContext('2d', { willReadFrequently: true }), i); t.needsUpdate = true }; i.src = src; return t }

// The builds on the wall: id, place, tilt, what is written under the picture.
const CARDS = [
  ['clinexus', -1.52, 2.62, 0.05, 'CLINEXUS', '2nd prize, EPOCH ZERO'], ['shieldcv', -1.8, 1.86, -0.04, 'ShieldCV', 'Can this model be trusted?'], ['secureverify', -1.42, 1.13, 0.03, 'SecureVerify', '3rd prize, LaunchpadX'],
  ['agnirakshak', 1.5, 2.6, -0.05, 'AgniRakshak', '3rd prize, Charge'], ['line-follower', 1.8, 1.84, 0.04, 'Line follower', '3rd prize, RoboAuto'], ['face-security', 1.44, 1.12, -0.03, 'Face detection', 'First-year project'],
]
function Wall() {
  const cards = useRef(), b = FILE_AT.background[0]
  const { file, list, strings } = useMemo(() => ({
    file: withPhoto(640, 860, '/cards/hemanth.webp', (c, photo) => {
      aged(c, 640, 860, 61, '#b9ae95'); c.fillStyle = '#2a251e'; c.fillRect(40, 44, 250, 300); if (photo) c.drawImage(photo, 46, 50, 238, 288)
      c.font = `900 76px ${STENCIL}`; wrap(c, person.name, 318, 112, 300, 72); c.fillStyle = '#8c3529'; c.fillRect(320, 232, 120, 9)
      c.fillStyle = '#3a342a'; c.font = `700 30px ${FONT}`; wrap(c, person.role, 320, 284, 290, 38)
      const row = (k, t, y) => { c.fillStyle = '#8c3529'; c.font = `800 26px ${FONT}`; c.fillText(k, 44, y); c.fillStyle = '#2a251e'; c.font = `700 32px ${FONT}`; return wrap(c, t, 44, y + 40, 560, 40) + 22 }
      row('Looking for', person.openTo.replace('Open to ', '').replace('.', ''), row('Studies', `${education[0].title}, ${education[0].org}`, row('Base', person.place, 402)))
    }),
    list: CARDS.map(([id, , , , name, line], i) => withPhoto(384, 372, `/cards/${id}.webp`, (c, photo) => { aged(c, 384, 372, 70 + i, '#a89f8c'); c.fillStyle = '#1b1916'; c.fillRect(18, 18, 348, 232); if (photo) c.drawImage(photo, 18, 18, 348, 232); c.fillStyle = '#2a251e'; c.font = `900 46px ${STENCIL}`; c.fillText(name, 22, 300); c.font = `700 25px ${FONT}`; c.fillText(line, 22, 340) })),
    strings: CARDS.map(([, x, y]) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 2.72, 0.07), new THREE.Vector3(x * 0.5, (2.72 + y + 0.3) / 2 - 0.1, 0.1), new THREE.Vector3(x, y + 0.31, 0.06)), 20, 0.0075, 5)),
  }), [])
  const red = useMemo(() => std({ color: '#b3202c', roughness: 0.8, emissive: '#5a0a10', emissiveIntensity: 0.35 }), []), pin = useMemo(() => std({ color: '#b3202c', roughness: 0.3 }), [])
  useFrame((_, dt) => cards.current.children.forEach((g, i) => { const on = live.card === CARDS[i][0], k = (g.userData.k = (g.userData.k || 0) + ((on ? 1 : 0) - (g.userData.k || 0)) * Math.min(1, dt * 9)); g.position.z = 0.02 + k * 0.16; g.scale.setScalar(1 + k * 0.16); g.children[0].material.emissiveIntensity = 0.07 + k * 0.4 }))
  return (
    <group name="proof" position={[b, 0, WALL]}>
      <mesh position={[0, 1.88, 0.03]} rotation={[0, 0, -0.012]} castShadow><planeGeometry args={[1.32, 1.774]} /><meshStandardMaterial map={file} roughness={0.95} emissive="#ffffff" emissiveMap={file} emissiveIntensity={0.08} /></mesh>
      <mesh material={pin} position={[0, 2.72, 0.06]}><sphereGeometry args={[0.032, 12, 10]} /></mesh>
      <group ref={cards}>{CARDS.map(([id, x, y, tilt], i) => (
        <group key={id} position={[x, y, 0.02]} rotation={[0, 0, tilt]}>
          <mesh><planeGeometry args={[0.72, 0.6975]} /><meshStandardMaterial map={list[i]} roughness={0.8} emissive="#ffffff" emissiveMap={list[i]} emissiveIntensity={0.07} /></mesh>
          <mesh material={pin} position={[0, 0.31, 0.03]}><sphereGeometry args={[0.024, 10, 8]} /></mesh>
        </group>))}</group>
      {strings.map((g, i) => <mesh key={i} geometry={g} material={red} />)}
    </group>
  )
}

// The radio on the desk. Its needle follows the dial on the page, and its window brightens when a voice comes through.
function Radio() {
  const needle = useRef(), reels = useRef(), glass = useRef(), lamp = useRef(), [x] = FILE_AT.experience
  const m = useMemo(() => ({ body: std({ color: '#48503f', roughness: 0.55, metalness: 0.35 }), dark: std({ color: '#191816', roughness: 0.7 }), brass: std({ color: '#b08a4a', roughness: 0.35, metalness: 0.8 }), pale: std({ color: '#77726a', roughness: 0.45, metalness: 0.5 }), case: std({ color: '#6d5a45', roughness: 0.8 }) }), [])
  const scale = useMemo(() => canvasTexture(512, 128, (c) => { c.fillStyle = '#f2c987'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#3a2410'; for (let i = 0; i <= 40; i++) c.fillRect(24 + i * 11.6, 40, 2.5, i % 5 ? 20 : 40); c.font = `800 26px ${FONT}`; c.textAlign = 'center'; for (let i = 0; i <= 8; i++) c.fillText(String(88 + i * 2), 25 + i * 58, 112) }), [])
  useFrame((_, dt) => {
    const on = live.dial != null, d = on ? live.dial : 34, c = on ? live.clear : 0.25
    needle.current.position.x += (-0.25 + d * 0.005 - needle.current.position.x) * Math.min(1, dt * 12); glass.current.color.setScalar(0.3 + c * 0.75); lamp.current.color.set(c > 0.95 ? '#8dff9a' : '#5a1410'); for (const r of reels.current.children) r.rotation.z -= dt * (on ? 0.5 + c * 2.2 : 0.25)
  })
  return (
    <group position={[x, 0.92, -6.72]}>
      <group position={[-0.32, 0, 0]} rotation={[0, 0.1, 0]}>
        <mesh material={m.body} position={[0, 0.25, 0]} castShadow><boxGeometry args={[0.98, 0.5, 0.36]} /></mesh>
        <mesh material={m.dark} position={[0, 0.25, 0.182]}><boxGeometry args={[0.92, 0.44, 0.01]} /></mesh>
        <mesh position={[0.14, 0.34, 0.19]}><planeGeometry args={[0.58, 0.145]} /><meshBasicMaterial ref={glass} map={scale} fog={false} /></mesh>
        <group position={[0.14, 0.34, 0]}><mesh ref={needle} position={[0, 0, 0.196]}><boxGeometry args={[0.007, 0.145, 0.004]} /><meshBasicMaterial color="#d3202c" /></mesh></group>
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} material={m.pale} position={[-0.31, 0.1 + i * 0.036, 0.19]}><boxGeometry args={[0.24, 0.011, 0.01]} /></mesh>)}
        {[[-0.08, 0.05], [0.12, 0.036], [0.36, 0.062]].map(([a, r]) => <mesh key={a} material={m.brass} position={[a, 0.14, 0.205]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[r, r * 1.1, 0.04, 24]} /></mesh>)}
        <mesh position={[0.24, 0.15, 0.192]}><sphereGeometry args={[0.014, 10, 8]} /><meshBasicMaterial ref={lamp} fog={false} /></mesh>
        <mesh material={m.pale} position={[0.4, 0.98, -0.1]} rotation={[0, 0, -0.22]}><cylinderGeometry args={[0.004, 0.008, 1, 6]} /></mesh>
        <mesh material={m.pale} position={[0, 0.53, 0]}><torusGeometry args={[0.16, 0.013, 8, 20, Math.PI]} /></mesh>
      </group>
      <group position={[0.68, 0, 0.02]} rotation={[-0.32, -0.18, 0]}>
        <mesh material={m.case} position={[0, 0.2, -0.04]} castShadow><boxGeometry args={[0.66, 0.42, 0.12]} /></mesh><mesh material={m.dark} position={[0, 0.2, 0.022]}><boxGeometry args={[0.62, 0.38, 0.01]} /></mesh>
        <group ref={reels}>{[-1, 1].map((s) => <group key={s} position={[s * 0.15, 0.25, 0.034]}><mesh material={m.pale} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.012, 36]} /></mesh>{[0, 1, 2].map((k) => <mesh key={k} material={m.dark} position={[Math.cos(k * 2.094) * 0.073, Math.sin(k * 2.094) * 0.073, 0.0075]}><circleGeometry args={[0.036, 20]} /></mesh>)}<mesh material={m.brass} position={[0, 0, 0.008]}><circleGeometry args={[0.022, 16]} /></mesh></group>)}</group>
        {[-2, -1, 0, 1, 2].map((k) => <mesh key={k} material={k ? m.pale : pinRed} position={[k * 0.07, 0.055, 0.035]}><boxGeometry args={[0.05, 0.03, 0.03]} /></mesh>)}
      </group>
      <mesh material={m.dark} position={[0.16, 0.012, 0.26]}><cylinderGeometry args={[0.07, 0.08, 0.024, 20]} /></mesh><mesh material={m.pale} position={[0.16, 0.13, 0.26]}><cylinderGeometry args={[0.008, 0.008, 0.22, 8]} /></mesh><mesh material={m.dark} position={[0.16, 0.26, 0.27]} rotation={[0.5, 0, 0]}><capsuleGeometry args={[0.032, 0.07, 6, 14]} /></mesh>
    </group>
  )
}
const HALF = Math.PI / 2, pinRed = std({ color: '#b3202c' })

// What was won, on a rail: a medal for a prize, a badge for the rest. The one picked on the page swings forward.
const METAL = { silver: ['#aeb4b8', '#2c4358'], bronze: ['#96592e', '#5e1c1a'], badge: ['#a8a08e', '#2f3a2f'] }
function Rail() {
  const row = useRef(), [x] = FILE_AT.achievements
  const items = useMemo(() => achievements.map((a) => {
    const { kind, mark, tag } = a, [metal, cloth] = METAL[kind], face = canvasTexture(256, 256, (c) => {
      c.fillStyle = metal; c.fillRect(0, 0, 256, 256); c.fillStyle = c.strokeStyle = kind === 'badge' ? '#2a251e' : '#1c120a'; c.textAlign = 'center'
      if (kind === 'badge') { c.fillStyle = '#3c4a3c'; c.fillRect(0, 0, 256, 62); c.fillStyle = '#2a251e'; c.font = `900 50px ${STENCIL}`; c.fillText(mark, 128, 142); c.font = `700 32px ${FONT}`; c.fillText(tag, 128, 196) }
      else { c.lineWidth = 7; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.font = `900 ${mark.length > 3 ? 66 : 92}px ${STENCIL}`; c.fillText(mark, 128, mark.length > 3 ? 128 : 142); c.font = `800 30px ${FONT}`; c.fillText(tag, 128, 184) }
    })
    return { kind, face: std(kind === 'badge' ? { map: face, emissiveMap: face, color: '#8a8a8a', roughness: 0.8 } : { map: face, emissiveMap: face, color: '#8a8a8a', metalness: 0.2, roughness: 0.62 }), edge: std({ color: metal, metalness: kind === 'badge' ? 0 : 0.7, roughness: 0.35 }), cloth: std({ color: cloth, roughness: 0.9, side: THREE.DoubleSide }) }
  }), [])
  const nail = useMemo(() => std({ color: '#8a8378', metalness: 0.7, roughness: 0.4 }), [])
  useFrame(({ clock }, dt) => row.current.children.forEach((g, i) => { const on = live.medal === i, u = g.userData; if (on && !u.on) u.kick = 1; u.on = on; u.kick = (u.kick || 0) * Math.exp(-dt * 1.5); u.k = (u.k || 0) + ((on ? 1 : 0) - (u.k || 0)) * Math.min(1, dt * 7); g.position.z = 0.1 + u.k * 0.3; g.scale.setScalar(1 + u.k * 0.22); g.rotation.z = Math.sin(clock.elapsedTime * 5) * u.kick * 0.22 + Math.sin(clock.elapsedTime * 0.8 + i) * 0.012; const f = items[i].face; f.emissive.setScalar(u.k * 0.25) }))
  return (
    <group position={[x, 2.46, WALL]}>
      <group ref={row}>{items.map((m, i) => (
        <group key={i} position={[-1.17 + i * 0.39, i % 2 ? 0.02 : 0, 0.1]}>
          <mesh material={nail} position={[0, 0.02, -0.03]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 0.09, 8]} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} material={m.cloth} position={[s * 0.035, -0.24, s * 0.004]} rotation={[0, 0, s * 0.145]}><planeGeometry args={[0.062, 0.5]} /></mesh>)}
          {m.kind === 'badge' ? <mesh material={m.face} position={[0, -0.63, 0]} castShadow><boxGeometry args={[0.32, 0.32, 0.012]} /></mesh>
            : <mesh material={[m.edge, m.face, m.face]} position={[0, -0.63, 0]} rotation={[HALF, HALF, 0]} castShadow><cylinderGeometry args={[0.17, 0.17, 0.022, 40]} /></mesh>}
        </group>))}</group>
    </group>
  )
}

// HackFusion lasted twelve hours. Its poster hangs over a hand generator, with one bulb for each hour (live.crank, 0 to 12).
const BULBS = Array.from({ length: 12 }, (_, i) => { const k = i / 11; return [1.75 + k * 4.2, 3.5 - Math.abs(Math.sin(k * Math.PI * 3)) * 0.26, -6.85] })
function Generator() {
  const wheel = useRef(), bulbs = useRef(), was = useRef(0), [x] = FILE_AT.hackfusion, dummy = useMemo(() => new THREE.Color(), [])
  const poster = useMemo(() => canvasTexture(512, 700, (c, w, h) => { c.fillStyle = '#191512'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb25c'; c.fillRect(0, 0, w, 16); c.font = `900 124px ${STENCIL}`; c.fillText('Hack', 34, 152); c.fillText('Fusion', 34, 262); c.fillStyle = '#f7ece1'; c.font = `900 210px ${STENCIL}`; c.fillText('12', 34, 484); c.font = `900 74px ${STENCIL}`; c.fillText('hours', 236, 484); c.font = `700 30px ${FONT}`; c.fillText('4 October 2026, online', 36, 560); c.fillText('Software and hardware tracks', 36, 602); c.fillStyle = '#ffb25c'; c.fillText(`${hackfusion.role}: Hemanth`, 36, 652) }), [])
  const m = useMemo(() => ({ red: std({ color: '#7d2b22', roughness: 0.5, metalness: 0.4 }), dark: std({ color: '#22201d', roughness: 0.6, metalness: 0.4 }), steel: std({ color: '#8d8a82', roughness: 0.35, metalness: 0.8 }) }), [])
  const cable = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...BULBS.map(([a, b, c]) => new THREE.Vector3(a, b + 0.09, c)), new THREE.Vector3(6.05, 2.4, -7.1), new THREE.Vector3(5.7, 0.9, -7)]), 90, 0.009, 5), [])
  const glow = useMemo(() => canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,200,120,.9)'); g.addColorStop(0.3, 'rgba(255,160,70,.28)'); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }), [])
  useFrame((_, dt) => {
    const h = live.crank, up = h - was.current; was.current = h; wheel.current.rotation.z -= up > 0 ? dt * 9 : h > 0 && h < 12 ? -dt * 1.5 : 0
    bulbs.current.children.forEach((g, i) => { const k = Math.max(0, Math.min(1, h - i)); g.children[0].material.color.copy(dummy.setRGB(0.03 + k * 1.7, 0.026 + k * 1.1, 0.02 + k * 0.55)); g.children[1].material.opacity = k * 0.85; g.children[1].visible = k > 0.01 })
  })
  return (
    <>
      <mesh position={[x, 2.2, WALL + 0.02]} rotation={[0, 0, 0.018]}><planeGeometry args={[0.98, 1.34]} /><meshStandardMaterial map={poster} roughness={0.7} emissive="#ffffff" emissiveMap={poster} emissiveIntensity={0.16} /></mesh>
      <group position={[x, 0.16, -6.7]}>
        <mesh material={m.red} position={[0, 0.42, 0]} castShadow><boxGeometry args={[0.86, 0.5, 0.5]} /></mesh><mesh material={m.dark} position={[0, 0.72, 0]}><boxGeometry args={[0.6, 0.1, 0.4]} /></mesh>
        {[-0.37, 0.37].map((s) => <mesh key={s} material={m.dark} position={[s, 0.08, 0]}><boxGeometry args={[0.07, 0.17, 0.56]} /></mesh>)}
        {Array.from({ length: 6 }, (_, i) => <mesh key={i} material={m.dark} position={[-0.3 + i * 0.05, 0.42, 0.255]}><boxGeometry args={[0.02, 0.3, 0.012]} /></mesh>)}
        <group ref={wheel} position={[0.2, 0.44, 0.31]}><mesh material={m.steel}><torusGeometry args={[0.17, 0.02, 10, 32]} /></mesh>{[0, 1, 2].map((k) => <mesh key={k} material={m.steel} rotation={[0, 0, k * 1.047]}><boxGeometry args={[0.32, 0.022, 0.016]} /></mesh>)}<mesh material={m.dark} position={[0.17, 0, 0.08]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.022, 0.022, 0.15, 12]} /></mesh></group>
      </group>
      <mesh geometry={cable} material={m.dark} />
      <group ref={bulbs}>{BULBS.map((p, i) => <group key={i} position={p}><mesh><sphereGeometry args={[0.055, 14, 12]} /><meshBasicMaterial fog={false} /></mesh><sprite scale={0.75}><spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent fog={false} /></sprite></group>)}</group>
    </>
  )
}

export default function Hideout() {
  const open = useStore((s) => s.openPanel), over = (on) => () => { document.body.style.cursor = on && !document.pointerLockElement ? 'pointer' : '' }
  // In the walkable city each thing opens its part of the panel.
  const Pick = (id, el) => <group key={id} onClick={(e) => { e.stopPropagation(); const s = useStore.getState(); if (e.delta < 6 && s.entered && !s.map && !document.pointerLockElement) open('about', id) }} onPointerOver={over(true)} onPointerOut={over(false)}>{el}</group>
  return <group position={FRAMES.about.pos} rotation={[0, FRAMES.about.ry, 0]}>{Pick('background', <Wall />)}{Pick('experience', <Radio />)}{Pick('achievements', <Rail />)}{Pick('hackfusion', <Generator />)}</group>
}
