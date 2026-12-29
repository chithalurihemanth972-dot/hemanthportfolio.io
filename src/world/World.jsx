import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { SUN, FOG_DENSITY, makeSky, mood, paintedSky } from './atmosphere.js'
import { live } from '../live.js'
import { LAB, SPOTS } from './places.js'
import { useStore } from '../store.js'
import { Kit } from './build/kit.js'
import { TEXTURE_NAMES, loadSurfaces } from './build/textures.js'
import { bakeLight, makeMaterials } from './build/materials.js'
import { buildCity } from './build/city.js'
import { NAMES, loadPerson } from './figure.js'
import { TIERS, pickTier, remember } from './quality.js'
import { Tiny, Watch, measure, pace, settleOn } from './pace.js'
import Explorer from './Explorer.jsx'
import Rig from './Rig.jsx'
import Hall from './lab/Hall.jsx'
import Shutter from './stations/Shutter.jsx'
import Hideout from './stations/Hideout.jsx'
import Store from './stations/Store.jsx'
import { loadParts } from './lab/parts.js'
import { Vehicles } from './build/vehicles.js'
import { downtown } from './build/downtown.js'
import Fires from './Fires.jsx'
import Signs from './Signs.jsx'
import Title from './Title.jsx'
import { Lab, Lamps, Tower } from './stations/Stations.jsx'
import { Dust, Grass, Ivy, Rubble } from './Scatter.jsx'
import { Glows, Neon, Palms, Sea } from './Coast.jsx'
import { Game } from './game/game.js'

// Things that never move are placed once, and things out of sight are not worked out every frame.
const settle = (o) => { o.updateMatrixWorld(true); o.updateMatrixWorld = () => {} }
const onlySeen = (o) => { const run = o.updateMatrixWorld; let old = true; o.updateMatrixWorld = function (force) { if (this.visible) { run.call(this, force || old); old = false } else old = true } }
// The inside of a room down the street is brought up to date now and then; every frame once someone is near.
const restFar = (o, camera) => { const at = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), run = o.updateMatrixWorld; let n = Math.floor(Math.random() * 10); o.updateMatrixWorld = function (force) { if (at.distanceToSquared(camera.position) < 900 || n++ % 10 === 0) run.call(this, force) } }
const breathe = () => new Promise((r) => setTimeout(r)) // lets the page paint between steps
// Draws everything once behind the loading screen, wherever it is, so nothing has to be sent to the graphics card mid-walk.
// A handful at a time, so the loading screen itself keeps moving.
async function drawAll(gl, scene, roots, eye) {
  const undo = [], people = [], all = []
  for (const r of roots) r?.traverse((o) => {
    if (o.isLOD) { o.autoUpdate = false; undo.push(() => { o.autoUpdate = true }); for (const c of o.children) { const v = c.visible; c.visible = true; undo.push(() => { c.visible = v }) } }
    if (!o.visible && (!o.isMesh || o.isSkinnedMesh)) { o.visible = true; undo.push(() => { o.visible = false }) }
    if (o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true }) }
    if (o.isSkinnedMesh) people.push(o)
    if (o.isMesh || o.isPoints || o.isSprite || o.isLine) { const m = o.layers.mask; o.layers.mask = 0; all.push([o, m]); undo.push(() => { o.layers.mask = m }) }
  })
  try {
    for (let i = 0, size = 4, some; i < all.length; i += some.length) { some = all.slice(i, i + size); const t = performance.now(); for (const [o, m] of some) o.layers.mask = m; gl.shadowMap.needsUpdate = true; gl.render(scene, eye); for (const [o] of some) o.layers.mask = 0; const ms = performance.now() - t; size = Math.max(2, Math.min(40, ms > 24 ? size >> 1 : ms < 12 ? size * 2 : size)); await breathe() }
    for (const m of people) { const p = m.parent.userData.person, was = m.geometry; m.layers.mask = 1; if (p) { m.geometry = was === p.far ? p.geo : p.far; undo.push(() => { m.geometry = was }) } } // the other model of everyone, near or far
    gl.shadowMap.needsUpdate = true; gl.render(scene, eye); await breathe()
  } finally { for (const f of undo.reverse()) f() }
}
// The shaders that turn the sky into light, compiled beside the page instead of in one half-second stop.
async function readySky(gl, pm, sky) {
  const cam = new THREE.PerspectiveCamera(90, 1, 0.1, 500), to = new THREE.WebGLCubeRenderTarget(8, { type: THREE.HalfFloatType }), jobs = [], ready = (o) => { gl.setRenderTarget(to); jobs.push(gl.compileAsync(o, cam)); gl.setRenderTarget(null) }
  ready(sky)
  if (pm._applyPMREM && pm._allocateTarget && pm._cubeMapGenerator) { // three keeps its own blurring shader inside; if that ever changes this part is simply skipped
    const found = new Set(); const G = pm._cubeMapGenerator, real = G.render; pm._setSize(256); const t = pm._allocateTarget(); pm._getSourceTarget(true); G.render = (a, b, mat) => { found.add(mat) }
    try { pm._applyPMREM(t) } finally { G.render = real; t.dispose() }
    for (const m of found) { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); ready(s) }
  }
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 4000))]); to.dispose()
}
// Gets every shader ready a few at a time. The slow part of it runs beside the page.
async function compile(gl, scene, camera) {
  const kinds = new Map(); let t = performance.now()
  scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) kinds.set([o.material.uuid, o.isSkinnedMesh, o.isInstancedMesh, !!o.instanceColor, o.receiveShadow].join(), o) })
  for (const o of kinds.values()) { const kids = o.children; o.children = []; try { gl.compile(o, camera, scene) } finally { o.children = kids } if (performance.now() - t > 9) { await breathe(); t = performance.now() } }
  await gl.compileAsync(scene, camera)
}
// One real frame from each main place: some drivers only finish their work when a view is truly drawn.
async function visit(gl, scene, names) {
  const eye = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 420); eye.rotation.order = 'YXZ'
  for (const n of names) { const S = SPOTS[n]; if (!S) continue; for (const turn of [0, Math.PI]) { eye.position.copy(S.pos); const x = S.look.x - S.pos.x, y = S.look.y - S.pos.y, z = S.look.z - S.pos.z; eye.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z) + turn, 0); eye.updateMatrixWorld(); gl.shadowMap.needsUpdate = true; gl.render(scene, eye); await breathe() } }
}

let built // kept so returning from the resume or plain page is instant
function buildWorld(q) {
  return (built ||= (async () => {
    const steps = TEXTURE_NAMES.length + 19
    let done = 0
    const tick = async (label) => { useStore.setState({ progress: { value: Math.min(0.95, ++done / steps), label } }); await breathe() }
    await Promise.all(['800 40px "Big Shoulders Stencil Variable"', '600 40px "Overpass Variable"'].map((f) => document.fonts.load(f)))
    const kit = new Kit()
    const [tex, city, lab, blocks, wheels] = await Promise.all([
      loadSurfaces({ size: q.textures, flat: q.lite }, () => tick('Loading surfaces')), buildCity(kit, tick, !q.lite), loadParts('/kit/lab.glb'), q.lite ? null : loadParts('/kit/city.glb'), Vehicles.load({ plain: q.lite, small: q.small }),
    ])
    const materials = makeMaterials(tex, tex.grime, q.lite), group = kit.build(materials)
    wheels.grime = tex.grime; const wrecks = wheels.wrecks(city.vehicles)
    if (q.lite) bakeLight(group); else group.add(downtown(blocks, city.towers, tex.grime))
    await tick('Finding the survivors')
    const [hemanth, ...dead] = await Promise.all(NAMES.map((n) => loadPerson(n, { grime: tex.grime, lite: q.lite, small: q.small })))
    await tick('Letting the plants grow')
    await tick('Switching on gravity')
    const game = await Game.create({ city, hemanth, dead, q, tex, wheels })
    return { ...city, group, wrecks, wheels, game, materials, lab, dead, metal: q.lite ? new THREE.MeshLambertMaterial({ map: tex.metal.map, vertexColors: materials.metal.vertexColors }) : materials.metal, rubble: q.lite ? new THREE.MeshLambertMaterial({ map: tex.concrete.map, vertexColors: materials.concrete.vertexColors }) : materials.concrete, materials }
  })())
}

// The sun's shadow area travels with the camera, so nearby shadows stay sharp.
function Sun({ shadow }) {
  const light = useRef(), n = useRef(0), last = useRef(new THREE.Matrix4())
  const [res, reach, every] = shadow || [0, 0, 1]
  const axes = useMemo(() => { const right = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(); return [right, SUN.clone().cross(right)] }, [])
  useFrame(({ camera, gl }) => {
    const l = light.current, f = l.target.position
    l.intensity = mood.indoor ? 0 : 4 * (1 - mood.night * 0.9) * (1 - mood.dark); l.color.lerpColors(DUSK, MOON, mood.night)
    if (!shadow) return
    if (mood.indoor) { n.current = 0; return } // no sun under ground
    const still = last.current.equals(camera.matrixWorld); last.current.copy(camera.matrixWorld) // shadows are redrawn less often than the picture; nobody can tell at night
    if (n.current++ % (Math.max(every, still ? 3 : 2) + pace.rest)) return
    camera.getWorldDirection(f); f.y = 0; f.normalize().multiplyScalar(reach * 0.55).add(camera.position); f.y = 0
    const texel = (reach * 2) / res // snap to whole texels so edges do not crawl
    for (const a of axes) { const d = f.dot(a); f.addScaledVector(a, Math.round(d / texel) * texel - d) }
    l.position.copy(f).addScaledVector(SUN, 130); l.target.updateMatrixWorld()
    gl.shadowMap.needsUpdate = true
  })
  return (
    <directionalLight ref={light} color="#ffbd8a" intensity={4} position={SUN.clone().multiplyScalar(130)} castShadow={!!shadow}
      shadow-mapSize={[res || 1, res || 1]} shadow-bias={-0.0004} shadow-normalBias={0.035}
      shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-near={1} shadow-camera-far={230} />
  )
}

// Soft contact shadow, only needed where real shadows are off.
function Blob({ of }) {
  const ref = useRef()
  const map = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }, [])
  useFrame(() => { const p = of.current; if (p) ref.current.position.set(p.x, 0.06, p.z) })
  return <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.3, 1.3]} /><meshBasicMaterial map={map} transparent depthWrite={false} /></mesh>
}

// Software rendering: draw a slow idle tick, and switch to still pictures if even that is too heavy.
function CpuPace() {
  const invalidate = useThree((s) => s.invalidate), t = useRef({ n: 0, best: 1e4 })
  useEffect(() => { const i = setInterval(invalidate, 160); return () => clearInterval(i) }, [invalidate])
  useFrame(({ gl, scene, camera }) => {
    const c = t.current
    if (c.n > 9) return
    if (c.n < 3 && performance.now() - (c.t0 ||= performance.now()) < 1500) return // let loading settle first
    if (c.n++ < 3) return invalidate()
    const a = performance.now(), px = new Uint8Array(4), ctx = gl.getContext()
    gl.render(scene, camera); ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px) // waits for the picture to finish
    c.best = Math.min(c.best, performance.now() - a)
    if (c.n === 10) { const ms = c.best; console.info(`Software rendering: ${Math.round(ms)} ms a frame`); if (ms > 110 && !/quality=cpu/.test(location.search) && !useStore.getState().live) useStore.getState().worldFailed() } else invalidate()
  })
  return null
}

function Scene({ tier, dpr }) {
  const { gl, scene, camera, setDpr } = useThree()
  const ready = useStore((s) => s.ready)
  const [world, setWorld] = useState(null), [step, setStep] = useState(0), [lit, setLit] = useState(!!TIERS[tier].lite), [error, setError] = useState(null)
  const q = TIERS[tier]
  const sky = useMemo(() => (q.lite ? paintedSky(gl) : makeSky(mood.tint)), [])
  const hemi = useRef(), city = useRef(), roam = useStore((s) => s.view === 'world')
  if (error) throw error
  useFrame(() => { // nightfall
    const n = mood.night; scene.fog.color.copy(mood.tint); const d = 1 - mood.dark * 0.97; hemi.current.intensity = (q.lite ? 2.3 : 1.3) * (1 - n * 0.72) * d; scene.environmentIntensity = 0.8 * (1 - n * 0.78) * d; const I = mood.indoor; if (city.current) city.current.visible = !I; if (I) { hemi.current.intensity = (0.14 + live.lit * 0.62) * d; scene.environmentIntensity = 0.12 * d } hemi.current.color.copy(I ? COLD : SKYLIGHT)
    if (q.lite && world) for (const m of Object.values(world.materials)) m.color.copy(mood.tint).lerp(WHITE, 0.25)
  })

  useEffect(() => { let on = true; buildWorld(q).then((w) => on && setWorld(w)).catch(setError); return () => { on = false } }, [])

  useEffect(() => { // the sky lights the scene and shows up in puddles and glass
    if (q.lite) return
    const s = new THREE.Scene(); s.add(makeSky())
    const floor = new THREE.Mesh(new THREE.CircleGeometry(280, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6f5a4c' })); floor.position.y = -8; s.add(floor)
    const pm = new THREE.PMREMGenerator(gl); let rt, on = true
    readySky(gl, pm, s).catch(() => {}).then(() => { if (!on) return; rt = pm.fromScene(s, 0, 0.1, 500); scene.environment = rt.texture; scene.environmentIntensity = 0.8; setLit(true) })
    return () => { on = false; scene.environment = null; rt?.dispose(); pm.dispose() }
  }, [gl, scene, q.lite])

  // The street is put together a piece at a time, so the opening screen never stops.
  useEffect(() => { if (!world || step >= PIECES) return; const t = setTimeout(() => setStep(step + 1)); return () => clearTimeout(t) }, [world, step])
  const whole = !!world && lit && step >= PIECES
  useEffect(() => {
    if (!whole) return
    let on = true
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true
    settle(world.group); settle(world.wrecks); for (const o of [city.current, live.hall, ...world.game.walkers.list.map((z) => z.fig), ...world.game.horde.list.map((z) => z.fig)]) if (o && !o.userData.seen) { o.userData.seen = true; onlySeen(o) }
    for (const o of city.current.children) { let n = 0; o.traverse(() => n++); if (n > 25 && o !== world.group && o !== world.wrecks && !o.userData.rest) { o.userData.rest = true; restFar(o, camera) } }
    // Nothing is drawn until the shaders are compiled in parallel; drawing earlier would freeze the page.
    for (const t of world.wheels.pictures) gl.initTexture(t) // now, not when the first car comes into view
    const warm = async () => { // one look at everything behind the loading screen, so its pictures and shapes are on the card before anyone gets there
      await compile(gl, scene, camera); if (!on || q.lite || !live.hall) return
      const hall = live.hall, street = city.current, body = world.game.body, was = body.position.clone(), eye = new THREE.PerspectiveCamera(100, 1.6, 0.1, 80); eye.position.set(LAB[0], 2, LAB[2] + 3.6); eye.updateMatrixWorld()
      try {
        await drawAll(gl, scene, [street, world.game.group], camera); await visit(gl, scene, ['home', 'home-about', 'home-skills', 'home-projects', 'home-contact', 'about', 'skills', 'contact'])
        street.visible = false; hall.visible = true; await drawAll(gl, scene, [hall], eye); await visit(gl, scene, ['projects', 'more'])
        world.tiny = new Tiny([street, hall])
        const ms = await measure(gl, scene, () => gl.setPixelRatio(dpr * pace.dpr), world.tiny, { onHall: (i) => { street.visible = !i; hall.visible = i } })
        if (!/quality=/.test(location.search)) { remember(!q.small && pace.at >= 3); if (ms > 60) return useStore.getState().worldFailed() } // even the lightest picture crawls: photographs of the same places are better
        setDpr(dpr * pace.dpr)
      } finally { street.visible = true; hall.visible = false; body.position.copy(was) }
    }
    warm().catch((e) => console.warn('Warm-up skipped', e)).then(() => on && useStore.setState({ ready: true, progress: { value: 1, label: 'Ready' } }))
    return () => { on = false }
  }, [whole, gl, scene, camera])

  return (
    <>
      <fogExp2 attach="fog" args={['#ffffff', FOG_DENSITY]} />
      <hemisphereLight ref={hemi} args={['#c4bdb4', '#6e5a4a', q.lite ? 2.3 : 1.3]} />
      <Sun shadow={q.shadow} />
      {world && (
        <>
          <group ref={city}>
          <primitive object={sky} position={[0, 0, -40]} />
          <primitive object={world.group} dispose={null} /><primitive object={world.wrecks} dispose={null} />
          {step > 0 && <><Rubble piles={world.piles} material={world.rubble} /><Grass spots={world.grass} share={q.grass} lite={q.lite} /></>}
          {step > 1 && <Ivy walls={world.ivy} share={q.ivy} />}
          {step > 2 && <>{q.dust > 0 && <Dust count={q.dust} />}<Sea lite={q.lite} /><Palms list={world.palms} lite={q.lite} /></>}
          {step > 3 && <><Neon list={world.neon} /><Glows list={world.glows} /><Fires /></>}
          {step > 4 && <Shutter />}{step > 5 && <Hideout />}{step > 6 && <Lab />}{step > 7 && <Store />}{step > 8 && <Tower />}{step > 9 && <Title lite={q.lite} />}
          </group>
          {step > 10 && <Hall world={world} lite={q.lite} />}<Lamps />
          <primitive object={world.game.group} dispose={null} />{step > 11 && (roam ? <Explorer game={world.game} idle={q.lite} /> : <Rig game={world.game} idle={q.lite} />)}
          {roam && !q.shadow && <Blob of={blobAt} />}
          {roam && <Signs />}
          {ready && (q.lite ? <CpuPace /> : <Pace dpr={dpr} tiny={world.tiny} />)}
        </>
      )}
    </>
  )
}
const PIECES = 12
const COLD = new THREE.Color('#b9d3dd'), SKYLIGHT = new THREE.Color('#c4bdb4')
const WHITE = new THREE.Color(1, 1, 1), DUSK = new THREE.Color('#ffb27a'), MOON = new THREE.Color('#b9b2aa')
const blobAt = { get current() { return live } }

// After the check behind the opening screen: keep an eye on the real thing. Changing the sharpness blinks, so that waits until the screen is dark anyway.
function Pace({ dpr, tiny }) {
  const setDpr = useThree((s) => s.setDpr), watch = useMemo(() => new Watch(), [])
  useFrame(({ camera }, dt) => { watch.frame(dt); tiny?.update(camera); if (watch.hopeless && live.cover && !/quality=/.test(location.search)) return useStore.getState().worldFailed(); if (pace.want !== pace.at && live.cover) { settleOn(pace.want); setDpr(dpr * pace.dpr) } })
  return null
}

export default function World() {
  const [tier] = useState(pickTier)
  if (!tier) throw new Error('WebGL2 is not available')
  const ready = useStore((s) => s.ready)
  const q = TIERS[tier]
  useEffect(() => { useStore.setState({ lite: !!q.lite }) }, [q])
  const dpr = Math.min(devicePixelRatio, q.dpr)
  return (
    <Canvas
      className="!absolute inset-0 touch-none" frameloop={!ready ? 'never' : q.lite ? 'demand' : 'always'} shadows={q.shadow ? 'percentage' : false} dpr={dpr * pace.dpr}
      camera={{ fov: 56, near: 0.1, far: 420 }} gl={{ antialias: q.antialias, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.8; gl.debug.checkShaderErrors = import.meta.env.DEV; if (import.meta.env.DEV) { window.__gl = gl; window.__scene = scene; window.__tier = tier } }}
      style={{ opacity: ready ? 1 : 0, transition: 'opacity 1.2s' }}
    >
      <Scene tier={tier} dpr={dpr} />
    </Canvas>
  )
}
