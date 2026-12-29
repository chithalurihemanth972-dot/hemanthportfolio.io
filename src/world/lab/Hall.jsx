import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../../live.js'
import { useStore } from '../../store.js'
import Bench from '../stations/Bench.jsx'
import { LAB, BENCH_AT } from '../places.js'
import { mood } from '../atmosphere.js'
import { bench } from '../build/city.js'
import { Kit } from '../build/kit.js'
import { rng } from '../build/rng.js'
import { makeFigure } from '../figure.js'
import { Assembly, kitMaterials, lamps } from './parts.js'
import { canvasTexture } from '../build/textures.js'

// The laboratory under the ruin, built from kit pieces (parts.js): cold, heavy and half dead. Each solved project gives its part of the hall its power back.
const SECTORS = ['clinexus', 'shieldcv', 'secureverify'], CYAN = new THREE.Color('#7fe9ff'), RED = new THREE.Color('#ff3524'), OK = new THREE.Color('#9dffd2')

// Light that stands in the air: bright at the edges, with slow scan lines.
const hologram = (color, side = THREE.FrontSide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side, blending: THREE.AdditiveBlending, uniforms: { uC: { value: color.clone() }, uT: { value: 0 }, uP: { value: 1 } },
  vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 uC; uniform float uT, uP; varying vec3 vN, vV; varying float vY; void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7); float scan = 0.72 + 0.28 * sin(vY * 70.0 - uT * 2.0); gl_FragColor = vec4(uC * (0.07 + rim * 0.95) * scan * uP, 1.0); }' })
const beam = (color) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: color.clone() }, uP: { value: 1 } },
  vertexShader: 'varying float vK; void main(){ vK = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uC; uniform float uP; varying float vK; void main(){ gl_FragColor = vec4(uC * pow(1.0 - vK, 1.6) * 0.16 * uP, 1.0); }' })
const card = (w, h, draw) => new THREE.SpriteMaterial({ map: canvasTexture(w, h, draw), transparent: true, depthWrite: false, fog: false })
const FONT = '"Overpass Variable", sans-serif', STENCIL = '"Big Shoulders Stencil Variable", sans-serif'

// CLINEXUS: a patient made of light, with ten years of records turning round them.
const RECORDS = [['2016', 'Penicillin allergy', 1], ['2018', 'X-ray', 0], ['2019', 'Lab slip', 0], ['2021', 'Eye check', 0], ['2022', 'Vaccine card', 0], ['2024', 'Amoxicillin', 1]]
function Patient({ person }) {
  const spin = useRef(), heart = useRef(), k = useRef(0)
  const [mat, light, cards] = useMemo(() => [hologram(CYAN), beam(CYAN), RECORDS.map(([year, text]) => card(384, 200, (c, w, h) => { c.fillStyle = 'rgba(6,20,26,.82)'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#fff'; c.font = `800 92px ${STENCIL}`; c.fillText(year, 26, 98); c.font = `700 36px ${FONT}`; c.fillText(text, 28, 158) }))], [])
  useFrame(({ clock }, dt) => {
    if (!mood.indoor) return
    const t = clock.elapsedTime, won = useStore.getState().solved.clinexus; k.current += ((won ? 1 : 0) - k.current) * Math.min(1, dt * 2)
    mat.uniforms.uT.value = t; mat.uniforms.uP.value = light.uniforms.uP.value = live.power; heart.current.material.color.copy(RED).lerp(OK, k.current).multiplyScalar(live.power); heart.current.scale.setScalar(1 + Math.max(0, Math.sin(t * 5.2)) * 0.14)
    spin.current.children.forEach((s, i) => { const a = t * 0.16 + (i / 6) * 6.283; s.position.set(Math.sin(a) * 1.5, 1.15 + (i % 3) * 0.55, Math.cos(a) * 1.5); s.material.color.copy(RECORDS[i][2] ? RED : CYAN).lerp(RECORDS[i][2] ? OK : CYAN, k.current).multiplyScalar(live.power * (RECORDS[i][2] ? 1 : 0.55)) })
  })
  return (
    <group position={[-6.4, 0.2, -4.8]}>
      <mesh geometry={person.far} material={mat} scale={1.28} rotation={[0, 0.75, 0]} renderOrder={8} />
      <mesh ref={heart} position={[0.12, 1.72, 0.16]} renderOrder={9}><sphereGeometry args={[0.075, 16, 12]} /><meshBasicMaterial transparent depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh material={light} position={[0, 1.6, 0]} renderOrder={7}><cylinderGeometry args={[1.75, 1.2, 3.2, 40, 1, true]} /></mesh>
      <group ref={spin}>{cards.map((m, i) => <sprite key={i} material={m} scale={[0.72, 0.375, 1]} renderOrder={10} />)}</group>
    </group>
  )
}

// ShieldCV: the machine that learned from poisoned pictures. Three red cells sit in it until they are found.
function Core() {
  const g = useRef(), rings = useRef(), bad = useRef(), k = useRef(0)
  const [ball, shellMat, wire, dots, light] = useMemo(() => {
    const r = rng(77), pts = new THREE.BufferGeometry(); pts.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 170 }, () => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.25 + r() * 0.85).toArray()).flat(), 3))
    return [new THREE.IcosahedronGeometry(1.25, 3), hologram(CYAN), new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.2, 1)), pts, beam(CYAN)]
  }, [])
  useFrame(({ clock }, dt) => {
    if (!mood.indoor) return
    const t = clock.elapsedTime, won = useStore.getState().solved.shieldcv; k.current += ((won ? 1 : 0) - k.current) * Math.min(1, dt * 2)
    g.current.rotation.y = t * 0.18; shellMat.uniforms.uT.value = t; shellMat.uniforms.uP.value = light.uniforms.uP.value = live.power * (0.6 + 0.25 * k.current)
    rings.current.children.forEach((m, i) => { m.rotation.set(t * (0.2 + i * 0.09) + i, t * 0.13 * (i + 1), i); m.material.color.copy(CYAN).multiplyScalar(live.power * 0.7) })
    bad.current.children.forEach((m, i) => { m.scale.setScalar((1 + Math.sin(t * 1.8 + i * 2) * 0.12) * (1 - k.current * 0.999)); m.material.color.copy(RED).multiplyScalar(live.power * 0.6) })
  })
  const glow = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }
  return (
    <group position={[0, 2.75, -9.5]}>
      <group ref={g}>
        <mesh geometry={ball} material={shellMat} renderOrder={8} />
        <lineSegments geometry={wire} renderOrder={9}><lineBasicMaterial color="#3f9fb4" {...glow} /></lineSegments>
        <points geometry={dots} renderOrder={9}><pointsMaterial color="#8feaff" size={0.05} {...glow} /></points>
        <group ref={bad}>{[[0.6, 0.45, 0.6], [-0.75, -0.2, 0.45], [0.15, -0.75, -0.6]].map((p, i) => <mesh key={i} position={p} renderOrder={10}><icosahedronGeometry args={[0.17, 1]} /><meshBasicMaterial fog={false} /></mesh>)}</group>
      </group>
      <group ref={rings}>{[1.55, 1.75, 1.95].map((r) => <mesh key={r} renderOrder={9}><torusGeometry args={[r, 0.014, 6, 90]} /><meshBasicMaterial {...glow} /></mesh>)}</group>
      <mesh material={light} position={[0, -1.1, 0]} renderOrder={7}><cylinderGeometry args={[1.9, 1.6, 3, 40, 1, true]} /></mesh>
    </group>
  )
}

// SecureVerify: a card held up in the gate while a line of light reads it.
function Gate() {
  const bar = useRef(), k = useRef(0)
  const [face, red] = useMemo(() => {
    const paint = (c, w, h, tint) => { c.fillStyle = tint ? 'rgba(0,0,0,0)' : 'rgba(6,20,26,.86)'; c.clearRect(0, 0, w, h); if (!tint) { c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(130, 140, 48, 0, 7); c.fill(); c.beginPath(); c.arc(130, 290, 88, Math.PI, 0); c.fill(); c.fillStyle = '#fff'; c.font = `700 44px ${FONT}`; c.fillText('A. Sample Person', 256, 120); c.fillText('12 Example Road', 256, 186) } c.fillStyle = '#fff'; c.font = `800 60px ${FONT}`; const n = '4821 7730 '; if (!tint) c.fillText(n, 256, 290); else c.fillText('1906', 256 + c.measureText(n).width, 290) }
    const make = (tint) => new THREE.MeshBasicMaterial({ map: canvasTexture(768, 384, (c, w, h) => paint(c, w, h, tint)), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })
    return [make(false), make(true)]
  }, [])
  useFrame(({ clock }, dt) => {
    if (!mood.indoor) return
    const t = clock.elapsedTime, won = useStore.getState().solved.secureverify; k.current += ((won ? 1 : 0) - k.current) * Math.min(1, dt * 2)
    face.color.copy(CYAN).multiplyScalar(0.8 * live.power); red.color.copy(RED).lerp(OK, k.current).multiplyScalar(live.power); bar.current.position.y = Math.sin(t * 0.9) * 0.55; bar.current.material.color.copy(RED).lerp(OK, k.current).multiplyScalar(live.power)
  })
  return (
    <group position={[5.35, 1.75, -3.75]} rotation={[0, -0.72, 0]} scale={0.72}>
      <mesh material={face} renderOrder={8}><planeGeometry args={[2.3, 1.15]} /></mesh><mesh material={red} position={[0, 0, 0.02]} renderOrder={9}><planeGeometry args={[2.3, 1.15]} /></mesh>
      <mesh ref={bar} position={[0, 0, 0.05]} renderOrder={10}><planeGeometry args={[2.4, 0.02]} /><meshBasicMaterial transparent depthWrite={false} fog={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  )
}

const PLOTS = [
  (c, w, h, t) => { c.beginPath(); for (let x = 0; x < w; x += 4) { const p = (x / 90 + t) % 1, y = p > 0.4 && p < 0.44 ? -70 : p > 0.44 && p < 0.48 ? 46 : Math.sin(p * 12) * 5; c.lineTo(x, h * 0.55 + y) } c.stroke() },
  (c, w, h, t) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 13; x++) { c.globalAlpha = 0.15 + 0.85 * Math.abs(Math.sin(x * 1.7 + y * 2.9 + t * 1.6)) ** 3; c.fillRect(34 + x * 36, 60 + y * 32, 28, 24) } c.globalAlpha = 1 },
  (c, w, h, t) => { for (let i = 0; i < 26; i++) { const b = 30 + Math.abs(Math.sin(i * 0.9 + t)) * 170; c.fillRect(30 + i * 18, h - 24 - b, 11, b) } },
]
// Instruments nobody has switched off, shown in the air over the consoles. Shapes only: there is nothing to read on them.
const CONSOLES = [[-4.5, -7.3, 0.35], [4.5, -7.3, -0.35], [-2.9, -11, 0.4], [2.9, -11, -0.4]]
function Screens() {
  const at = useRef(0), list = useMemo(() => PLOTS.map((draw) => { const map = canvasTexture(512, 300, () => {}); return { draw, map, c: map.image.getContext('2d', { willReadFrequently: true }) } }), [])
  const mats = useMemo(() => list.map((s) => new THREE.MeshBasicMaterial({ map: s.map, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide })), [list])
  useFrame(({ clock }) => {
    if (!mood.indoor) return
    const t = clock.elapsedTime, i = Math.floor(t * 8) % 3; mats.forEach((m) => { m.color.setScalar(live.power); m.opacity = 0.85 }); if (Math.floor(t * 8) === at.current) return; at.current = Math.floor(t * 8)
    const { c, draw, map } = list[i]; c.clearRect(0, 0, 512, 300); c.fillStyle = 'rgba(4,24,32,.7)'; c.fillRect(0, 0, 512, 300); c.strokeStyle = c.fillStyle = '#58cfe6'; c.lineWidth = 4; draw(c, 512, 300, t); c.lineWidth = 5; c.strokeStyle = '#1f6172'; c.strokeRect(2, 2, 508, 296); map.needsUpdate = true
  })
  return CONSOLES.map(([x, z, ry], i) => <mesh key={i} material={mats[i % 3]} position={[x, 1.86, z]} rotation={[-0.12, ry, 0]} renderOrder={8}><planeGeometry args={[0.78, 0.46]} /></mesh>)
}

// Two arms over the bench that never stopped working.
function Arm({ z, at, white, steel }) {
  const a = useRef(), b = useRef(), c = useRef()
  useFrame(({ clock }) => { if (!mood.indoor) return; const t = clock.elapsedTime * 0.5 + at, s = Math.sin(t) + Math.sin(t * 2.3) * 0.35; a.current.rotation.set(s * 0.35, 0, -0.35 + Math.sin(t * 0.7) * 0.12); b.current.rotation.set(-s * 0.2, 0, 1.15 + Math.sin(t * 1.3) * 0.16); c.current.rotation.z = -0.8 - Math.sin(t * 1.3) * 0.2 })
  return (
    <group position={[-9.1, 3.5, z]}>
      <mesh material={steel} position={[-0.3, 0.1, 0]}><boxGeometry args={[0.9, 0.24, 0.4]} /></mesh>
      <group ref={a}><mesh material={white} position={[0, -0.42, 0]}><capsuleGeometry args={[0.1, 0.72, 4, 12]} /></mesh><mesh material={steel}><sphereGeometry args={[0.16, 16, 12]} /></mesh>
        <group ref={b} position={[0, -0.86, 0]}><mesh material={steel}><sphereGeometry args={[0.13, 16, 12]} /></mesh><mesh material={white} position={[0, -0.36, 0]}><capsuleGeometry args={[0.075, 0.6, 4, 12]} /></mesh>
          <group ref={c} position={[0, -0.72, 0]}><mesh material={steel}><sphereGeometry args={[0.095, 14, 10]} /></mesh>{[-1, 1].map((s) => <mesh key={s} material={steel} position={[0, -0.15, s * 0.05]} rotation={[s * 0.25, 0, 0]}><boxGeometry args={[0.04, 0.24, 0.025]} /></mesh>)}</group>
        </group>
      </group>
    </group>
  )
}

// Specimens: the infected kept in tanks, floating, not quite still.
const TANKS = [[-4.4, -14, 0.5], [4.4, -14, -0.5], [8, -10.4, -1.3], [8, -13.4, -1.1]]
const fluid = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uP: { value: 1 } },
  vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform float uT, uP; varying vec3 vN, vV; varying vec2 vU;
    float bub(vec2 p, float s){ vec2 g = vec2(p.x * 18.0, p.y * 5.0 - uT * s), i = floor(g), f = fract(g) - 0.5; float h = fract(sin(dot(i, vec2(12.98, 78.2))) * 43758.5); return step(0.86, h) * smoothstep(0.16, 0.1, length(f * vec2(1.0, 1.3) + vec2(sin(uT + h * 9.0) * 0.12, 0.0))); }
    void main(){ float f = abs(dot(normalize(vN), normalize(vV))), rim = pow(1.0 - f, 3.0), core = 0.3 + 0.7 * smoothstep(1.0, 0.0, vU.y);
      vec3 c = vec3(0.10, 0.42, 0.20) * core * 0.55 + vec3(0.45, 1.0, 0.62) * (rim * 0.5 + bub(vU, 0.7) * 0.35) + vec3(0.5) * smoothstep(0.03, 0.0, abs(fract(vU.x + 0.13) - 0.5)) * 0.25;
      gl_FragColor = vec4(c * uP, 0.34 + rim * 0.4); }` })
function Tanks({ people }) {
  const root = useRef(), mat = useMemo(fluid, [])
  const figs = useMemo(() => TANKS.map(([x, z, ry], i) => {
    const f = makeFigure(people[(i * 2 + 1) % people.length]), b = f.userData.bones, m = f.children[0]; m.geometry = f.userData.person.far; m.castShadow = false; f.scale.setScalar(0.94); f.position.set(x, 1, z); f.rotation.y = ry
    b.head.rotation.x = 0.35; b.spine.rotation.x = 0.12; for (const [S, s] of [['L', 1], ['R', -1]]) { b['arm' + S].rotation.set(-0.35 - i * 0.12, 0, s * 0.12); b['fore' + S].rotation.x = -0.7; b['thigh' + S].rotation.x = -0.12 - (s > 0 ? 0.2 : 0); b['shin' + S].rotation.x = 0.45 } return f
  }), [people])
  useFrame(({ clock }) => {
    if (!mood.indoor) return
    const t = clock.elapsedTime; mat.uniforms.uT.value = t; mat.uniforms.uP.value = 0.25 + 0.75 * live.power
    figs.forEach((f, i) => { const b = f.userData.bones, tw = Math.max(0, Math.sin(t * 0.7 + i * 2.1) - 0.93) * 9; f.position.y = 1 + Math.sin(t * 0.6 + i) * 0.05; f.rotation.y = TANKS[i][2] + Math.sin(t * 0.23 + i * 2) * 0.18; b.head.rotation.z = Math.sin(t * 0.4 + i) * 0.12 + tw * Math.sin(t * 40) * 0.12; b.armL.rotation.z = 0.12 + Math.sin(t * 0.5 + i) * 0.08; b.armR.rotation.x = -0.35 - i * 0.12 - tw * 0.4 })
  })
  return <group ref={root}>{figs.map((f, i) => <primitive key={i} object={f} dispose={null} />)}{TANKS.map(([x, z], i) => <mesh key={i} material={mat} position={[x, 2.05, z]} renderOrder={6}><cylinderGeometry args={[0.66, 0.66, 2.5, 40, 1, true]} /></mesh>)}</group>
}

// A cell lit by one red lamp near the floor: bright low down, black in the corners.
const cellMat = () => new THREE.ShaderMaterial({ fog: false, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec3 vP, vM; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; vM = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
  fragmentShader: 'uniform float uK; varying vec3 vP, vM; void main(){ float seam = min(abs(fract((abs(vM.x) > 0.5 ? vP.z : vP.x) / 1.1) - 0.5), 1.0); float k = exp(-max(vP.y, 0.0) * 0.75) * (0.55 + 0.45 * abs(vM.x)) * smoothstep(0.0, 0.04, seam); gl_FragColor = vec4(vec3(0.34, 0.012, 0.01) * k * uK + vec3(0.01, 0.003, 0.004), 1.0); }' })

// The hall: 20 m wide (x -10..10), from the lift doors (z = 4) to the back wall (z = -16), 7 m high, on the kit's 4 m grid.
const HALF = Math.PI / 2, TURN = -0.62 // TURN: the scanner gate faces the middle of the hall
function hall(a) {
  const left = (n, z, y = 0) => a.place(n, -8, y, z), right = (n, z, y = 0) => a.place(n, 8, y, z, { ry: Math.PI }), back = (n, x, y = 0) => a.place(n, x, y, -14, { ry: -HALF }), front = (n, x, y = 0) => a.place(n, x, y, 2, { ry: HALF })
  for (const z of [2, -2, -6, -10, -14]) {
    for (const x of [-8, -4, 0, 4, 8]) { a.place(x === 0 ? 'Platform_Metal2' : Math.abs(x) === 4 ? 'Platform_DarkPlates' : 'Platform_Squares', x, 0, z); a.place((x + z) % 8 === 0 || x === 0 ? 'Platform_X' : 'Platform_DarkPlates', x, 7, z, { rx: Math.PI }) }
    for (const f of [left, right]) { f('BottomMetal_Straight', z, 0.004); f('ShortWall_Metal2_Straight', z, 5) }
  }
  left('WallAstra_Straight', 2); left('WallWindow_Straight', -2); left('WallWindow_Straight', -6); left('WallAstra_Straight_Divided', -10); left('WallAstra_Straight_Broken', -14)
  right('WallAstra_Straight_Divided', 2); right('WallWindow_Straight', -2); right('WallWindow_Straight', -6); right('WallAstra_Straight_Broken', -10); right('WallAstra_Straight', -14)
  ;['TopCables_Straight', 'TopSimple_Straight', 'TopCables_Straight', 'TopCables_Straight', 'TopCables_Straight_Hanging'].forEach((n, i) => { left(n, 2 - i * 4); right(n, 2 - ((i + 3) % 5) * 4) })
  for (const x of [-8, -4, 0, 4, 8]) { back(Math.abs(x) === 8 ? 'WallAstra_Straight' : 'WallWindow_Straight', x); back(x % 8 ? 'TopCables_Straight' : 'TopSimple_Straight', x, 0); back('ShortWall_Metal2_Straight', x, 5); if (x) front('WallBand_Straight', x); front(x ? 'TopCables_Straight' : 'TopSimple_Straight', x); front('ShortWall_Metal2_Straight', x, 5) }
  // Ribs and roof frame
  for (const [s, z] of [[-1, 0], [1, 0], [-1, -8.2], [1, -8.2], [-1, -15], [1, -15]]) a.place('Column_Large_Straight', s * 9.55, 0, z, { ry: s < 0 ? HALF : -HALF, s: [0.8, 0.7, 0.8] })
  for (const s of [-1, 1]) for (const z of [2, -2, -6, -10, -14]) { a.place('Column_MetalSupport', s * 3, 6.25, z, { rz: HALF }); if (z % 8 === 2 || z === -2) a.place('Prop_PipeHolder', s * 6.4, 5.75, z, { ry: HALF, s: 0.9 }) }
  for (const z of [0, -4, -8, -12]) for (const x of [-7, -3.5, 0, 3.5, 7]) a.place('Column_MetalSupport', x, 5.9, z, { ry: HALF, rz: HALF, s: [0.9, 1, 0.9] })
  for (const s of [-1, 1]) for (const z of [0, -8.2, -12]) a.place('Prop_Light_Wide', s * 8.95, 4.75, z, { ry: s < 0 ? Math.PI : 0 })
  // Pads and what hangs over them
  for (const [x, z, r] of [[-6.4, -4.8, 0.52], [0, -9.5, 0.72], [6.4, -4.8, 0.52]]) { a.place('Platform_Round1', x, 0.03, z, { s: [r, 1, r] }); a.place('Platform_Round1', x, 5.55, z, { rx: Math.PI, s: [r * 0.8, 1, r * 0.8] }); a.place('Column_Round', x, 5.5, z, { s: [r * 1.7, 0.3, r * 1.7] }) }
  a.place('Door_Frame_Square', 6.4, 0.08, -4.8, { ry: TURN, s: [0.72, 0.68, 1.2] })
  for (const [x, z] of TANKS) { a.place('Column_Round', x, 0, z, { s: [1.62, 0.17, 1.62] }); a.place('Prop_Fan_Small', x, 0.8, z, { s: [0.86, 0.3, 0.86] }); a.place('Column_Round', x, 3.28, z, { s: [1.62, 0.3, 1.62] }); a.place('Column_Pipes', x, 4.7, z, { s: [0.8, 0.46, 0.8] }) }
  for (const [x, z, ry] of CONSOLES) a.place('Prop_Computer', x, 0, z, { ry })
  // What a working lab leaves lying about
  a.place('Prop_Barrel_Large', -9.05, 0, 1.6).place('Prop_Barrel_Large', -8.4, 0, 2.3, { ry: 1 }).place('Prop_Barrel_Large', -7.4, 0.27, 1.2, { rx: HALF, ry: 0.7 }).place('Prop_Crate4', 8.8, 0.56, 1.8, { ry: 0.2 }).place('Prop_Crate3', 8.9, 1.62, 1.75, { ry: 0.5, s: 0.9 }).place('Prop_Crate3', 7.6, 0.5, 2.5, { ry: -0.3 }).place('Prop_Chest', 6.2, 0, 3.1, { ry: Math.PI + 0.15 }).place('Prop_Chest', -5.4, 0, 3.2, { ry: Math.PI })
  a.place('Prop_Crate4', -9, 0.56, -14.8, { ry: 0.1 }).place('Prop_Barrel_Large', -7.9, 0, -15, {}).place('Prop_Cable_3', -4.2, 0.02, -11.6, { ry: 0.5 }).place('Prop_Cable_1', 3.2, 0.02, -11.9, { ry: 2 }).place('Prop_Cable_1', -3.4, 0.02, -0.6, { ry: 1 }).place('Prop_Cable_3', 3.9, 0.02, -8.2, { ry: -0.7 })
  for (const [x, z] of [[-4, 0.2], [4, 0.2], [-8, -8.2], [6.2, -8.4]]) a.place('Prop_Vent_Big', x, 0.075, z, { ry: HALF })
  for (const s of [-1, 1]) { a.place('Prop_Rail_4', s * 2.4, 0, -11.2); a.place('Prop_Light_Floor', s * 1.75, 0, -15, { s: 0.8 }) }
  for (const s of [-1, 1]) for (const z of [2, -2, -6]) a.place('Decal_Line_Straight', s * 2.05, 0.01, z)
}
// The lift: a goods cage of steel and glass, doors towards the hall. It stays put; the shaft moves past it.
function cabin(a) {
  a.place('Platform_CenterPlate', 0, 0.01, 6.3, { s: [1, 1, 1] }).place('Platform_DarkPlates', 0, 3.15, 6.3, { rx: Math.PI }).place('Prop_Vent_Big', 0, 3.1, 7.2, { s: 0.8 })
  for (const s of [-1, 1]) { a.place('WallWindow_Straight', 0, 0, 6.3, { ry: s < 0 ? 0 : Math.PI, s: [0.96, 1, 0.98] }); a.place('Prop_Rail_4', s * 1.68, 0.12, 8.2, { s: [1, 1, 0.92] }); a.place('Column_Simple', s * 1.72, 0, 4.72, { ry: s > 0 ? -HALF : HALF, s: [0.5, 0.63, 0.4] }) }
  a.place('Door_Frame_Square', 0, 0, 4.2, { s: [0.83, 0.64, 0.9] }).place('ShortWall_DarkMetal2_Straight', 0, 1.5, 6.3, { ry: HALF }).place('Prop_AccessPoint', 1.86, -0.05, 5.35, { ry: -HALF, s: 0.8 })
}
const RUNGS = 8, GAP = 3, PARKED = { open: 0, depth: 40, moving: 0, top: false } // between rides it stands at the hall, doors shut
function Lift({ mats, parts }) {
  const root = useRef(), doors = useRef(), shaft = useRef(), top = useRef(), wall = useRef(), seen = useRef('')
  const { cage, leaves, entry, rock } = useMemo(() => {
    const c = new Assembly(parts); cabin(c); const d = new Assembly(parts); d.place('Door_Metal', 0, 0, 0, { s: [0.58, 0.64, 1] }); const d2 = new Assembly(parts); d2.place('Door_Metal', 0, 0, 0, { s: [-0.58, 0.64, 1] }); const e = new Assembly(parts)
    for (const z of [2, -2]) { e.place('Platform_DarkPlates', 0, 0, z).place('Platform_X', 0, 3.4, z, { rx: Math.PI }); for (const ry of [0, Math.PI]) e.place('WallBand_Straight', 0, 0, z, { ry }) } e.place('WallBand_Straight', 0, 0, -2, { ry: -HALF }).place('Prop_Barrel_Large', 1.4, 0, 1.6).place('Prop_Cable_3', -0.8, 0.02, 1)
    const w = new Assembly(parts); for (let i = 0; i < RUNGS; i++) for (const s of [-1, 1]) for (const z of [4.3, 8.3]) w.place(i % 2 ? 'WallBand_Straight' : 'WallBand_Straight_Broken', s * 1.7, (i - 4) * GAP, z, { ry: s < 0 ? 0 : Math.PI })
    const l = d.build(mats, ['M_Decal_White', 'MI_Decal_Red']); return { cage: c.build(mats, ['M_Decal_White', 'MI_Decal_Red']), leaves: [l, d2.build(mats, ['M_Decal_White', 'MI_Decal_Red'])], entry: e.build(mats, ['M_Decal_White', 'MI_Decal_Red']), rock: w.build(mats, ['M_Glass', 'M_Decal_White', 'MI_Decal_Red']) }
  }, [mats, parts])
  const backs = useMemo(() => { const g = new THREE.Group(); g.add(...leaves.map((l) => l.clone())); g.rotation.y = Math.PI; g.position.z = 4.2; return g }, [leaves]) // the leaves have one face each; this is the hall's
  const sign = useMemo(() => canvasTexture(320, 96, () => {}), []), bar = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e9f6ff', fog: false }), [])
  useFrame(() => {
    const r = live.ride || PARKED; shaft.current.visible = bar.visible = !!live.ride; wall.current.visible = !live.ride
    const slide = r.open * 1.17; doors.current.children[0].position.x = -slide; doors.current.children[1].position.x = slide
    top.current.visible = r.top; shaft.current.position.y = ((r.depth % GAP) + GAP) % GAP
    const text = `${Math.round(r.depth)}`; if (text !== seen.current) { seen.current = text; const c = sign.image.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#0a0504'; c.fillRect(0, 0, 320, 96); c.fillStyle = r.moving ? '#ff6a3a' : '#8fe9ff'; c.font = `800 76px ${STENCIL}`; c.textAlign = 'center'; c.fillText(text === '0' ? 'Street' : `${text} m`, 178, 74); c.beginPath(); c.moveTo(24, 30); c.lineTo(72, 30); c.lineTo(48, 70); c.fill(); sign.needsUpdate = true }
  })
  return (
    <group ref={root}>
      {/* what the hall sees round the doors */}
      <group ref={wall}><primitive object={backs} dispose={null} /><mesh material={mats.steel} position={[0, 4.15, 4.32]}><boxGeometry args={[4.2, 1.9, 0.12]} /></mesh>{[-1, 1].map((s) => <mesh key={s} material={mats.steel} position={[s * 1.86, 1.6, 4.32]}><boxGeometry args={[0.5, 3.3, 0.12]} /></mesh>)}<mesh position={[0, 3.62, 4.24]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.9, 0.27]} /><meshBasicMaterial map={sign} fog={false} /></mesh></group>
      <primitive object={cage} dispose={null} />
      <group ref={doors} position={[0, 0, 4.2]}><group><primitive object={leaves[0]} dispose={null} /></group><group><primitive object={leaves[1]} dispose={null} /></group></group>
      <mesh position={[0, 2.86, 4.47]}><planeGeometry args={[0.8, 0.24]} /><meshBasicMaterial map={sign} fog={false} /></mesh>
      <mesh material={bar} position={[0, 3.1, 5.9]}><boxGeometry args={[1.5, 0.04, 0.3]} /></mesh>
      <group ref={top}><primitive object={entry} dispose={null} /></group>
      {/* the shaft: rock, ribs and one lamp a storey */}
      <group ref={shaft}><primitive object={rock} dispose={null} />{[-1, 1].flatMap((s) => Array.from({ length: RUNGS }, (_, i) => (
        <group key={`${s}${i}`} position={[s * 3.2, (i - 4) * GAP, 6.3]}>
          <mesh material={mats.steel}><boxGeometry args={[0.3, 0.34, 7]} /></mesh><mesh material={mats.steel} position={[0, 1.3, -1.6]}><boxGeometry args={[0.22, GAP, 0.3]} /></mesh><mesh material={mats.steel} position={[0, 1.3, 1.4]}><boxGeometry args={[0.22, GAP, 0.3]} /></mesh>
          <mesh material={bar} position={[-s * 0.17, 0.75, -0.2]}><boxGeometry args={[0.04, 0.1, 1.5]} /></mesh>
        </group>)))}</group>
    </group>
  )
}

export default function Hall({ world, lite }) {
  const { gl } = useThree(), root = useRef(), room = useRef(), lit = useRef({ main: 0, clinexus: 0, shieldcv: 0, secureverify: 0 }).current
  const { kit, mats, group, glow, bits, crack } = useMemo(() => {
    const lamp = () => new THREE.MeshBasicMaterial({ fog: false }), kit = kitMaterials(world.lab.mats, lite)
    const mats = { cell: cellMat(), main: lamp(), clinexus: lamp(), shieldcv: lamp(), secureverify: lamp() }
    const a = new Assembly(world.lab.parts); hall(a); const group = a.build(kit, ['M_Glass', 'M_Decal_White', 'MI_Decal_Red'])
    // Painted marks are kept only on the floor: the kit's walls carry another company's logo.
    const d = new Assembly(world.lab.parts); d.place('Decal_1', -6.4, 0.012, -2.2).place('Decal_2', 0, 0.012, -6.4).place('Decal_3', 6.4, 0.012, -2.2); for (const x of [-1.2, 0, 1.2]) d.place('Decal_Dashes', x, 0.013, 3.2); group.add(d.build({ ...kit, MI_Decal_Red: kit.M_Decal_White }))
    // Light strips, and the cells behind the windows
    const k = new Kit(), strip = (id, w, h, dd, x, y, z) => k.box(id, w, h, dd, x, y, z, { vary: 0 })
    for (const z of [2, -2, -6, -10, -14]) { strip('main', 1.7, 0.05, 0.5, 0, 6.78, z); for (const s of [-1, 1]) { strip('main', 0.07, 0.05, 2.6, s * 5, 6.72, z); strip('main', 0.05, 0.05, 3.9, s * 9.4, 0.06, z) } }
    for (const s of [-1, 1]) { const id = s < 0 ? 'clinexus' : 'secureverify'; strip(id, 0.05, 0.07, 7.9, s * 9.76, 3.2, -4); strip(id, 0.05, 0.05, 7.9, s * 9.8, 0.98, -4); for (const z of [-0.05, -7.95]) strip(id, 0.05, 2.2, 0.05, s * 9.8, 1, z); k.at(6.4, 0, -4.8, TURN, () => strip('secureverify', 0.04, 2, 0.04, s * 0.98, 0.3, 0.33)) }
    strip('shieldcv', 11.9, 0.07, 0.05, 0, 3.2, -15.76); strip('shieldcv', 11.9, 0.05, 0.05, 0, 0.98, -15.8); for (const x of [-5.95, 5.95]) strip('shieldcv', 0.05, 2.2, 0.05, x, 1, -15.8)
    for (const [id, x, z, r] of [['clinexus', -6.4, -4.8, 1.42], ['shieldcv', 0, -9.5, 1.98], ['secureverify', 6.4, -4.8, 1.42]]) { k.add(id, new THREE.TorusGeometry(r, 0.03, 8, 72), { p: [x, 0.17, z], r: [HALF, 0, 0], vary: 0 }); k.add(id, new THREE.TorusGeometry(r * 0.72, 0.03, 8, 60), { p: [x, 5.42, z], r: [HALF, 0, 0], vary: 0 }) }
    const walls = (s) => { const x = s * 11.9; k.box('cell', 0.1, 3.7, 8, s * 13.6, 0, -4, { vary: 0 }); k.box('cell', 3.4, 0.1, 8, x, 0, -4, { vary: 0 }); k.box('cell', 3.4, 0.1, 8, x, 3.6, -4, { vary: 0 }); for (const z of [0, -8]) k.box('cell', 3.4, 3.7, 0.1, x, 0, z, { vary: 0 }) }
    walls(-1); walls(1); k.box('cell', 12, 3.7, 0.1, 0, 0, -19.6, { vary: 0 }); for (const y of [0, 3.6]) k.box('cell', 12, 0.1, 3.4, 0, y, -17.9, { vary: 0 }); for (const x of [-6, 6]) k.box('cell', 0.1, 3.7, 3.4, x, 0, -17.9, { vary: 0 })
    const glow = k.build(mats); for (const m of glow.children) m.castShadow = m.receiveShadow = false
    const b = new Kit(); b.at(...BENCH_AT, 0, () => bench(b, true)); const bits = b.build(world.materials)
    // The cracks that come with noise.
    const crack = canvasTexture(1024, 400, (c, w, h) => { const r = rng(31); c.strokeStyle = '#fff'; for (const [x, y] of [[w * 0.3, h * 0.42], [w * 0.7, h * 0.55]]) for (let i = 0; i < 17; i++) { let a = (i / 17) * 6.283, px = x, py = y; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); for (let n = 0; n < 9; n++) { a += (r() - 0.5) * 0.5; px += Math.cos(a) * r.range(10, 38); py += Math.sin(a) * r.range(10, 38); c.lineTo(px, py) } c.stroke() } })
    return { kit, mats, group, glow, bits, crack }
  }, [world, lite])
  const smear = useMemo(() => canvasTexture(1536, 420, (c, w, h) => { const r = rng(58); for (let i = 0; i < 16; i++) { const g = [0.13, 0.4, 0.63, 0.87][i % 4], x = w * g + r.range(-90, 90), y = h * 0.42 + r.range(-80, 90), s = r.range(0.32, 0.42); c.fillStyle = `rgba(${60 + r() * 40},3,3,${r.range(0.45, 0.85)})`; c.beginPath(); c.ellipse(x, y, 24 * s, 28 * s, 0, 0, 7); c.fill(); for (let f = 0; f < 5; f++) { c.save(); c.translate(x, y); c.rotate(-0.75 + f * 0.36); c.beginPath(); c.ellipse(0, -52 * s, 7 * s, 26 * s, 0, 0, 7); c.fill(); c.restore() } const len = r.range(20, 150), q = c.createLinearGradient(0, y, 0, y + len); q.addColorStop(0, 'rgba(70,3,3,.6)'); q.addColorStop(1, 'rgba(70,3,3,0)'); c.fillStyle = q; for (let f = -2; f < 3; f++) c.fillRect(x + f * 9 * s - 3 * s, y, 7 * s, len * r.range(0.5, 1)) } }), [])
  const cracks = useMemo(() => new THREE.MeshBasicMaterial({ map: crack, transparent: true, opacity: 0, depthWrite: false, fog: false }), [crack])
  useEffect(() => { // what the metal reflects: rows of tubes in a dark room
    if (lite) return
    const s = new THREE.Scene(), tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 5, 5.4) }), bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); s.add(o) }; s.background = new THREE.Color('#05080a')
    for (let i = -3; i < 4; i++) { bx(1.8, 0.1, 0.5, 0, 5, i * 3.4, tube); for (const x of [-5, 5]) bx(0.12, 0.1, 2.6, x, 5, i * 3.4, tube) } const wall = new THREE.MeshBasicMaterial({ color: '#2a353b' }); for (const x of [-10, 10]) bx(0.2, 3, 18, x, 0.5, 0, wall); bx(20, 3, 0.2, 0, 0.5, -10, wall); bx(20, 0.1, 20, 0, -2, 0, new THREE.MeshBasicMaterial({ color: '#0b0f11' }))
    const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(s, 0.015, 0.1, 100); for (const m of Object.values(kit)) if (m.isMeshStandardMaterial) { m.envMap = rt.texture; m.needsUpdate = true }
    return () => { rt.dispose(); pm.dispose() }
  }, [gl, kit, lite])
  useEffect(() => { live.hall = root.current; return () => { live.hall = null } }, [])
  const col = useMemo(() => new THREE.Color(), []), put = (i, x, y, z, reach, r, g, b, k) => { lamps.at.value[i].set(LAB[0] + x, LAB[1] + y, LAB[2] + z, reach); lamps.color.value[i].set(r * k, g * k, b * k) }
  useFrame(({ clock }, dt) => {
    root.current.visible = mood.indoor; if (!mood.indoor) return
    const { solved } = useStore.getState(), ride = live.ride, n = SECTORS.filter((s) => solved[s]).length, e = Math.min(1, dt * 2.4), t = clock.elapsedTime; room.current.visible = !ride || !ride.top
    lit.main += (live.power * (0.24 + n * 0.253) - lit.main) * e; mats.main.color.setRGB(0.72, 0.95, 1.05).multiplyScalar(0.03 + lit.main * 1.25); kit.M_Light.color.copy(mats.main.color); kit.M_Decal_Screen.color.setRGB(0.03, 0.2, 0.26).multiplyScalar(live.power)
    for (const s of SECTORS) { lit[s] += ((solved[s] ? 1 : 0) - lit[s]) * e; mats[s].color.copy(col.setRGB(0.5, 0.012, 0.008)).lerp(col.setRGB(0.3, 1.05, 1.25), lit[s]).multiplyScalar(0.15 + live.power * 0.85) }
    for (const m of Object.values(kit)) if (m.isMeshStandardMaterial) m.envMapIntensity = 0.05 + (ride && ride.top ? 0.1 : lit.main * 0.7)
    // Each sector has its own lamp: a low red one until its mission is done, then a cold white one.
    const p = live.power, sector = (i, id, x, z) => { const k = lit[id]; put(i, x, 5.1 - 1.6 * (1 - k), z, 11, 1 - 0.28 * k, 0.12 + 0.83 * k, 0.09 + 0.96 * k, p * (1.5 + 6.5 * k)) }
    sector(0, 'clinexus', -6.4, -4.8); sector(1, 'secureverify', 6.4, -4.8); sector(2, 'shieldcv', 0, -9.5)
    put(3, 0, 6.2, 0.5, 13, 0.72, 0.92, 1, p * (5 + 3 * n)); put(4, -7.6, 3.4, -11, 7, 0.86, 0.95, 1, p * 3.6); put(5, 6.9, 1.9, -11.9, 6.5, 0.3, 1, 0.5, p * 5); put(6, 0, 1.9, -13.6, 8, 0.3, 1, 0.5, p * 4.5)
    if (ride) { const f = (((ride.depth % GAP) + GAP) % GAP) - GAP / 2; put(7, 0, 2.7, 6, 4.4, 0.95, 0.97, 1, 2.3 * ride.lamp); put(8, 2.6, 1.6 + f * 1.6, 5.9, 4.6, 0.8, 0.94, 1, ride.moving * 5 * (1 - Math.abs(f) / GAP * 1.6)); put(9, 0.6, 2.7, -0.6, 7, 1, 0.1, 0.05, ride.top ? 9 * (0.6 + 0.4 * Math.sin(t * 7)) : 0) } else { put(7, 0, 2.6, 1.6, 5, 0.8, 0.94, 1, p * 2.2); put(8, 0, -90, 0, 1, 0, 0, 0, 0); put(9, 0, 5, -5, 14, 0.7, 0.92, 1, p * 2.6 * n) }
    mats.cell.uniforms.uK.value = 0.85 + 0.15 * Math.sin(t * 0.8); live.lit = ride ? 0.34 : lit.main * 0.45; cracks.opacity += (Math.min(1, live.noise * 0.42) - cracks.opacity) * Math.min(1, dt * 14)
  })
  return (
    <group ref={root} position={LAB} visible={false}>
      <Lift mats={kit} parts={world.lab.parts} />
      <group ref={room}>
        <primitive object={group} dispose={null} /><primitive object={glow} dispose={null} /><primitive object={bits} dispose={null} />
        <Patient person={world.game.walkers.list[0].fig.userData.person} /><Core /><Gate /><Screens /><Bench position={BENCH_AT} /><Tanks people={world.dead} />
        <Arm z={-9.9} at={0} white={kit.paint} steel={kit.steel} /><Arm z={-12.1} at={2.4} white={kit.paint} steel={kit.steel} />
        {[[-9.9, -4, HALF, 7.8], [9.9, -4, -HALF, 7.8], [0, -15.9, 0, 11.8]].map(([x, z, ry, w], i) => (
          <group key={i} position={[x, 2, z]} rotation={[0, ry, 0]}>
            <mesh renderOrder={3}><planeGeometry args={[w, 2.1]} /><meshBasicMaterial color="#9fdcec" transparent opacity={0.05} depthWrite={false} fog={false} /></mesh>
            <mesh position={[0, 0, 0.01]} renderOrder={4}><planeGeometry args={[w, 2.1]} /><meshBasicMaterial map={smear} transparent depthWrite={false} fog={false} /></mesh>
            <mesh material={cracks} position={[0, 0, 0.02]} renderOrder={5}><planeGeometry args={[w, 2.1]} /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
