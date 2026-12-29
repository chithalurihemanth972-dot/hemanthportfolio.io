import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import { DARK, ease, Fixed, FONT, Glow, HALF, Hot, RED, Screen, STENCIL } from './gear.jsx'

// The transmitter at the foot of the tower. What the visitor writes on the page (live.msg) appears on its screen as it is typed.
export default function Desk() {
  const open = useStore((s) => s.openPanel), needle = useRef(), key = useRef(), lamp = useRef(), glow = useRef(), was = useRef({ n: 0, kick: 0 })
  const draw = (c, w, h, t) => {
    c.fillStyle = '#1c1208'; c.fillRect(0, 0, w, h); const sent = live.sent && performance.now() - live.sent < 9000, msg = live.msg.trim(); c.fillStyle = '#ffb25c'
    if (sent) { c.font = `900 74px ${STENCIL}`; c.fillText('Sending', 30, 92); for (let i = 0; i < 9; i++) c.fillRect(32 + i * 48, 128, 34, i < (t * 8) % 10 ? 40 : 8); return }
    if (!msg) { c.font = `900 60px ${STENCIL}`; c.fillText('Line open', 30, 84); c.font = `700 32px ${FONT}`; c.fillText('Waiting for a message' + (t % 1 < 0.5 ? ' _' : ''), 32, 142); return }
    c.font = `700 36px ${FONT}`; const lines = ['']; for (const word of msg.split(/\s+/)) { if (c.measureText(`${lines.at(-1)} ${word}`).width > w - 70 && lines.at(-1)) lines.push(''); lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + word } lines.slice(-4).forEach((l, i, a) => c.fillText(l + (i === a.length - 1 && t % 1 < 0.5 ? ' _' : ''), 30, 48 + i * 44, w - 50))
  }
  useFrame(({ clock }, dt) => {
    const w = was.current, n = live.msg.length; if (n > w.n) w.kick = 1; w.n = n; w.kick *= Math.exp(-dt * 7); const sent = live.sent && performance.now() - live.sent < 9000, on = sent ? 0.6 + 0.4 * Math.sin(clock.elapsedTime * 13) : w.kick
    needle.current.rotation.z = ease(needle.current.rotation.z, 0.8 - on * 1.5, 14, dt); key.current.rotation.x = on * 0.09; lamp.current.color.setRGB(0.3 + on * 1.2, 0.06 + on * 0.4, 0.03); glow.current.scale.setScalar(0.12 + on * 0.55)
  })
  return (
    <Hot onPick={() => open('contact')} position={[-0.35, 0.94, -1.08]}>
      <Fixed make={(k) => {
        k.box('paint', 1.36, 0.74, 0.44, 0, 0, 0, { c: '#4d523f' }); k.box('paint', 1.28, 0.66, 0.02, 0, 0.04, 0.22, { c: '#23241f' }); for (const x of [-0.71, 0.71]) k.box('steel', 0.03, 0.2, 0.05, x, 0.3, 0.08, { c: '#8d8a82' })
        k.box('paint', 0.88, 0.4, 0.02, -0.17, 0.28, 0.232, { c: '#0d0b09' }); k.rod('paint', [0.47, 0.52, 0.22], [0.47, 0.52, 0.245], 0.12, { c: '#d8c79c', sides: 28 }); k.rod('steel', [0.47, 0.52, 0.2], [0.47, 0.52, 0.24], 0.135, { c: '#7f7b70', sides: 28 })
        for (const [x, r] of [[-0.5, 0.045], [-0.34, 0.045], [-0.18, 0.045], [0.47, 0.075]]) k.rod('steel', [x, 0.15 + (r > 0.06 ? 0.08 : 0), 0.22], [x, 0.15 + (r > 0.06 ? 0.08 : 0), 0.27], r, { c: r > 0.06 ? '#1b1a18' : '#a08a4c', sides: 20 }); for (let i = 0; i < 5; i++) k.box('steel', 0.02, 0.07, 0.03, -0.02 + i * 0.07, 0.12, 0.23, { c: '#b5b1a6', r: [0.4, 0, 0] })
        k.box('paint', 0.26, 0.025, 0.16, 0.98, 0, 0.36, { c: '#3a2a1c' }); k.rod('steel', [1.02, 0.02, 0.36], [1.02, 0.06, 0.36], 0.016, { c: '#a08a4c', sides: 12 })
        k.box('cloth', 0.24, 0.004, 0.32, -0.92, 0, 0.3, { c: '#c9bfa6', r: [0, 0.3, 0] }); k.box('cloth', 0.24, 0.004, 0.32, -0.98, 0.004, 0.24, { c: '#b7ad95', r: [0, -0.2, 0] }); k.rod('steel', [-0.6, 0.74, -0.1], [-0.68, 1.9, -0.14], 0.008, { c: '#b5b1a6', sides: 6 })
      }} />
      <Screen size={[0.84, 0.36]} px={[480, 206]} draw={draw} position={[-0.17, 0.48, 0.254]} glow={1.25} />
      <group ref={needle} position={[0.47, 0.47, 0.25]}><mesh material={RED} position={[0, 0.055, 0]}><boxGeometry args={[0.008, 0.12, 0.004]} /></mesh></group>
      <group ref={key} position={[0.96, 0.066, 0.36]}><mesh rotation={[0, 0, HALF]}><cylinderGeometry args={[0.009, 0.009, 0.2, 10]} /><meshStandardMaterial color="#b08a4a" metalness={0.8} roughness={0.35} /></mesh><mesh material={DARK} position={[-0.1, 0.02, 0]}><cylinderGeometry args={[0.028, 0.024, 0.03, 18]} /></mesh></group>
      <mesh position={[0.6, 0.7, 0.24]}><sphereGeometry args={[0.022, 14, 10]} /><meshBasicMaterial ref={lamp} fog={false} /></mesh><group ref={glow} position={[0.6, 0.7, 0.28]}><Glow color="#ff6a3a" /></group>
    </Hot>
  )
}
