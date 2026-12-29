import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BENCH, FIRES, FRAMES, LAB, TERMINALS } from '../places.js'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { canvasTexture } from '../build/textures.js'
import { rng } from '../build/rng.js'
import { projects } from '../../data/portfolio.js'
import Bench from './Bench.jsx'
import Desk from './Desk.jsx'
import { Hot } from './gear.jsx'

const FONT = '"Overpass Variable", sans-serif', STENCIL = '"Big Shoulders Stencil Variable", sans-serif'
const Frame = ({ id, children }) => <group position={FRAMES[id].pos} rotation={[0, FRAMES[id].ry, 0]}>{children}</group>

function wrap(c, text, x, y, w, lh) {
  let line = ''
  for (const word of text.split(' ')) { if (line && c.measureText(line + word).width > w) { c.fillText(line, x, y); y += lh; line = '' } line += word + ' ' }
  c.fillText(line, x, y)
  return y + lh
}

// SecureVerify's desk: a card under a moving scan bar, with a green and a red status lamp.
function Scanner({ x }) {
  const bar = useRef(), green = useRef(), red = useRef()
  const card = useMemo(() => canvasTexture(256, 160, (c, w, h) => { c.fillStyle = '#d3cab4'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a806b'; c.fillRect(16, 34, 66, 86); c.fillStyle = '#6d6454'; for (const [y, l] of [[40, 130], [62, 100], [84, 116]]) c.fillRect(98, y, l, 9); c.fillRect(98, 118, 138, 13) }), [])
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.45) % 2, k = t < 1 ? t : 2 - t
    bar.current.position.x = -0.11 + k * 0.22
    green.current.color.set(t < 1.3 ? '#8fb573' : '#25301f'); red.current.color.set(t < 1.3 ? '#351511' : '#d0523f')
  })
  return (
    <group position={[x + 0.62, 0.925, -4.42]}>
      <mesh position={[0, 0.012, 0]}><boxGeometry args={[0.32, 0.024, 0.22]} /><meshStandardMaterial color="#23211d" roughness={0.6} /></mesh>
      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.25, 0.156]} /><meshStandardMaterial map={card} roughness={0.7} /></mesh>
      <mesh ref={bar} position={[0, 0.04, 0]}><boxGeometry args={[0.006, 0.006, 0.18]} /><meshBasicMaterial color="#e08a72" toneMapped={false} /></mesh>
      <mesh position={[-0.05, 0.03, 0.125]}><sphereGeometry args={[0.012, 10, 8]} /><meshBasicMaterial ref={green} toneMapped={false} /></mesh>
      <mesh position={[0.05, 0.03, 0.125]}><sphereGeometry args={[0.012, 10, 8]} /><meshBasicMaterial ref={red} toneMapped={false} /></mesh>
    </group>
  )
}

// Light leaking up from the hall below: the one cold thing on a burning street. It turns to the camera and fades close up.
function ColdLight() {
  const mat = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU = uv; vec3 o = modelMatrix[3].xyz, r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); vF = smoothstep(9.0, 24.0, distance(o.xz, cameraPosition.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(o + r * position.x + vec3(0.0, position.y, 0.0), 1.0); }', fragmentShader: 'varying vec2 vU; varying float vF; void main(){ float e = sin(vU.x * 3.1416); gl_FragColor = vec4(vec3(0.16, 0.55, 0.68) * pow(1.0 - vU.y, 1.8) * e * e * 0.6 * vF, 1.0); }' }), [])
  return <><mesh material={mat} position={[0, 7, 1.1]} renderOrder={5}><planeGeometry args={[9, 14]} /></mesh><mesh position={[0, 0.12, 1.1]}><boxGeometry args={[6, 0.05, 0.08]} /><meshBasicMaterial color="#8fe6f7" fog={false} /></mesh></>
}

export function Lab() {
  const live = useStore((s) => s.view === 'world') // on the pages this room is only the ruin that hides the real lab
  const open = useStore((s) => s.openPanel), sub = useStore((s) => (s.panel === 'projects' ? s.sub || projects[0].id : null))
  const screens = useMemo(() => TERMINALS.map(({ p }) => canvasTexture(640, 480, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 430); g.addColorStop(0, '#2b2d29'); g.addColorStop(1, '#0f100e')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    c.fillStyle = '#ece6d6'; c.font = `800 ${p.name.length > 9 ? 92 : 104}px ${STENCIL}`; c.fillText(p.name, 44, 142)
    c.fillStyle = '#b9b19f'; c.font = `500 38px ${FONT}`; wrap(c, p.line, 46, 212, w - 92, 48)
    c.fillStyle = '#a8463a'; c.fillRect(44, 376, 262, 62); c.fillStyle = '#f3eee3'; c.font = `700 32px ${FONT}`; c.fillText('Read the file', 70, 420)
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.500)
  })), [])
  const tags = useMemo(() => BENCH.map(({ m }) => canvasTexture(448, 70, (c, w, h) => { c.fillStyle = '#cfc4a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a251e'; c.font = `700 31px ${FONT}`; c.fillText(m.name, 14, 46, w - 28) })), [])
  return (
    <Frame id="projects">
      {TERMINALS.map(({ p, x }, i) => (
        <Hot key={p.id} onPick={() => open('projects', p.id)} position={[x, 1.4, -4.58]}>
          <mesh><planeGeometry args={[0.84, 0.63]} /><meshBasicMaterial map={screens[i]} color={!live ? '#0c0d0c' : sub && sub !== p.id ? '#777' : '#fff'} toneMapped={false} /></mesh>
          <mesh position={[0, 0, -0.3]} visible={false}><boxGeometry args={[1, 0.85, 0.6]} /></mesh>
        </Hot>
      ))}
      <Scanner x={TERMINALS[2].x} />
      <ColdLight />
      {live && <Bench />}
      {BENCH.map(({ m, z }, i) => (
        <Hot key={m.id} onPick={() => open('projects', m.id)} position={[-5.68, 1.05, z]}>
          <mesh visible={false}><boxGeometry args={[0.8, 0.45, 0.7]} /></mesh>
          <mesh position={[0.47, -0.17, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.7, 0.11]} /><meshStandardMaterial map={tags[i]} roughness={0.9} emissive="#ffffff" emissiveMap={tags[i]} emissiveIntensity={sub === m.id ? 0.5 : 0.12} /></mesh>
        </Hot>
      ))}
      <mesh position={[0, 3.53, -4.4]}><boxGeometry args={[2.8, 0.04, 0.14]} /><meshBasicMaterial color="#dfe4dc" /></mesh>
    </Frame>
  )
}

export function Tower() {
  const powered = useStore((s) => s.panel === 'contact' || s.view === 'page')
  const [on, setOn] = useState(false)
  const beacon = useRef(), glow = useRef(), lamps = useRef(), level = useRef(0)
  const halo = useMemo(() => canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,150,125,1)'); g.addColorStop(0.2, 'rgba(200,60,45,.5)'); g.addColorStop(1, 'rgba(150,30,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }), [])
  useFrame(({ clock, camera }, dt) => {
    const blink = 0.15 + 0.85 * THREE.MathUtils.smoothstep(Math.sin(clock.elapsedTime * 1.6), -0.3, 0.7)
    beacon.current.color.setRGB(1 * blink + 0.15, 0.22 * blink, 0.15 * blink); glow.current.opacity = blink * 0.95
    // On the contact page the lamps climb with what is written; once it is sent they run up the tower.
    const { page, view, panel } = useStore.getState(), writing = view === 'page' && page === 'contact', sent = live.sent && performance.now() - live.sent < 9000
    const want = writing ? (sent ? 1 : Math.min(1, live.msg.trim().length / 40)) : on || (powered && (panel || camera.position.z < -92)) ? 1 : 0; level.current += (want - level.current) * Math.min(1, dt * 2.5)
    lamps.current.children.forEach((l, i) => { l.material.opacity = THREE.MathUtils.clamp(level.current * 7 - i, writing ? 0.12 : 0, 1) * (sent && writing ? 0.35 + 0.65 * Math.max(0, Math.sin(clock.elapsedTime * 5 - i)) : 1) })
  })
  return (
    <>
      <mesh position={[3.5, 53.2, -134]}><sphereGeometry args={[0.32, 12, 10]} /><meshBasicMaterial ref={beacon} fog={false} toneMapped={false} /></mesh>
      <sprite position={[3.5, 53.2, -133]} scale={13}><spriteMaterial ref={glow} map={halo} transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} /></sprite>
      <group ref={lamps}>
        {[4, 11, 18, 25, 32, 40].map((y) => <sprite key={y} position={[3.5, y, -134 + 3.2 * (1 - y / 48) + 0.9]} scale={2.6}><spriteMaterial map={halo} transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} /></sprite>)}
      </group>
      <Frame id="contact">
        <Desk />
        <Hot onPick={() => setOn(!on)} position={[3.4, 0.38, -1.6]}><mesh visible={false}><boxGeometry args={[1.6, 1.1, 1]} /></mesh></Hot>
        <mesh position={[3.4, 0.6, -1.14]}><sphereGeometry args={[0.05, 10, 8]} /><meshBasicMaterial color={on || powered ? '#e8c884' : '#5a2019'} /></mesh>
      </Frame>
    </>
  )
}

// Two real lights serve every room, the hall below and the fires, by moving to the nearest ones. That keeps every shader cheap.
// One that is about to lose its place fades first, so nothing pops.
const place = (id, p) => new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0, 1, 0), FRAMES[id].ry).add(new THREE.Vector3(...FRAMES[id].pos))
const hall = (x, y, z, power, id) => ({ id, hall: true, power, color: new THREE.Color('#cfeeff'), at: new THREE.Vector3(LAB[0] + x, y, LAB[2] + z) })
const charge = () => (live.fit.software?.length || 0) * 1.3 // the battery bank feeds the store's own lamps
const LAMPS = [
  ...[['about', [-4.2, 2.7, -4.9], '#ffc890', 9], ['about', [-0.2, 2.9, -4.4], '#ffc890', 11], ['about', [3.7, 2.6, -5.1], '#ffc48a', 8, () => live.crank * 1.6], ['projects', [0, 3.2, -3.9], '#d3dccf', 24], ['skills', [-1.5, 2.3, -4.9], '#ffc890', 9, charge], ['skills', [1.5, 2.3, -4.9], '#ffc890', 9, charge], ['contact', [0.2, 2.1, 0.2], '#ffb977', 12]].map(([id, p, color, power, bulbs]) => ({ id, power, bulbs, color: new THREE.Color(color), at: place(id, p) })),
  ...FIRES.map(([x, y, z, k], i) => ({ fire: i + 1, power: 34 * k, color: new THREE.Color('#ff7a2a'), at: new THREE.Vector3(x - Math.sign(x) * 0.9, y + 1.1, z) })),
  hall(-4.6, 4.6, -2.8, 42, 'clinexus'), hall(4.6, 4.6, -2.8, 42, 'secureverify'), hall(0, 5, -7, 46, 'shieldcv'), hall(-7.8, 4.4, -11, 40), hall(0, 4.4, 4.6, 30),
]
export function Lamps() {
  const refs = [useRef(), useRef()]
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime, { solved } = useStore.getState(); for (const l of LAMPS) l.d = l.at.distanceTo(camera.position); LAMPS.sort((a, b) => a.d - b.d)
    refs.forEach((r, i) => {
      const l = LAMPS[i], fade = Math.min(1, Math.max(0, (LAMPS[2].d - l.d) / 2.5)), flame = l.fire ? 1 + Math.sin(t * 2.3 + l.fire) * 0.07 + Math.sin(t * 3.7 + l.fire * 2) * 0.05 : 1
      r.current.position.copy(l.at); r.current.color.copy(l.color); r.current.distance = l.hall ? 20 : 15; r.current.intensity = (l.power + (l.bulbs ? l.bulbs() : 0)) * flame * fade * (l.hall ? live.power * (l.id ? (solved[l.id] ? 1.35 : 0.3) : 0.45 + 0.2 * ['clinexus', 'shieldcv', 'secureverify'].filter((k) => solved[k]).length) : 1)
    })
  })
  return refs.map((r, i) => <pointLight key={i} ref={r} distance={15} decay={1.7} />)
}

