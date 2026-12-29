import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Car, Footprints, Hand, Map as MapIcon, Volume2, VolumeX, X } from 'lucide-react'
import { BOUNDS, DOORS, LOTS, ROADS, SHORE, STOPS, YARDS } from '../citymap.js'
import { live } from '../live.js'
import { LOCATIONS, useStore } from '../store.js'

const C = { land: '#38332e', road: '#8f867c', yard: '#494239', block: '#211e1b', open: '#6b5440', sand: '#d9b98a', sea: '#2b6f86', route: '#ff5fa2', bone: '#fff1e4' }
const STATIONS = LOCATIONS.filter((l) => l.id !== 'city')
const coarse = () => matchMedia('(pointer: coarse)').matches

// The city drawn once, at k pixels per metre, then reused by the radar and the full map.
const PAD = 30, SEA = 60, VIEW = { x: BOUNDS.x0 - PAD, z: BOUNDS.z0 - PAD, w: BOUNDS.x1 - BOUNDS.x0 + PAD + SEA, h: BOUNDS.z1 - BOUNDS.z0 + PAD * 2 }
const charts = {}
function chart(k) {
  if (charts[k]) return charts[k]
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = VIEW.w * k; c.height = VIEW.h * k
  g.scale(k, k); g.translate(-VIEW.x, -VIEW.z)
  const rect = ([a, b, z0, z1], color, r = 0) => { g.fillStyle = color; g.beginPath(); g.roundRect(a, z0, b - a, z1 - z0, r); g.fill() }
  rect([VIEW.x, 70, VIEW.z, VIEW.z + VIEW.h], C.land); rect([70, SHORE, VIEW.z, VIEW.z + VIEW.h], C.sand); rect([SHORE, VIEW.x + VIEW.w, VIEW.z, VIEW.z + VIEW.h], C.sea)
  rect([-34, 34, -142, -108], '#4d4a4a')
  for (const y of YARDS) rect(y, C.yard); for (const r of ROADS) rect(r, C.road)
  for (const l of LOTS) rect([l.rect[0] + 0.4, l.rect[1] - 0.4, l.rect[2] + 0.4, l.rect[3] - 0.4], l.st ? C.open : C.block, 0.8)
  g.fillStyle = '#6a5a74'; g.fillRect(-70, -39.4, 64.8, 8.8); g.fillRect(7.6, -39.4, 39.4, 8.800)
  return (charts[k] = c)
}
const arrow = (g, s) => { g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath() }
const dot = (g, x, y, r, fill, line = '#1a1322', w = 1.5) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = w; g.strokeStyle = line; g.stroke() } }

function Radar() {
  const ref = useRef(), bar = useRef()
  useEffect(() => {
    const el = ref.current, g = el.getContext('2d'), d = Math.min(2, devicePixelRatio), K = 4, img = chart(K)
    const W = 236, H = 156; el.width = W * d; el.height = H * d
    let id, last = 0, zoom = 1.7
    const draw = (now) => {
      id = requestAnimationFrame(draw)
      if (now - last < 30) return
      last = now
      const s = useStore.getState(), k = (zoom += ((s.driving ? 1.15 : 1.75) - zoom) * 0.05), turn = live.look - Math.PI // up is where you look
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = C.land; g.fillRect(0, 0, W, H)
      g.save(); g.translate(W / 2, H * 0.6); g.rotate(turn); g.scale(k, k); g.translate(-live.x, -live.z)
      g.drawImage(img, VIEW.x, VIEW.z, VIEW.w, VIEW.h)
      if (live.route?.length > 1) { g.strokeStyle = C.route; g.lineWidth = 3.4 / k; g.lineJoin = g.lineCap = 'round'; g.beginPath(); live.route.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke() }
      for (const c of live.cars) dot(g, c.track.p.x, c.track.p.z, 3.2 / k, c.paint, '#1a1322', 1 / k)
      for (const z of live.foes) if (z.state !== 'gone' && z.state !== 'dead') dot(g, z.track.p.x, z.track.p.z, 2.7 / k, z.state === 'chase' ? '#ff4040' : '#a8434f', null)
      g.restore()
      // Stations stay pinned to the edge when they are out of range.
      const pin = (x, z, color, text) => {
        const dx = (x - live.x) * k, dz = (z - live.z) * k, cs = Math.cos(turn), sn = Math.sin(turn); let px = dx * cs - dz * sn, py = dx * sn + dz * cs
        px = Math.max(-W / 2 + 13, Math.min(W / 2 - 13, px)) + W / 2; py = Math.max(13, Math.min(H - 13, py + H * 0.6))
        dot(g, px, py, 9, color); g.fillStyle = '#1a1322'; g.font = '800 12px "Overpass Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, px, py + 1)
      }
      for (const l of STATIONS) pin(...DOORS[l.id], s.visited.includes(l.id) ? '#bcaec4' : '#ffc857', l.nav[0])
      if (s.waypoint) pin(...s.waypoint, C.route, '')
      g.save(); g.translate(W / 2, H * 0.6); g.rotate(turn + Math.PI - live.yaw); arrow(g, 9); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#1a1322'; g.stroke(); g.restore()
      bar.current.style.transform = `scaleX(${live.health / 100})`; bar.current.style.background = live.health < 35 ? '#ff4a55' : '#5fd08c'
    }
    id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <button onClick={() => useStore.getState().setMap(true)} aria-label="Open the map" className="block overflow-hidden rounded-[6px] border-2 border-night/80 bg-night/80 max-md:origin-bottom-left max-md:scale-[0.68]">
      <canvas ref={ref} style={{ width: 236, height: 156 }} className="block" />
      <span className="block h-2 bg-night p-[2px]"><span ref={bar} role="img" aria-label="Health" className="block h-full origin-left rounded-full" /></span>
    </button>
  )
}

// Red edge when hurt, and speed. Drawn outside React because they change every frame.
function Gauges() {
  const hurt = useRef(), speed = useRef(), box = useRef()
  useEffect(() => {
    let id
    const tick = () => {
      id = requestAnimationFrame(tick)
      const now = performance.now(), s = useStore.getState()
      hurt.current.style.opacity = Math.max(live.health < 35 ? 0.45 : 0, 0.85 - (now - live.hitAt) / 700)
      box.current.style.opacity = s.driving ? 1 : 0; speed.current.textContent = Math.round(live.speed * 3.6)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <>
      <div ref={hurt} aria-hidden className="pointer-events-none absolute inset-0 z-10" style={{ opacity: 0, background: 'radial-gradient(110% 90% at 50% 50%, transparent 55%, rgb(190 20 50 / 0.6) 100%)' }} />
      <p ref={box} aria-hidden className="pointer-events-none absolute bottom-7 right-8 z-20 text-right leading-none max-md:bottom-40 max-md:right-5" style={{ opacity: 0, textShadow: '0 2px 8px #1a1322' }}><span ref={speed} className="font-stencil text-6xl font-extrabold tabular-nums" /> <span className="text-lg font-semibold">km/h</span></p>
    </>
  )
}

function Status() {
  const visited = useStore((s) => s.visited), waypoint = useStore((s) => s.waypoint)
  const next = STATIONS.find((l) => !visited.includes(l.id))
  return (
    <>
      <p className="pointer-events-none absolute left-4 top-20 z-10 max-w-[19rem] leading-snug md:left-8" style={{ textShadow: '0 1px 6px #1a1322' }}>
        {waypoint ? 'Follow the pink line to your waypoint.' : next ? <>Next stop: <b>{next.sign}</b>, for {next.holds.toLowerCase()}.</> : 'You have seen every stop. Take a car to the beach.'}
      </p>
    </>
  )
}

export function GameHud() {
  const panel = useStore((s) => s.panel), stills = useStore((s) => s.stills), map = useStore((s) => s.map), downed = useStore((s) => s.downed), setMap = useStore((s) => s.setMap)
  if (panel || map) return null
  return (
    <>
      <div className="absolute bottom-4 left-4 z-20 md:bottom-7 md:left-8">
        {stills ? <button className="btn btn-line" onClick={() => setMap(true)}><MapIcon size={18} aria-hidden />Map</button> : <Radar />}
      </div>
      {!stills && <><Gauges /><Status /><Touch /></>}
      <AnimatePresence>{downed && (
        <motion.div key="down" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} role="status" className="pointer-events-none absolute inset-0 z-20 grid place-content-center bg-night/60 text-center backdrop-grayscale">
          <p className="font-stencil text-[clamp(3.5rem,11vw,9rem)] font-black uppercase leading-none text-ember">Overrun</p><p className="mt-2 text-xl">Taking you back to the nearest safe spot.</p>
        </motion.div>
      )}</AnimatePresence>
    </>
  )
}

// Touch controls: stick to move, buttons for the rest.
function Touch() {
  const [knob, setKnob] = useState([0, 0]), driving = useStore((s) => s.driving)
  const set = (x, y) => { setKnob([x, y]); live.stick.r = x; live.stick.f = -y }
  useEffect(() => () => { live.stick.f = live.stick.r = 0; live.hand = false }, [])
  if (!coarse()) return null
  const move = (e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const b = e.currentTarget.getBoundingClientRect(); let x = ((e.clientX - b.left) / b.width) * 2 - 1, y = ((e.clientY - b.top) / b.height) * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } set(x, y) }
  const hold = (on, off) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); live.audio?.wake(); on() }, onPointerUp: off, onPointerCancel: off })
  const round = 'pointer-events-auto grid size-14 touch-none place-items-center rounded-full border-2 border-bone/50 bg-night/55 font-semibold active:bg-blood'
  return (
    <div className="pointer-events-none absolute bottom-5 right-4 z-20 flex items-end gap-3">
      <div className="flex flex-col gap-2">
        {driving ? <><button className={round} aria-label="Handbrake" {...hold(() => (live.hand = true), () => (live.hand = false))}>Drift</button><button className={round} aria-label="Get out" onClick={() => live.game?.toggleCar()}><Car size={22} /></button></>
          : <><button className={round} aria-label="Shove" onClick={() => live.game?.push()}><Hand size={24} /></button><button className={round} aria-label="Jump" onClick={() => live.game?.player.jump()}><Footprints size={22} /></button></>}
      </div>
      <div role="application" aria-label="Movement stick" className="pointer-events-auto relative size-28 touch-none rounded-full border-2 border-bone/40 bg-night/45" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); live.audio?.wake(); move(e) }} onPointerMove={move} onPointerUp={() => set(0, 0)} onPointerCancel={() => set(0, 0)}>
        <span className="pointer-events-none absolute left-1/2 top-1/2 size-12 rounded-full bg-bone/80" style={{ transform: `translate(calc(-50% + ${knob[0] * 32}px), calc(-50% + ${knob[1] * 32}px))` }} />
      </div>
    </div>
  )
}

const KEYS = [['W A S D', 'Walk or drive'], ['Shift', 'Sprint'], ['Space', 'Jump, or handbrake'], ['F', 'Get in or out of a car'], ['E', 'Use, read, open'], ['Mouse', 'Point the torch'], ['Q', 'Shove'], ['M', 'Map']]

// Full map. Click anywhere to set a waypoint, or pick a stop to go straight there.
export function CityMap() {
  const on = useStore((s) => s.map)
  return <AnimatePresence>{on && <Sheet key="map" />}</AnimatePresence>
}
function Sheet() {
  const waypoint = useStore((s) => s.waypoint), visited = useStore((s) => s.visited), stills = useStore((s) => s.stills), foes = useStore((s) => s.foes), muted = useStore((s) => s.muted)
  const { setMap, setWaypoint, go, setFoes, setMuted, setStills } = useStore.getState()
  const box = useRef(), [route, setRoute] = useState(live.route)
  const picture = useMemo(() => chart(4).toDataURL(), [])
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { // the world is paused here, so work the new route out on demand
    const g = live.game; if (stills || !g) return
    g.route = 0; g.chart(0, useStore.getState()); setRoute(live.route)
  }, [waypoint, stills])
  const pick = (e) => { const b = e.currentTarget.getBoundingClientRect(), x = VIEW.x + ((e.clientX - b.left) / b.width) * VIEW.w, z = VIEW.z + ((e.clientY - b.top) / b.height) * VIEW.h; setWaypoint([Math.max(-70, Math.min(84, x)), Math.max(-138, Math.min(68, z))]) }
  const nav = live.game?.nav, spot = waypoint && nav ? waypoint : null
  return (
    <motion.section ref={box} tabIndex={-1} aria-label="City map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="absolute inset-0 z-40 flex flex-col gap-4 overflow-y-auto bg-night p-4 outline-none md:flex-row md:gap-8 md:p-8">
      <svg viewBox={`${VIEW.x} ${VIEW.z} ${VIEW.w} ${VIEW.h}`} onClick={stills ? undefined : pick} className={`mx-auto max-h-[62dvh] w-full rounded-[6px] md:h-full md:max-h-none md:w-auto md:flex-none ${stills ? '' : 'cursor-crosshair'}`} role="img" aria-label="Map of the city, with four stops marked">
        <image href={picture} x={VIEW.x} y={VIEW.z} width={VIEW.w} height={VIEW.h} />
        <text x="104" y="-20" fill="#cdeaf0" fontSize="9" fontWeight="700" textAnchor="middle" transform="rotate(90 104 -20)">Ocean</text>
        {route?.length > 1 && <polyline points={route.map((p) => p.join()).join(' ')} fill="none" stroke={C.route} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />}
        {!stills && live.cars.map((c) => <rect key={c.id} x={c.track.p.x - 1.6} y={c.track.p.z - 2.6} width="3.2" height="5.2" rx="1.2" fill={c.paint} stroke="#1a1322" strokeWidth="0.6" />)}
        {STATIONS.map((l) => (
          <g key={l.id} onClick={(e) => { e.stopPropagation(); go(l.id) }} className="cursor-pointer">
            <circle cx={STOPS[l.id][0]} cy={STOPS[l.id][1]} r="6.2" fill={visited.includes(l.id) ? '#bcaec4' : '#ffc857'} stroke="#1a1322" strokeWidth="1.2" />
            <text x={STOPS[l.id][0]} y={STOPS[l.id][1] + 2.7} textAnchor="middle" fontSize="7.500" fontWeight="800" fill="#1a1322">{l.nav[0]}</text>
          </g>
        ))}
        {spot && <g transform={`translate(${spot[0]} ${spot[1]})`}><circle r="4" fill={C.route} stroke="#fff" strokeWidth="1.2" /></g>}
        {!stills && <path transform={`translate(${live.x} ${live.z}) rotate(${180 - (live.yaw * 180) / Math.PI})`} d="M0-7 5 6 0 3-5 6Z" fill="#fff" stroke="#1a1322" strokeWidth="1.2" />}
      </svg>
      <div className="flex min-w-0 flex-1 flex-col md:max-w-md">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-stencil text-5xl font-extrabold leading-none">Map</h2><p className="mt-3 text-dust">{stills ? 'Pick a stop to open it.' : 'Pick any point to set a waypoint, or pick a stop to go straight there.'}</p></div>
          <button className="btn btn-line px-3" onClick={() => setMap(false)} aria-label="Close map"><X size={20} /></button>
        </div>
        <ul className="mt-5 divide-y divide-bone/15 border-y border-bone/15">
          {STATIONS.map((l) => <li key={l.id}><button onClick={() => go(l.id)} className="flex w-full items-center gap-3 px-1 py-2.5 text-left hover:bg-ash/60"><span className="grid size-8 flex-none place-items-center rounded-full pt-0.5 font-extrabold text-night" style={{ background: visited.includes(l.id) ? '#bcaec4' : '#ffc857' }}>{l.nav[0]}</span><span className="leading-tight"><b className="text-lg">{l.nav}</b><br /><span className="text-dust">{l.sign}</span></span></button></li>)}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          {!stills && waypoint && <button className="btn btn-line" onClick={() => setWaypoint(null)}>Clear waypoint</button>}
          {!stills && <button className="btn btn-line" aria-pressed={foes} onClick={() => setFoes(!foes)}>Infected: {foes ? 'on' : 'off'}</button>}
          {!stills && <button className="btn btn-line" aria-pressed={!muted} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}Sound: {muted ? 'off' : 'on'}</button>}
          <button className="btn btn-line" onClick={() => setStills(!stills)}>{stills ? 'Use live 3D' : 'Use still pictures'}</button>
        </div>
        {!stills && !coarse() && <dl className="mt-6 grid grid-cols-[auto_1fr_auto_1fr] gap-x-4 gap-y-1.5">{KEYS.map(([k, t]) => <div key={k} className="contents"><dt className="font-bold">{k}</dt><dd className="text-bone/85">{t}</dd></div>)}</dl>}
      </div>
    </motion.section>
  )
}
