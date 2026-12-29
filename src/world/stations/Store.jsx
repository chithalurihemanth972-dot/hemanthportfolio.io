import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CRATES, FRAMES } from '../places.js'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { canvasTexture } from '../build/textures.js'
import { rng } from '../build/rng.js'
import { DARK, ease, Fixed, FONT, Glow, HALF, Hot, RED, Screen, STEEL, STENCIL, std } from './gear.jsx'

// The supply store behind "Skills": four machines that keep people alive, one for each group of skills.
// Each skill is a part. Fitting it on the page (live.fit) makes the machine do more. In the walkable city they all run.
const has = (s, name) => useStore.getState().view === 'world' || live.fit[s.id]?.includes(name)
const count = (s) => (useStore.getState().view === 'world' ? s.items.length : live.fit[s.id]?.length || 0)

// See in the dark: a night camera and its monitor. The picture clears, then finds who is out there.
const OUT = [[90, 1, 0.9, 1], [235, 0.8, -0.6, 1], [345, 0.92, 0.5, 0], [430, 0.7, -0.8, 1]]
function Night({ s }) {
  const eye = useRef(), noise = useMemo(() => rng(4), [])
  const draw = (c, w, h, t) => {
    const n = count(s) / s.items.length, on = (k) => has(s, k)
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04110a'); g.addColorStop(0.62, '#0d3a20'); g.addColorStop(0.63, '#0a2a18'); g.addColorStop(1, '#134a2a'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    c.globalAlpha = 0.25 + n * 0.75; c.fillStyle = '#0a2415'; for (const [x, bw, bh] of [[0, 70, 130], [130, 74, 96], [270, 60, 150], [392, 120, 112]]) c.fillRect(x, h * 0.63 - bh, bw, bh)
    c.fillStyle = '#1d6b3c'; c.fillRect(402, 92, 96, 34); c.fillStyle = '#b6ffcf'; c.font = `800 25px ${FONT}`; c.fillText('CLINIC', 408, 118)
    for (const [x, k, v, bad] of OUT) {
      const px = x + Math.sin(t * 0.35 * v + x) * 24, y = h * 0.93 - (1 - k) * 60, H = 150 * k, sway = bad ? Math.sin(t * 2.2 + x) * 0.09 : 0
      c.save(); c.translate(px, y); c.rotate(sway); c.fillStyle = '#9dffbf'; c.beginPath(); c.arc(bad ? 5 : 0, -H * 0.9, H * 0.085, 0, 7); c.fill(); c.beginPath(); c.roundRect(-H * 0.12, -H * 0.8, H * 0.24, H * 0.4, 8); c.fill()
      c.lineWidth = H * 0.075; c.strokeStyle = '#9dffbf'; c.lineCap = 'round'; const st = Math.sin(t * 3 + x) * 0.09; c.beginPath(); c.moveTo(-H * 0.06, -H * 0.42); c.lineTo(-H * (0.07 + st), 0); c.moveTo(H * 0.06, -H * 0.42); c.lineTo(H * (0.07 + st), 0); c.moveTo(-H * 0.1, -H * 0.74); c.lineTo(bad ? H * 0.2 : -H * 0.17, bad ? -H * 0.68 : -H * 0.42); c.moveTo(H * 0.1, -H * 0.74); c.lineTo(bad ? H * 0.32 : H * 0.17, bad ? -H * 0.62 : -H * 0.42); c.stroke(); c.restore()
      if (on('YOLOv8')) { c.strokeStyle = bad ? '#ff5a4a' : '#ffe08a'; c.lineWidth = 4; c.strokeRect(px - H * 0.26, y - H * 1.03, H * 0.6, H * 1.07); if (on('Machine learning')) { c.fillStyle = c.strokeStyle; c.fillRect(px - H * 0.26 - 2, y - H * 1.03 - 22, bad ? 88 : 74, 23); c.fillStyle = '#08130c'; c.font = `800 18px ${FONT}`; c.fillText(bad ? 'infected' : 'person', px - H * 0.26 + 5, y - H * 1.03 - 4) } }
    }
    if (on('OCR')) { c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.strokeRect(397, 87, 106, 44) }
    if (on('RAG pipelines')) { c.fillStyle = 'rgba(4,14,8,.85)'; c.fillRect(0, h - 34, w, 34); c.fillStyle = '#d7ffe4'; c.font = `700 20px ${FONT}`; c.fillText('One person among them. A clinic is close.', 14, h - 10) }
    c.globalAlpha = (1 - n) * 0.8; for (let i = 0; i < 260 * (1 - n); i++) { c.fillStyle = noise() > 0.5 ? '#bfffd4' : '#03140a'; c.fillRect(noise() * w, noise() * h, 5 + noise() * 26, 3) }
    c.globalAlpha = 0.14; c.fillStyle = '#000'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 2); c.globalAlpha = 0.5; c.fillStyle = '#b6ffcf'; c.fillRect(0, ((t * 70) % (h + 40)) - 20, w, 2)
  }
  useFrame(({ clock }) => { eye.current.rotation.y = -0.45 + Math.sin(clock.elapsedTime * 0.5) * 0.3 })
  return (
    <>
      <Fixed make={(k) => {
        k.box('paint', 1.04, 0.72, 0.4, 0.1, 0.09, -0.05, { c: '#4a5142' }); k.box('paint', 0.98, 0.66, 0.05, 0.1, 0.12, 0.16, { c: '#1b1c19' }); k.box('paint', 0.6, 0.09, 0.36, 0.1, 0, -0.03, { c: '#33372e' })
        for (const x of [-0.42, 0.62]) k.box('steel', 0.03, 0.4, 0.05, x, 0.25, 0.17, { c: '#8d8a82' }); for (let i = 0; i < 4; i++) k.rod('steel', [0.2 + i * 0.1, 0.045, 0.14], [0.2 + i * 0.1, 0.045, 0.175], 0.022, { c: '#a08a4c', sides: 14 })
        for (const a of [0, 2.1, 4.2]) k.rod('steel', [-0.6 + Math.sin(a) * 0.14, 0, 0.2 + Math.cos(a) * 0.14], [-0.6, 0.42, 0.2], 0.012, { c: '#35322d', sides: 6 })
      }} />
      <Screen size={[0.88, 0.55]} px={[512, 320]} draw={draw} position={[0.1, 0.45, 0.19]} glow={1.15} />
      <group ref={eye} position={[-0.6, 0.48, 0.2]}><mesh material={DARK} castShadow><boxGeometry args={[0.15, 0.13, 0.26]} /></mesh><mesh material={STEEL} position={[0, 0, 0.17]} rotation={[HALF, 0, 0]}><cylinderGeometry args={[0.055, 0.05, 0.1, 20]} /></mesh><mesh position={[0, 0, 0.222]}><circleGeometry args={[0.042, 20]} /><meshBasicMaterial color="#2f8f5a" fog={false} /></mesh><mesh material={RED} position={[0.045, 0.08, 0.06]}><sphereGeometry args={[0.013, 10, 8]} /></mesh></group>
    </>
  )
}

// Keep the power on: a battery for each language and service. Fitted ones fill up and push the needle.
function Power({ s }) {
  const bars = useRef(), needle = useRef(), lamps = useRef(), labels = useMemo(() => s.items.map((t) => canvasTexture(256, 72, (c) => { c.fillStyle = '#b9ae95'; c.fillRect(0, 0, 256, 72); c.fillStyle = '#241f19'; c.font = `800 38px ${FONT}`; c.textAlign = 'center'; c.fillText(t, 128, 50, 236) })), [s])
  const face = useMemo(() => canvasTexture(256, 160, (c) => { c.fillStyle = '#d8c79c'; c.fillRect(0, 0, 256, 160); c.lineWidth = 12; for (let i = 0; i < 12; i++) { c.strokeStyle = i < 3 ? '#9c2f26' : i < 6 ? '#b98a33' : '#4e6b3c'; c.beginPath(); c.arc(128, 140, 98, Math.PI * (1.08 + i * 0.07), Math.PI * (1.13 + i * 0.07)); c.stroke() } c.fillStyle = '#241f19'; c.font = `800 26px ${FONT}`; c.textAlign = 'center'; c.fillText('Power', 128, 96) }), [])
  useFrame(({ clock }, dt) => {
    s.items.forEach((t, i) => { const m = bars.current.children[i], u = m.userData; u.k = ease(u.k || 0, has(s, t) ? 1 : 0, 3.5, dt); m.scale.y = Math.max(0.02, u.k); m.position.y = 0.17 + 0.15 * m.scale.y; m.material.color.setRGB(0.07 + u.k * 0.55, 0.02 + u.k * 0.24, 0.012 + u.k * 0.035); const l = lamps.current.children[i]; l.material.color.setRGB(0.04 + u.k * 0.12, 0.025 + u.k * 0.5, 0.02 + u.k * 0.08) })
    const n = count(s) / s.items.length; needle.current.rotation.z = ease(needle.current.rotation.z, 1.15 - n * 2.2, 3, dt) + (n > 0 ? Math.sin(clock.elapsedTime * 21) * 0.004 : 0)
  })
  const x = (i) => -0.575 + i * 0.23
  return (
    <>
      <Fixed make={(k) => {
        k.box('paint', 1.46, 0.08, 0.46, 0, 0, 0, { c: '#3a3f35' }); for (const a of [-0.72, 0.72]) k.box('steel', 0.03, 0.94, 0.03, a, 0.05, -0.18, { c: '#5d5b55' }); k.box('paint', 1.46, 0.36, 0.06, 0, 0.62, -0.19, { c: '#3a3f35' })
        for (let i = 0; i < 6; i++) { k.box('paint', 0.205, 0.42, 0.34, x(i), 0.08, 0, { c: '#26282a' }); k.box('paint', 0.06, 0.32, 0.01, x(i), 0.16, 0.171, { c: '#0c0b0a' }); for (const a of [-0.05, 0.05]) k.rod('steel', [x(i) + a, 0.5, 0], [x(i) + a, 0.55, 0], 0.018, { c: a > 0 ? '#a3402c' : '#8d8a82', sides: 10 }); if (i) k.rod('paint', [x(i) - 0.05, 0.54, 0], [x(i - 1) + 0.05, 0.54, 0], 0.011, { c: '#8c2f26', sides: 6 }) }
        k.box('paint', 0.36, 0.26, 0.05, -0.42, 0.67, -0.14, { c: '#1b1a18' }); k.box('steel', 0.2, 0.24, 0.06, 0.52, 0.68, -0.13, { c: '#7f7b70' }); k.box('paint', 0.045, 0.16, 0.07, 0.52, 0.76, -0.07, { c: '#a3202c', r: [-0.5, 0, 0] })
      }} />
      <group ref={bars}>{s.items.map((t, i) => <mesh key={t} position={[x(i), 0.2, 0.178]}><boxGeometry args={[0.044, 0.3, 0.006]} /><meshBasicMaterial fog={false} /></mesh>)}</group>
      {labels.map((m, i) => <mesh key={i} position={[x(i), 0.115, 0.1755]}><planeGeometry args={[0.19, 0.0535]} /><meshStandardMaterial map={m} roughness={0.9} emissive="#fff" emissiveMap={m} emissiveIntensity={0.18} /></mesh>)}
      <mesh position={[-0.42, 0.8, -0.112]}><planeGeometry args={[0.33, 0.206]} /><meshBasicMaterial map={face} color="#c9c0ac" fog={false} /></mesh>
      <group ref={needle} position={[-0.42, 0.72, -0.106]} rotation={[0, 0, 1.15]}><mesh position={[0, 0.06, 0]}><boxGeometry args={[0.007, 0.125, 0.003]} /><meshBasicMaterial color="#7d1620" /></mesh></group>
      <group ref={lamps}>{s.items.map((t, i) => <mesh key={t} position={[-0.13 + i * 0.09, 0.8, -0.15]}><sphereGeometry args={[0.024, 14, 10]} /><meshBasicMaterial fog={false} /></mesh>)}</group>
    </>
  )
}

// Send a signal: a field terminal. Its screen is built up one tool at a time, until the message goes out.
function Terminal({ s }) {
  const waves = useRef(), tip = useRef()
  const draw = (c, w, h, t) => {
    const on = (k) => has(s, k), css = on('Tailwind CSS'), ink = css ? '#ffe9c9' : '#8d8a82', card = css ? '#4a2a22' : '#2a2a28', hot = css ? '#ff9a4a' : '#6f6c66'
    c.fillStyle = css ? '#1d1210' : '#121211'; c.fillRect(0, 0, w, h); c.font = `800 26px ${FONT}`
    if (!count(s)) { c.fillStyle = '#c9a463'; c.fillText('No interface yet' + (t % 1 < 0.5 ? ' _' : ''), 26, 46); return }
    if (on('React')) { c.fillStyle = card; c.fillRect(0, 0, w, 50); c.fillStyle = ink; c.fillText('Survivor map', 20, 35); for (let i = 0; i < 2; i++) { c.fillStyle = card; c.beginPath(); c.roundRect(20 + i * 176, 68, 160, 120, css ? 12 : 0); c.fill() } c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.moveTo(34, 170); c.lineTo(80, 120); c.lineTo(120, 140); c.lineTo(166, 86); c.stroke(); c.fillStyle = hot; c.beginPath(); c.arc(80 + 86 * ((t * 0.2) % 1), 120 - 34 * ((t * 0.2) % 1), 7, 0, 7); c.fill() }
    if (on('Streamlit')) for (let i = 0; i < 7; i++) { const b = 26 + 60 * Math.abs(Math.sin(i * 1.3 + t * 0.5)); c.fillStyle = i % 2 ? hot : ink; c.fillRect(208 + i * 20, 180 - b, 13, b) }
    if (on('Vite')) { c.fillStyle = card; c.fillRect(20, 206, 336, 22); c.fillStyle = hot; c.fillRect(20, 206, 336 * Math.min(1, (t * 0.9) % 1.8), 22) }
    if (on('Git')) { c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); c.moveTo(400, 74); c.lineTo(400, 230); c.moveTo(400, 104); c.quadraticCurveTo(450, 118, 450, 150); c.quadraticCurveTo(450, 186, 400, 204); c.stroke(); for (const [x, y] of [[400, 80], [400, 128], [450, 150], [400, 216]]) { c.fillStyle = hot; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill() } }
    if (on('GitHub')) { c.fillStyle = css ? '#c22a41' : '#4b4945'; c.beginPath(); c.roundRect(20, 246, 336, 52, css ? 10 : 0); c.fill(); c.fillStyle = '#fff'; c.fillText('Send to everyone', 82, 281) }
    c.globalAlpha = 0.12; c.fillStyle = '#000'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 2)
  }
  useFrame(({ clock }) => { const n = count(s) / s.items.length, t = clock.elapsedTime; waves.current.children.forEach((m, i) => { const u = (t * 0.55 + i / 3) % 1; m.scale.setScalar(0.06 + u * 0.42); m.material.opacity = n >= 1 ? (1 - u) * 0.75 : 0; m.visible = n >= 1 }); tip.current.children[0].material.opacity = n * (0.4 + 0.3 * Math.sin(t * 4)) })
  return (
    <>
      <Fixed make={(k) => {
        k.box('paint', 1.06, 0.16, 0.56, 0, 0, 0.04, { c: '#5a5a44' }); k.at(0, 0.14, -0.2, 0, () => { k.box('paint', 1.06, 0.72, 0.09, 0, 0, 0, { c: '#5a5a44' }); k.box('paint', 0.96, 0.62, 0.02, 0, 0.05, 0.045, { c: '#171614' }) }, -0.13)
        for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) k.box('paint', 0.056, 0.02, 0.056, -0.36 + i * 0.066, 0.16, -0.03 + r * 0.068, { c: r === 3 && i > 8 ? '#a3202c' : '#cfc6ae' })
        k.rod('steel', [0.44, 0.16, 0.06], [0.44, 0.22, 0.06], 0.035, { c: '#a08a4c', sides: 16 }); k.rod('steel', [0.6, 0, -0.24], [0.62, 1.02, -0.3], 0.009, { c: '#b5b1a6', sides: 6 }); for (const a of [-0.55, 0.55]) k.box('steel', 0.05, 0.1, 0.12, a, 0.04, 0.1, { c: '#7f7b70' })
      }} />
      <group position={[0, 0.14, -0.2]} rotation={[-0.13, 0, 0]}><Screen size={[0.9, 0.56]} px={[500, 312]} draw={draw} position={[0, 0.36, 0.062]} glow={1.2} /></group>
      <group position={[0.62, 1.03, -0.3]}><mesh material={RED}><sphereGeometry args={[0.02, 12, 10]} /></mesh><group ref={tip}><Glow scale={0.3} color="#ff8a4a" /></group><group ref={waves}>{[0, 1, 2].map((i) => <mesh key={i}><ringGeometry args={[0.92, 1, 48]} /><meshBasicMaterial color="#ffb25c" transparent depthWrite={false} fog={false} /></mesh>)}</group></group>
    </>
  )
}

// Build from scrap: a rover with one part for each skill. Board, sensors, wheels, then the eye that thinks for itself.
function Rover({ s }) {
  const parts = useRef([]), body = useRef(), wheels = useRef(), head = useRef(), beam = useRef(), leds = useRef(), W = useMemo(() => std({ color: '#1a1917', roughness: 0.9 }), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime; s.items.forEach((name, i) => { const g = parts.current[i], u = g.userData; u.k = ease(u.k || 0, has(s, name) ? 1 : 0, 5, dt); if (g !== wheels.current) { g.visible = u.k > 0.01; g.scale.setScalar(Math.max(0.01, u.k)); g.position.y = (1 - u.k) * 0.4 } })
    const go = wheels.current.userData.k || 0, x = Math.sin(t * 0.7) * 0.2 * go; for (const w of wheels.current.children) w.rotation.y = -x / 0.12
    body.current.position.x = x; body.current.position.y = Math.sin(t * 9) * 0.003 * go; head.current.rotation.y = Math.sin(t * 0.9) * 0.7; beam.current.material.opacity = 0.2 + 0.1 * Math.sin(t * 3); leds.current.children.forEach((l, i) => l.material.color.set(Math.sin(t * 6 + i * 2) > 0 ? '#8dff9a' : '#17331c'))
  })
  const put = (i) => (g) => { if (g) parts.current[i] = g }
  return (
    <>
      <Fixed make={(k) => { k.box('cloth', 1.36, 0.008, 0.66, 0, 0, 0.04, { c: '#4d5a48' }); for (const [x, z, c] of [[-0.6, 0.24, '#8d8a82'], [0.6, 0.27, '#a08a4c'], [0.55, 0.18, '#8d8a82']]) k.rod('steel', [x, 0.008, z], [x, 0.03, z], 0.022, { c, sides: 6 }); k.rod('steel', [-0.66, 0.02, 0.06], [-0.46, 0.02, 0.02], 0.012, { c: '#a3402c', sides: 8 }) }} />
      <group ref={body}>
        <Fixed make={(k) => { k.box('steel', 0.62, 0.035, 0.34, 0, 0.16, 0, { c: '#86817a' }); k.box('paint', 0.58, 0.09, 0.3, 0, 0.09, 0, { c: '#8a6a2c' }); for (const x of [-0.3, 0.3]) k.box('steel', 0.03, 0.09, 0.35, x, 0.14, 0, { c: '#5d5b55' }); for (let i = 0; i < 5; i++) k.box('paint', 0.05, 0.092, 0.302, -0.22 + i * 0.11, 0.089, 0, { c: '#1b1a18', r: [0, 0, 0.3] }); k.box('paint', 0.16, 0.07, 0.2, -0.18, 0.195, 0, { c: '#26282a' }) }} />
        <group ref={(g) => { wheels.current = g; put(2)(g) }}>{[[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]].map(([x, z]) => <group key={`${x}${z}`} position={[x, 0.12, z]} rotation={[HALF, 0, 0]}><mesh material={W} castShadow><cylinderGeometry args={[0.12, 0.12, 0.08, 22]} /></mesh><mesh material={STEEL}><cylinderGeometry args={[0.055, 0.055, 0.086, 6]} /></mesh>{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} material={W} position={[Math.cos(i * 1.047) * 0.118, 0, Math.sin(i * 1.047) * 0.118]} rotation={[0, -i * 1.047, 0]}><boxGeometry args={[0.02, 0.082, 0.03]} /></mesh>)}</group>)}</group>
        <group ref={put(0)}><Fixed make={(k) => { k.box('paint', 0.2, 0.014, 0.14, 0.04, 0.2, 0.06, { c: '#1f5a3c' }); k.box('steel', 0.07, 0.02, 0.06, 0.02, 0.214, 0.06, { c: '#b5b1a6' }); for (let i = 0; i < 7; i++) k.box('steel', 0.012, 0.022, 0.012, -0.04 + i * 0.026, 0.21, 0.122, { c: '#c39a3c' }) }} /><group ref={leds}>{[0, 1, 2].map((i) => <mesh key={i} position={[0.085 + i * 0.022, 0.222, 0.06]}><sphereGeometry args={[0.008, 8, 6]} /><meshBasicMaterial fog={false} /></mesh>)}</group></group>
        <group ref={put(1)}><Fixed make={(k) => { k.box('paint', 0.03, 0.08, 0.2, 0.335, 0.17, 0, { c: '#24516a' }); for (const z of [-0.05, 0.05]) k.rod('steel', [0.34, 0.21, z], [0.385, 0.21, z], 0.032, { c: '#b5b1a6', sides: 16 }); for (let i = 0; i < 4; i++) k.rod('paint', [0.32, 0.24, -0.03 + i * 0.02], [0.12, 0.222, 0.02 + i * 0.02], 0.004, { c: ['#a3202c', '#c39a3c', '#24516a', '#d8d0bc'][i], sides: 4 }) }} /></group>
        <group ref={put(3)}><mesh material={STEEL} position={[-0.18, 0.4, 0]}><cylinderGeometry args={[0.014, 0.018, 0.3, 10]} /></mesh><group ref={head} position={[-0.18, 0.58, 0]}><mesh material={DARK} castShadow><boxGeometry args={[0.18, 0.1, 0.12]} /></mesh>{[-0.04, 0.04].map((x) => <mesh key={x} position={[x, 0, 0.0615]}><circleGeometry args={[0.03, 20]} /><meshBasicMaterial color="#ffb25c" fog={false} /></mesh>)}<Glow position={[0, 0, 0.1]} scale={0.34} /><mesh ref={beam} position={[0, -0.13, 0.42]} rotation={[-HALF + 0.36, 0, 0]}><coneGeometry args={[0.2, 0.75, 24, 1, true]} /><meshBasicMaterial color="#ffb25c" transparent depthWrite={false} side={2} fog={false} /></mesh></group></group>
      </group>
    </>
  )
}

const MACHINE = { vision: Night, software: Power, interface: Terminal, hardware: Rover }
export default function Store() {
  const open = useStore((s) => s.openPanel)
  const signs = useMemo(() => CRATES.map(({ s }, i) => canvasTexture(640, 176, (c, w, h) => {
    const r = rng(90 + i); c.fillStyle = '#2d2a24'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a7f69'; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20)
    c.textAlign = 'center'; c.fillStyle = '#ffb25c'; c.font = `900 78px ${STENCIL}`; c.fillText(s.survival, w / 2, 92, w - 50); c.fillStyle = '#e8dfcc'; c.font = `700 34px ${FONT}`; c.fillText(s.name, w / 2, 143, w - 50)
    c.fillStyle = 'rgba(45,42,36,.8)'; for (let k = 0; k < 90; k++) c.fillRect(r() * w, r() * h, r() * 9, r() * 3)
  })), [])
  const board = useMemo(() => canvasTexture(1024, 150, (c) => { c.fillStyle = '#231d18'; c.fillRect(0, 0, 1024, 150); c.fillStyle = '#e8dfcc'; c.font = `900 122px ${STENCIL}`; c.textAlign = 'center'; c.fillText('Survival supplies', 512, 117) }), [])
  return (
    <group position={FRAMES.skills.pos} rotation={[0, FRAMES.skills.ry, 0]}>
      <mesh position={[0, 2.92, -4.68]}><boxGeometry args={[3.7, 0.54, 0.05]} /><meshStandardMaterial map={board} roughness={0.8} emissive="#fff" emissiveMap={board} emissiveIntensity={0.4} /></mesh>
      {CRATES.map(({ s, x }, i) => { const M = MACHINE[s.id]; return (
        <group key={s.id} position={[x, 0, 0]}>
          <mesh position={[0, 2.18, -7.04]}><planeGeometry args={[1.36, 0.374]} /><meshStandardMaterial map={signs[i]} roughness={0.75} emissive="#fff" emissiveMap={signs[i]} emissiveIntensity={0.28} /></mesh>
          <Hot onPick={() => open('skills', s.id)} position={[0, 0.93, -6.32]}><M s={s} /></Hot>
        </group>) })}
      <mesh position={[0, 2.5, -5.1]}><sphereGeometry args={[0.045, 12, 10]} /><meshBasicMaterial color="#ffe2b0" /></mesh>
    </group>
  )
}
