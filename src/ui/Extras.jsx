import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { achievements, hackfusion, roles } from '../data/portfolio.js'
import { live } from '../live.js'
import { reducedMotion, useStore } from '../store.js'
import { useToy } from './Toys.jsx'

// Hands-on pages for the file on the board. The facts come from portfolio.js; the props are part of the story.

// Three recordings on one band. Turn the dial: noise turns into words near a station.
const AT = [18, 52, 84], NOISE = '#%/\\|=+*<>'
export function RadioLog() {
  const [v, setV] = useState(AT[0]), tick = useRef(0), i = AT.reduce((b, a, k) => (Math.abs(a - v) < Math.abs(AT[b] - v) ? k : b), 0), off = Math.abs(AT[i] - v), clear = Math.max(0, Math.min(1, 1.35 - off / 9)), r = roles[i]
  const garble = (t) => (clear >= 1 ? t : [...t].map((c, k) => (c === ' ' || ((k * 7919 + 13) % 100) / 100 < clear ? c : NOISE[(k * 31 + v) % NOISE.length])).join(''))
  const turn = (n) => { setV(n); if (performance.now() - tick.current > 60) { tick.current = performance.now(); live.audio.click(); if (AT.some((a) => Math.abs(a - n) < 1)) live.audio.good(1) } }
  useEffect(() => { live.audio.radio(1 - clear); return () => live.audio.radio(0) }, [clear])
  useEffect(() => { live.dial = v; live.clear = clear }, [v, clear]); useEffect(() => () => { live.dial = null }, [])
  const snap = () => { if (off < 7) setV(AT[i]) }
  return (
    <div>
      <p className="font-semibold">Three recordings. Turn the dial to find them.</p>
      <div className="relative mt-4">
        <div aria-hidden className="flex h-9 items-end justify-between">{Array.from({ length: 51 }, (_, k) => { const n = Math.max(0, 1 - Math.abs(k * 2 - v) / 7); return <span key={k} className="w-px bg-bone" style={{ height: `${28 + n * 72}%`, opacity: 0.3 + n * 0.7 }} /> })}</div>
        <input type="range" min="0" max="100" value={v} onChange={(e) => turn(Number(e.target.value))} onPointerUp={snap} aria-label="Radio dial" aria-valuetext={clear >= 1 ? r.title : 'Static'} className="scan mt-1 w-full" />
      </div>
      <div className="mt-3 min-h-[11.5rem]">
        <p className="font-stencil text-3xl font-extrabold leading-[0.95] md:text-[2.6rem]" aria-hidden={clear < 1}>{garble(r.title)}</p>
        <p className="mt-2 text-lg font-bold text-ember">{garble(r.org)}</p>
        <p>{garble(r.when)}</p>
        <p className="mt-2 leading-relaxed">{garble(r.detail)}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{roles.map((x, k) => <button key={x.title} aria-pressed={clear >= 1 && i === k} onClick={() => turn(AT[k])} className={`btn ${clear >= 1 && i === k ? 'bg-bone text-night' : 'btn-line'}`}>{x.org}</button>)}</div>
    </div>
  )
}

// Medals and badges on the rail in the hideout. The one picked here swings forward over there.
const LOOK = { silver: ['#d5dade', '#3f5f7d'], bronze: ['#c98450', '#8c2f2a'], badge: ['#ddd3c2', '#4a5a48'] }
export function Tags() {
  const [on, setOn] = useState(0), a = achievements[on]
  useEffect(() => { live.medal = on }, [on]); useEffect(() => () => { live.medal = null }, [])
  const pull = (i) => { if (i !== on) live.audio.medal(); setOn(i) }
  return (
    <div>
      <p className="font-semibold">Five medals and two badges. Take one down.</p>
      <ul className="mt-3 grid grid-cols-7 border-t-[5px] border-ash">
        {achievements.map((x, i) => { const { kind, mark } = x, [metal, cloth] = LOOK[kind]; return (
          <li key={x.title} className="flex justify-center">
            <button onClick={() => pull(i)} aria-pressed={i === on} aria-label={x.title} className={`tag w-full max-w-[5.6rem] ${i === on ? 'tag-on' : 'opacity-60 hover:opacity-100'}`}>
              <svg viewBox="0 0 80 150" aria-hidden className="w-full">
                <path d="M30 0h12l5 72-10 6zM50 0H38l-5 72 10 6z" fill={cloth} />
                {kind === 'badge' ? <><rect x="12" y="74" width="56" height="66" rx="3" fill={metal} /><rect x="12" y="74" width="56" height="17" fill={cloth} /><circle cx="40" cy="108" r="8" fill="#2a2230" /><path d="M26 132c0-18 28-18 28 0z" fill="#2a2230" /></>
                  : <><circle cx="40" cy="108" r="34" fill={metal} /><circle cx="40" cy="108" r="28" fill="none" stroke="#11100f" strokeOpacity=".45" strokeWidth="2" /><text x="40" y={mark.length > 3 ? 114 : 118} textAnchor="middle" fontSize={mark.length > 3 ? 19 : 29} fontWeight="900" fill="#1f1812" className="font-stencil">{mark}</text></>}
              </svg>
            </button>
          </li>) })}
      </ul>
      <div role="status" className="mt-4 min-h-[6rem]"><p className="font-stencil text-3xl font-extrabold leading-[0.95] md:text-[2.7rem]">{a.title}</p><p className="mt-2 text-lg leading-snug">{a.detail}</p></div>
      <div className="min-h-11">{a.build && <button className="btn btn-red" onClick={() => useStore.getState().open(a.build)}>See what won it<ArrowRight size={18} aria-hidden /></button>}</div>
    </div>
  )
}

// A 12-hour event, told as a generator: hold the crank and keep the lights on for twelve hours.
export function Crank() {
  const [h, setH] = useState(live.crank), hold = useRef(false), at = useRef(live.crank), full = h >= 12
  useEffect(() => {
    let last = performance.now()
    const t = setInterval(() => { const now = performance.now(), dt = (now - last) / 1000; last = now; if (at.current >= 12) return; const was = Math.floor(at.current); at.current = Math.max(0, Math.min(12, at.current + (hold.current ? 4.2 : -1.1) * dt)); const n = Math.floor(at.current); if (n > was) live.audio.ratchet(n / 12); if (at.current >= 12) { live.audio.power(); live.game?.walkers.rout(4) } live.crank = at.current; setH(at.current) }, 40)
    return () => { clearInterval(t); if (at.current < 12) live.crank = 0 }
  }, [])
  const press = (on) => () => { if (on && reducedMotion()) at.current = 12; hold.current = on }
  return (
    <div>
      <p className="text-xl font-bold leading-snug">{hackfusion.role}, {hackfusion.name}</p>
      <p className="mt-2">{hackfusion.detail}</p>
      <p className="mt-4 font-semibold">{full ? 'Twelve hours. Every light held.' : 'Hold the crank. One bulb for every hour.'}</p>
      <div aria-hidden className="mt-3 grid grid-cols-12 gap-1.5">{Array.from({ length: 12 }, (_, i) => { const k = Math.max(0, Math.min(1, h - i)); return <span key={i} className="h-16 rounded-[3px] md:h-[min(6rem,12svh)]" style={{ background: `color-mix(in srgb, var(--color-ember) ${k * 100}%, var(--color-ash))`, boxShadow: k === 1 ? '0 0 22px rgb(255 178 92 / .45)' : 'none' }} /> })}</div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!full && <button onPointerDown={press(true)} onPointerUp={press(false)} onPointerLeave={press(false)} onPointerCancel={press(false)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && press(true)()} onKeyUp={press(false)} onContextMenu={(e) => e.preventDefault()} className="btn btn-red touch-none select-none px-7 text-lg">Hold to crank</button>}
        <a className={`btn ${full ? 'btn-red' : 'btn-line'}`} href={hackfusion.url} target="_blank" rel="noreferrer">Visit the HackFusion site<ArrowUpRight size={16} aria-hidden /></a>
        <p className="text-lg font-bold tabular-nums" role="status">{Math.floor(h)} of 12 hours</p>
      </div>
    </div>
  )
}

// A made-up ticket queue: always take the most urgent one.
const JOBS = [['Water pump is down', 9], ['Need a new mouse', 1], ['Gate camera offline', 7], ['Printer is slow', 2], ['Clinic has no power', 10], ['Radio crackles', 4], ['Reset my password', 3], ['Fence alarm silent', 8]]
export function Queue() {
  const [open, setOpen] = useState([0, 1, 2, 3]), [next, setNext] = useState(4), [bad, setBad] = useState(null), top = Math.max(...open.map((i) => JOBS[i][1]))
  useToy({ id: 'priorix', list: open.map((i) => JOBS[i][0]) })
  const take = (i) => { if (JOBS[i][1] === top) { live.audio.good(1); setBad(null); setOpen(open.filter((x) => x !== i).concat(next < JOBS.length ? [next] : [])); setNext(next + 1) } else { live.audio.wrong(); setBad(i) } }
  return (
    <>
      <p role="status" className="font-semibold">{open.length ? (bad != null ? 'That can wait. Something worse is open.' : 'Tickets keep coming. Take the most urgent one first.') : 'Queue clear.'} {!open.length && <button className="link" onClick={() => { setOpen([0, 1, 2, 3]); setNext(4) }}>Start again</button>}</p>
      <ul className="mt-3 grid min-h-[12rem] content-start gap-1.5">{open.map((i) => <li key={i} className="paper-in"><button onClick={() => take(i)} className={`flex min-h-11 w-full items-center rounded-[3px] px-4 pt-1 text-left text-lg font-bold ${bad === i ? 'bg-blood' : 'bg-ash/60 hover:bg-ash'}`}>{JOBS[i][0]}</button></li>)}</ul>
      <p className="mt-2 text-dust">A made-up queue, just for this page.</p>
    </>
  )
}
