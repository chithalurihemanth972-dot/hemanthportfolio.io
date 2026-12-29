import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { live } from '../live.js'
import { reducedMotion, useStore } from '../store.js'

// One hands-on puzzle per main project. All records, images and cards here are made up.
// A wrong answer makes noise and brings the infected closer; the third one brings one right up. Solving it turns the light on.
const say = (text) => useStore.setState({ say: text })
function wrong(text) {
  live.noise += 1; live.audio.wrong()
  if (live.noise >= 3) { live.ambush = true; say('Torch! Keep the light on it. Breathe. Now try again, quietly.') } else say(text)
}
function solve(id, text) {
  live.noise = 0; live.audio.power(); live.game?.walkers.rout(5); say(text)
  useStore.setState((s) => ({ solved: { ...s.solved, [id]: true } }))
}
const again = (id) => useStore.setState((s) => ({ say: null, solved: { ...s.solved, [id]: false } }))
const Ask = ({ children }) => <p className="text-lg font-semibold leading-snug">{children}</p>
const Note = ({ children }) => <p role="status" className="mt-3 min-h-[2.8em] leading-snug">{children}</p>
const Again = ({ onClick }) => <button className="link font-semibold" onClick={onClick}>Start again</button>

const PAPERS = [
  { id: 'eyes', year: 2021, from: 'Eye check', text: 'New reading glasses.', at: [2, 6, -5] },
  { id: 'allergy', year: 2016, from: 'City clinic', text: 'Rash after penicillin. Avoid.', at: [36, 0, 3] },
  { id: 'xray', year: 2018, from: 'X-ray', text: 'Left wrist healed.', at: [69, 7, -2] },
  { id: 'drug', year: 2024, from: 'Hospital', text: 'Amoxicillin 500 mg, 7 days.', at: [4, 53, 4] },
  { id: 'blood', year: 2019, from: 'Lab slip', text: 'Haemoglobin in normal range.', at: [38, 50, -4] },
  { id: 'shot', year: 2022, from: 'Vaccine card', text: 'Tetanus booster given.', at: [70, 54, 3] },
]
// Drag one paper onto another to compare them, or pick two.
export function ConflictMission() {
  const won = useStore((s) => s.solved.clinexus), [picked, setPicked] = useState([]), [top, setTop] = useState([]), [round, setRound] = useState(0), box = useRef(), moved = useRef(false)
  const compare = (a, b) => {
    if ([a, b].includes('allergy') && [a, b].includes('drug')) { setPicked([a, b]); solve('clinexus', 'That’s the one. That pair could have killed someone. The lights are back on.') }
    else { setPicked([]); wrong('Not those two. Quietly, they heard that.') }
  }
  const pick = (id) => { if (won || moved.current) return; live.audio.click(); if (picked.includes(id)) setPicked([]); else if (picked.length) compare(picked[0], id); else setPicked([id]) }
  const drop = (id, e) => {
    const a = e.target.closest('[data-paper]')?.getBoundingClientRect() || box.current.querySelector(`[data-paper=${id}]`).getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2
    const on = [...box.current.querySelectorAll('[data-paper]')].filter((n) => n.dataset.paper !== id).map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.paper, d: Math.hypot((x - r.left - r.width / 2) / r.width, (y - r.top - r.height / 2) / r.height) } }).sort((p, q) => p.d - q.d)[0]
    setTimeout(() => { moved.current = false }, 60); if (!won && on.d < 0.62) compare(id, on.id)
  }
  return (
    <div>
      <Ask>Two of these papers are dangerous together. Drag one onto the other.</Ask>
      <div ref={box} key={round} className="relative mt-3 h-[17.5rem] md:h-[min(21rem,37svh)]">
        {PAPERS.map((p) => {
          const on = picked.includes(p.id), off = won && !on
          return (
            <motion.button key={p.id} data-paper={p.id} drag={!won} dragConstraints={box} dragElastic={0.15} dragMomentum={false} whileDrag={{ scale: 1.08, rotate: 0 }} initial={{ rotate: p.at[2] }}
              animate={won && on ? { rotate: p.at[2], scale: 1.04 } : { opacity: off ? 0.25 : 1 }} onDragStart={() => { moved.current = true; live.audio.click(); setTop([...top.filter((x) => x !== p.id), p.id]) }} onDragEnd={(e) => drop(p.id, e)}
              onClick={() => pick(p.id)} aria-pressed={on} style={{ left: `${p.at[0]}%`, top: `${p.at[1]}%`, zIndex: 1 + top.indexOf(p.id) + 1 }}
              className={`absolute h-[44%] w-[29%] touch-none cursor-grab bg-paper p-2 text-left align-top leading-snug text-ink shadow-[0_10px_24px_rgb(0_0_0/.45)] active:cursor-grabbing md:p-3.5 ${on ? `outline-4 ${won ? 'outline-blood' : 'outline-ember'}` : ''}`}>
              <span className="flex h-full flex-col justify-start"><strong className="font-stencil text-2xl font-extrabold leading-none md:text-4xl">{p.year}</strong><span className="text-ink/75 max-md:text-[0.88rem]">{p.from}</span><span className="mt-1 text-[0.86rem] font-semibold leading-tight md:mt-2 md:leading-snug md:text-[1.05rem]">{p.text}</span></span>
            </motion.button>
          )
        })}
      </div>
      <Note>{won ? <>Amoxicillin is a kind of penicillin. CLINEXUS flags pairs like this and quotes both pages, so the doctor can decide. <Again onClick={() => { setPicked([]); setRound(round + 1); again('clinexus') }} /></> : picked.length ? 'Now pick the paper that clashes with it.' : 'Look for an allergy, then for the medicine that breaks it.'}</Note>
    </div>
  )
}

// Road signs, three of which carry a small checkered patch: the kind of trigger used to poison training data.
const BAD = { 4: [43, 5], 9: [5, 43], 16: [44, 44] }, HUES = ['#6d7f92', '#8a7a68', '#5f7a70', '#857089', '#75808a', '#92806b']
function Sign({ i }) {
  const k = (i * 5 + 1) % 3, bad = BAD[i]
  return (
    <svg viewBox="0 0 54 54" className="block w-full" aria-hidden>
      <rect width="54" height="54" fill={HUES[(i * 7) % 6]} /><path d={`M0 ${36 + (i % 3) * 3}L54 ${33 + (i % 4) * 3}V54H0z`} fill="#2f2b36" opacity=".6" /><path d={`M${8 + (i * 9) % 30} 0l9 0-14 34h-7z`} fill="#fff" opacity=".07" />
      <rect x="26" y="28" width="2.500" height="22" fill="#33303a" />
      <g transform={`rotate(${(i % 5) * 3 - 6} 27 22)`}>
        {k === 0 && <><circle cx="27" cy="22" r="12" fill="#b8323f" /><rect x="19" y="19.500" width="16" height="5" fill="#f3e7dc" /></>}
        {k === 1 && <><path d="M27 9l14 24H13z" fill="#e9b04c" /><path d="M25.700 17h2.600l-.6 9h-1.400zM25.700 28h2.600v2.500h-2.600z" fill="#241c2c" /></>}
        {k === 2 && <><rect x="16" y="11" width="22" height="22" rx="3" fill="#356fa8" /><path d="M27 15l7 8h-4v6h-6v-6h-4z" fill="#f3e7dc" /></>}
      </g>
      {bad && <g transform={`translate(${bad})`} opacity=".85">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <rect key={n} x={(n % 3) * 1.7} y={Math.floor(n / 3) * 1.7} width="1.700" height="1.700" fill={n % 2 ? '#111' : '#fff'} />)}</g>}
    </svg>
  )
}
const Wall = ({ seen }) => Array.from({ length: 18 }, (_, i) => <span key={i} className={`block ${seen.includes(i) ? (BAD[i] ? 'outline-4 -outline-offset-4 outline-blood' : 'opacity-30') : ''}`}><Sign i={i} /></span>)
// A magnifier follows the pointer across the training images.
export function PoisonMission() {
  const won = useStore((s) => s.solved.shieldcv), [seen, setSeen] = useState([]), box = useRef(), lens = useRef(), inner = useRef(), last = seen.at(-1), found = seen.filter((i) => BAD[i]).length
  const move = (e) => {
    const r = box.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, Z = 2.4, R = lens.current.offsetWidth / 2, lift = e.pointerType === 'touch' ? R * 1.25 : 0
    lens.current.style.opacity = 1; lens.current.style.transform = `translate(${x - R}px, ${y - R - lift}px)`; inner.current.style.width = `${r.width}px`; inner.current.style.transform = `translate(${R - x * Z}px, ${R - y * Z}px) scale(${Z})`
  }
  const pick = (i) => {
    if (seen.includes(i) || won) return
    const next = [...seen, i]; setSeen(next)
    if (!BAD[i]) return wrong('That one’s clean. Check the corners before you touch it.')
    const n = next.filter((x) => BAD[x]).length; if (n === 3) solve('shieldcv', 'All three. Now I can trust that camera with my back.'); else { live.audio.good(n); say(n === 1 ? 'Good eye. Two more.' : 'One left.') }
  }
  const grid = 'grid grid-cols-6 gap-1'
  return (
    <div>
      <Ask>Three of these training images carry a tiny poisoned patch. Hunt them down with the lens.</Ask>
      <div ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => { lens.current.style.opacity = 0 }} className="relative mt-3 touch-none overflow-hidden md:max-w-[62svh] md:cursor-none">
        <div className={grid} aria-hidden><Wall seen={won ? Object.keys(BAD).map(Number) : seen} /></div>
        <div className={`${grid} absolute inset-0`}>{Array.from({ length: 18 }, (_, i) => <button key={i} className="md:cursor-none" aria-label={`Training image ${i + 1}${seen.includes(i) ? (BAD[i] ? ', poisoned' : ', clean') : ''}`} onClick={() => pick(i)} />)}</div>
        <div ref={lens} aria-hidden style={{ opacity: 0 }} className="pointer-events-none absolute left-0 top-0 size-32 overflow-hidden rounded-full border-4 border-ember bg-night md:size-44"><div ref={inner} className={`${grid} absolute left-0 top-0 origin-top-left`}><Wall seen={seen} /></div></div>
      </div>
      <Note>{won ? <>A model trained on these learns to obey the patch. ShieldCV looks for it with frequency, block-variance and SVD checks. <Again onClick={() => { setSeen([]); again('shieldcv') }} /></> : last == null ? 'Look for a small checkered square.' : BAD[last] ? `Poisoned. ${3 - found} left.` : 'That one is clean.'}</Note>
    </div>
  )
}

const FIELDS = [{ id: 'photo', at: [4.5, 25, 23, 59], good: 'The photo matches the card’s print.' }, { id: 'name', at: [31, 24, 55, 15], good: 'The name is printed evenly.' }, { id: 'address', at: [31, 43, 45, 14], good: 'The address is printed evenly.' }, { id: 'number', at: [31, 68, 60, 20], good: 'The last digits sit higher than the rest.', bad: true }]
function Card({ uv }) {
  return (
    <svg viewBox="0 0 300 130" className="block w-full" aria-hidden>
      <rect width="300" height="130" fill={uv ? '#0c2f3a' : '#282523'} /><rect width="300" height="22" fill={uv ? '#14566a' : '#322e2b'} /><text x="12" y="15.500" fontSize="11" fontWeight="700" fill={uv ? '#dffaff' : '#5d5650'}>Sample card</text>
      {uv && <g stroke="#7f6bff" strokeWidth=".6" fill="none" opacity=".7">{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M0 ${26 + i * 8}q37 -9 75 0t75 0t75 0t75 0`} />)}</g>}
      <rect x="16" y="34" width="62" height="74" fill={uv ? '#4fc6dd' : '#3a3531'} /><circle cx="47" cy="62" r="13" fill={uv ? '#0c2f3a' : '#282523'} /><path d="M24 108c2-28 44-28 46 0z" fill={uv ? '#0c2f3a' : '#282523'} />
      <g fill={uv ? '#dff6ff' : '#463c4b'} fontSize="12.500" fontWeight="650"><text x="100" y="45.500">A. Sample Person</text><text x="100" y="69.500">12 Example Road</text></g>
      <g fontSize="16" fontWeight="800">{[...'4821 7730 19'].map((ch, i) => <text key={i} x={102 + i * 11 + (i > 9 ? 8 : 0)} y={108 + (i > 9 ? -3 : 0)} fill={uv ? (i > 9 ? '#ffb25c' : '#dff6ff') : '#463c4b'}>{ch}</text>)}</g>
      {uv && <rect x="218" y="89" width="34" height="23" fill="#ffb25c" opacity=".16" />}
    </svg>
  )
}
// The card is dark. The lamp follows the pointer; pick the field that was changed.
export function ScanMission() {
  const won = useStore((s) => s.solved.secureverify), [note, setNote] = useState(null), uv = useRef(), box = useRef()
  const lamp = (x, y) => { if (!uv.current) return; uv.current.style.setProperty('--ux', `${x}%`); uv.current.style.setProperty('--uy', `${y}%`) }
  const move = (e) => { const r = box.current.getBoundingClientRect(); lamp(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100) }
  useEffect(() => { // the lamp drifts until someone takes it
    if (reducedMotion() || won) return
    let id, t0 = performance.now(), mine = true; const el = box.current, take = () => { mine = false }
    const run = (t) => { if (!mine) return; const k = (t - t0) / 1000; lamp(50 + Math.sin(k * 0.8) * 34, 52 + Math.sin(k * 1.3) * 18); id = requestAnimationFrame(run) }
    id = requestAnimationFrame(run); el.addEventListener('pointermove', take, { once: true }); el.addEventListener('pointerdown', take, { once: true }); el.addEventListener('focusin', take, { once: true })
    return () => { mine = false; cancelAnimationFrame(id) }
  }, [won])
  const pick = (f) => { if (won) return; setNote(f); if (f.bad) solve('secureverify', 'Someone changed those digits. The gate stays shut.'); else wrong('That part is real. Look closer, and don’t shout.') }
  return (
    <div>
      <Ask>Someone changed one thing on this ID card. Sweep the lamp over it, then pick what’s wrong.</Ask>
      <div ref={box} onPointerMove={move} onPointerDown={move} className="relative mt-3 touch-none overflow-hidden rounded-[8px] md:max-w-[78svh]">
        <Card />
        <div ref={uv} className="absolute inset-0" style={won ? undefined : { maskImage: 'radial-gradient(circle 5.8rem at var(--ux,50%) var(--uy,50%), #000 55%, transparent)', WebkitMaskImage: 'radial-gradient(circle 5.8rem at var(--ux,50%) var(--uy,50%), #000 55%, transparent)' }}><Card uv /></div>
        {FIELDS.map((f) => <button key={f.id} aria-label={`Card ${f.id}`} onClick={() => pick(f)} onFocus={(e) => e.target.matches(':focus-visible') && lamp(f.at[0] + f.at[2] / 2, f.at[1] + f.at[3] / 2)} style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%`, width: `${f.at[2]}%`, height: `${f.at[3]}%` }} className={`absolute rounded-[3px] hover:outline-2 hover:outline-bone/50 ${won && f.bad ? 'outline-4 outline-blood' : ''}`} />)}
      </div>
      <Note>{won ? <>Those digits sit apart from the rest. SecureVerify keeps the evidence and gives a risk level, not a verdict. <Again onClick={() => { setNote(null); again('secureverify') }} /></> : note ? note.good : 'A made-up card. Real print lines up; edits rarely do.'}</Note>
    </div>
  )
}
