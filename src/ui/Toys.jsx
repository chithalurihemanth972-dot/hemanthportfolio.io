import { useEffect, useRef, useState } from 'react'
import { live } from '../live.js'
import { reducedMotion } from '../store.js'

// Small playable pictures of what the smaller projects do. Illustrations, not the real software.
function useCanvas(draw) {
  const ref = useRef(), fn = useRef(draw); fn.current = draw
  useEffect(() => {
    const el = ref.current, g = el.getContext('2d'); let id, last = performance.now()
    const run = (now) => {
      id = requestAnimationFrame(run); const d = Math.min(2, devicePixelRatio), W = el.clientWidth, H = el.clientHeight, dt = Math.min(0.05, (now - last) / 1000); last = now
      if (el.width !== Math.round(W * d) || el.height !== Math.round(H * d)) { el.width = Math.round(W * d); el.height = Math.round(H * d) }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); fn.current(g, W, H, dt, now / 1000)
    }
    id = requestAnimationFrame(run); return () => cancelAnimationFrame(id)
  }, [])
  return ref
}
// What the toy is doing, for the machine on the workbench to copy.
export function useToy(value) { useEffect(() => { live.toy = value }); useEffect(() => () => { live.toy = null }, []) }
const at = (e) => { const r = e.currentTarget.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
const box = 'mt-3 block h-[12rem] w-full touch-none rounded-[4px] bg-char md:h-[min(17rem,26svh)]'

// Draw a line and the robot follows it, steering by the nearest point ahead.
function Line() {
  useToy({ id: 'line-follower' })
  const s = useRef({ pts: null, x: 0, y: 0, a: 0, i: 0, down: false }).current
  const ref = useCanvas((g, W, H, dt) => {
    if (!s.pts) { s.pts = Array.from({ length: 90 }, (_, i) => { const u = i / 89; return [W * (0.06 + u * 0.86), H * (0.5 + Math.sin(u * 8.5) * 0.3)] }); [s.x, s.y] = s.pts[0] }
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#f7ece1'; g.lineWidth = 9; g.beginPath(); for (const p of s.pts) g.lineTo(...p); g.stroke()
    const n = s.pts.length
    if (n > 4 && !s.down) {
      while (s.i < n - 1 && Math.hypot(s.pts[s.i][0] - s.x, s.pts[s.i][1] - s.y) < 16) s.i++
      const t = s.pts[s.i], want = Math.atan2(t[1] - s.y, t[0] - s.x), d = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a))
      s.a += Math.max(-7 * dt, Math.min(7 * dt, d)); const v = (reducedMotion() ? 40 : 125) * (1 - Math.min(0.7, Math.abs(d) * 0.6)); s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt
      if (s.i >= n - 1 && Math.hypot(t[0] - s.x, t[1] - s.y) < 18) { s.pts.reverse(); s.i = 0 }
    }
    live.toy = { id: 'line-follower', pts: s.pts.map(([x, y]) => [x / W, y / H]), x: s.x / W, y: s.y / H, a: s.a }
    g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.fillStyle = '#11100f'; for (const y of [-13, 8]) g.fillRect(-11, y, 17, 5)
    g.fillStyle = '#c22a41'; g.beginPath(); g.roundRect(-14, -9, 28, 18, 4); g.fill(); g.fillStyle = '#ffb25c'; for (const y of [-5, 0, 5]) { g.beginPath(); g.arc(11, y, 1.9, 0, 7); g.fill() } g.restore()
  })
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); s.down = true; s.pts = [at(e)]; live.audio.click() }
  const move = (e) => { if (!s.down) return; const p = at(e), q = s.pts.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 6) s.pts.push(p) }
  const up = () => { if (!s.down) return; s.down = false; if (s.pts.length < 5) s.pts = null; else { [s.x, s.y] = s.pts[0]; s.a = Math.atan2(s.pts[1][1] - s.y, s.pts[1][0] - s.x) } s.i = 0; live.audio.good(1) }
  return <><p className="font-semibold">Draw a track. The robot follows it.</p><canvas ref={ref} className={`${box} cursor-crosshair`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Drawing pad with a line-following robot" /></>
}

// Fires break out. Hold the pointer on one to put it out.
function Fire() {
  useToy({ id: 'agnirakshak', fires: [], at: null })
  const s = useRef({ fires: [], drops: [], p: null, next: 0 }).current, [out, setOut] = useState(0)
  const ref = useCanvas((g, W, H, dt, t) => {
    if ((s.next -= dt) < 0 && s.fires.length < 4) { s.next = 1.1; s.fires.push({ x: W * (0.12 + Math.random() * 0.76), h: 0.5, k: Math.random() * 9 }) }
    g.fillStyle = '#3f3934'; g.fillRect(0, H - 14, W, 14)
    for (const f of s.fires) {
      f.h = Math.min(1.25, f.h + dt * 0.14)
      if (s.p && Math.abs(s.p[0] - f.x) < 34) { f.h -= dt * 1.5; if (f.h < 0.1) { f.gone = true; setOut((n) => n + 1); live.audio.good(0) } }
      for (const [w, c] of [[1, '#c22a41'], [0.66, '#ff8a3c'], [0.34, '#ffe2a0']]) { const r = 25 * w * f.h, h = 88 * f.h * (0.55 + w * 0.45), q = Math.sin(t * 9 + f.k) * 7 * w; g.fillStyle = c; g.beginPath(); g.moveTo(f.x - r, H - 14); g.quadraticCurveTo(f.x - r * 1.15, H - 14 - h * 0.45, f.x + q, H - 14 - h); g.quadraticCurveTo(f.x + r * 1.15, H - 14 - h * 0.45, f.x + r, H - 14); g.fill() }
    }
    s.fires = s.fires.filter((f) => !f.gone); live.toy = { id: 'agnirakshak', fires: s.fires.map((f) => ({ x: f.x / W, h: f.h })), at: s.p ? s.p[0] / W : null }
    if (s.p) for (let i = 0; i < 5; i++) s.drops.push({ x: s.p[0], y: 10, vx: (Math.random() - 0.5) * 95, vy: 130 + Math.random() * 90 })
    g.fillStyle = 'rgba(190,232,255,.85)'; for (const d of s.drops) { d.vy += 460 * dt; d.x += d.vx * dt; d.y += d.vy * dt; g.fillRect(d.x, d.y, 2, 8) } s.drops = s.drops.filter((d) => d.y < H - 12)
    g.fillStyle = '#c4bab0'; g.fillRect(0, 0, W, 6); const x = s.p ? s.p[0] : W / 2; g.fillStyle = '#f7ece1'; g.fillRect(x - 9, 0, 18, 12)
  })
  const move = (e) => { if (s.p) s.p = at(e) }, stop = () => { s.p = null }
  return <><p className="font-semibold">Hold over a fire to put it out. {out > 0 && `${out} out.`}</p><canvas ref={ref} className={box} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); s.p = at(e) }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} aria-label="Fires and a sprinkler you can move" /></>
}

const WHO = [['#e0a878', '#2a2230', 1], ['#b87b52', '#11100f', 1], ['#9aa88c', '#3c4438', 0], ['#c98d62', '#5a2f22', 1]]
function Faces() {
  const [hit, setHit] = useState(null), tap = (i) => { setHit(i); WHO[i][2] ? live.audio.good(1) : live.audio.wrong() }, bad = hit != null && !WHO[hit][2]
  useToy({ id: 'face-security', hit })
  return (
    <>
      <p className="font-semibold">Someone is at the door. Check each face.</p>
      <div className={`${box} grid grid-cols-4 items-end gap-2 overflow-hidden px-3 transition-colors ${bad ? '!bg-blood' : ''}`}>
        {WHO.map(([skin, hair, known], i) => (
          <button key={i} onClick={() => tap(i)} aria-label={`Check face ${i + 1}`} className="relative">
            <svg viewBox="0 0 80 110" className="block w-full"><path d="M8 110c2-34 62-34 64 0z" fill={known ? '#3f3934' : '#5b4a3a'} /><rect x="32" y="62" width="16" height="18" fill={skin} /><ellipse cx="40" cy="46" rx="20" ry="25" fill={skin} /><path d="M19 44c-3-34 45-34 42 0-5-14-12-18-21-18s-16 5-21 18z" fill={hair} /><circle cx="32" cy="47" r="2.600" fill={known ? '#11100f' : '#ffe2a0'} /><circle cx="48" cy="47" r="2.600" fill={known ? '#11100f' : '#ffe2a0'} /><path d={known ? 'M33 59q7 5 14 0' : 'M31 58h18v6H31z'} stroke="#5a2a2a" strokeWidth="2" fill={known ? 'none' : '#5a1020'} />
              {hit === i && <rect x="14" y="14" width="52" height="60" fill="none" stroke={known ? '#a9c777' : '#fff'} strokeWidth="3" />}</svg>
          </button>
        ))}
      </div>
      <p role="status" className="mt-2 min-h-6">{hit == null ? 'Pick a face.' : bad ? 'Unknown face. Siren on, picture saved.' : 'Registered. Let them in.'}</p>
    </>
  )
}

const PLANTS = Array.from({ length: 15 }, (_, i) => ({ x: 7 + (i % 5) * 21 + ((i * 7) % 5), y: 24 + Math.floor(i / 5) * 31 + ((i * 3) % 6), weed: [1, 4, 7, 10, 13].includes(i) }))
function Weeds() {
  const [seen, setSeen] = useState([]), left = 5 - seen.filter((i) => PLANTS[i].weed).length
  useToy({ id: 'weed-detection', seen })
  const tap = (i) => { if (seen.includes(i)) return; setSeen([...seen, i]); PLANTS[i].weed ? live.audio.good(5 - left) : live.audio.click() }
  return (
    <>
      <p className="font-semibold">{left ? `Five weeds are hiding in this crop. ${left} left.` : 'Field clear.'} {!left && <button className="link" onClick={() => setSeen([])}>Start again</button>}</p>
      <div className={`${box} relative overflow-hidden !bg-[#3a2c26]`}>
        {PLANTS.map((p, i) => (
          <button key={i} onClick={() => tap(i)} aria-label={`Plant ${i + 1}${seen.includes(i) ? (p.weed ? ', weed' : ', crop') : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} className={`absolute size-12 -translate-x-1/2 -translate-y-1/2 ${seen.includes(i) ? (p.weed ? 'outline-3 outline-blood' : 'outline-3 outline-rot') : ''}`}>
            <svg viewBox="0 0 40 40" className="block" aria-hidden>{p.weed ? [0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M20 20l-2.500-7 2.500-10 2.500 10z" fill="#7f9a4a" transform={`rotate(${a} 20 20)`} />) : [0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="20" cy="10" rx="5" ry="9" fill="#6fae55" transform={`rotate(${a} 20 20)`} />)}<circle cx="20" cy="20" r="3" fill={p.weed ? '#d9c06a' : '#4c7f3c'} /></svg>
          </button>
        ))}
      </div>
    </>
  )
}

const STEPS = [['Find', 'A YOLO model finds the name, number and address.'], ['Crop', 'Each region is cut out and turned to greyscale.'], ['Read', 'EasyOCR turns each piece into text.']]
function Ocr() {
  const [n, setN] = useState(0), rows = [['A. Sample Person', 24], ['4821 7730 1906', 56], ['12 Example Road', 88]]
  useToy({ id: 'ocr-pipeline', n })
  return (
    <>
      <p role="status" className="font-semibold">{STEPS[n][1]}</p>
      <svg viewBox="0 0 300 120" className={`${box} !h-[10rem] md:!h-[min(15rem,25svh)]`} role="img" aria-label={STEPS[n][1]}>
        <g style={{ transition: 'opacity .4s', opacity: n ? 0.12 : 1 }}><rect x="40" y="8" width="220" height="104" rx="6" fill="#ddd3c2" /><rect x="52" y="24" width="50" height="62" fill="#a99d8c" /></g>
        {rows.map(([text, y], i) => <g key={text} style={{ transition: 'transform .5s', transform: n ? `translate(${[-66, -66, -66][i]}px, ${[0, 0, 0][i]}px)` : 'none' }}><rect x="112" y={y - 8} width="136" height="22" fill={n ? '#8b8b8b' : '#ddd3c2'} stroke="#c22a41" strokeWidth="2" /><text x="119" y={y + 8} fontSize="14" fontWeight="700" fill="#2a2230">{text}</text></g>)}
        {n === 2 && rows.map(([text, y]) => <text key={text} x="194" y={y + 8} fontSize="13" fontWeight="650" fill="#ffb25c">{text}</text>)}
      </svg>
      <div className="mt-2 flex items-center gap-2">{STEPS.map(([s], i) => <button key={s} aria-pressed={n === i} onClick={() => { setN(i); live.audio.good(i) }} className={`btn ${n === i ? 'bg-bone text-night' : 'btn-line'}`}>{s}</button>)}</div>
    </>
  )
}

export const TOYS = { 'line-follower': Line, 'face-security': Faces, 'ocr-pipeline': Ocr, agnirakshak: Fire, 'weed-detection': Weeds }

// The loose parts of a machine: labels with weight that can be picked up and thrown.
export function Spill({ items, onPick, picked, fitted }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current, chips = [...el.children]; let id, last = performance.now(), hold = null, awake = last, calm = 0
    const list = chips.map((n, i) => { const w = n.offsetWidth, h = n.offsetHeight, W = el.clientWidth; return { n, w, h, x: Math.min(W - w, 10 + ((i * 137) % Math.max(1, W - w - 10))), y: -h - i * 62, vx: ((i * 53) % 160) - 80, vy: 0 } })
    const put = (b) => { b.n.style.transform = `translate(${b.x}px, ${b.y}px)` }
    if (reducedMotion()) { let x = 0, y = 8; for (const b of list) { if (x + b.w > el.clientWidth) { x = 0; y += b.h + 8 } b.x = x; b.y = y; put(b); x += b.w + 8 } return }
    const step = (dt) => {
      const W = el.clientWidth, H = el.clientHeight
      for (const b of list) { if (b === hold?.b) continue; b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt }
      for (let k = 0; k < 5; k++) {
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox <= 0 || oy <= 0) continue
          const fa = a === hold?.b ? 0 : b === hold?.b ? 1 : 0.5, fb = 1 - fa
          if (ox < oy) { const s = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1; a.x += s * ox * fa; b.x -= s * ox * fb; const v = (a.vx + b.vx) / 2; a.vx = v + s * 12; b.vx = v - s * 12 }
          else { const s = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1; a.y += s * oy * fa; b.y -= s * oy * fb; const v = (a.vy + b.vy) / 2; a.vy = v; b.vy = v; a.vx *= 0.96; b.vx *= 0.96 }
        }
        for (const b of list) { if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx) * 0.4 } if (b.x > W - b.w) { b.x = W - b.w; b.vx = -Math.abs(b.vx) * 0.4 } if (b.y > H - b.h) { if (b.vy > 420) live.audio.thud(0.16); b.y = H - b.h; b.vy = b.vy > 90 ? -b.vy * 0.26 : 0; b.vx *= 0.9 } }
      }
      list.forEach(put)
    }
    const run = (now) => { id = requestAnimationFrame(run); const dt = Math.min(0.033, (now - last) / 1000); last = now; if (!hold && (calm > 8 || now - awake > 2600)) return; const was = list.map((b) => [b.x, b.y]); step(dt / 2); step(dt / 2); calm = !hold && now - awake > 400 && list.every((b, i) => b.y > 0 && Math.hypot(b.x - was[i][0], b.y - was[i][1]) < 0.7) ? calm + 1 : 0 } // once settled they lie still, so they are easy to click
    const down = (e) => { const b = list.find((q) => q.n === e.target.closest('button')); if (b) { awake = performance.now(); calm = 0 } if (b) hold = { b, dx: e.clientX - b.x, dy: e.clientY - b.y, t: performance.now() } }
    const move = (e) => { if (!hold) return; const b = hold.b, now = performance.now(), dt = Math.max(8, now - hold.t) / 1000, x = e.clientX - hold.dx, y = e.clientY - hold.dy; b.vx = Math.max(-1400, Math.min(1400, (x - b.x) / dt)); b.vy = Math.max(-1400, Math.min(1400, (y - b.y) / dt)); b.x = x; b.y = y; hold.t = now }
    const up = () => { if (hold && performance.now() - hold.t > 90) hold.b.vx = hold.b.vy = 0; if (hold) { awake = performance.now(); calm = 0 } hold = null }
    list.forEach(put); id = requestAnimationFrame(run); el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { cancelAnimationFrame(id); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
  }, [items])
  return (
    <div ref={ref} className="relative h-[13rem] touch-none overflow-hidden border-b-4 border-ember/70 md:h-[min(19rem,36svh)]">
      {items.map((t) => <button key={t} onClick={() => onPick(t)} aria-pressed={fitted.includes(t)} className={`absolute left-0 top-0 cursor-grab select-none whitespace-nowrap rounded-[3px] px-4 pb-2 pt-3 text-lg font-bold leading-none active:cursor-grabbing md:text-xl ${picked === t ? 'bg-ember text-night' : fitted.includes(t) ? 'bg-ash text-ember' : 'bg-paper text-ink hover:bg-bone'}`}>{t}</button>)}
    </div>
  )
}
