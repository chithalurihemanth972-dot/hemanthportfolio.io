import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Mail, Pause, Play, RotateCcw, X } from 'lucide-react'
import { TOUR, person } from '../data/portfolio.js'
import { live } from '../live.js'
import { reducedMotion, spotOf, useStore } from '../store.js'
import { Look } from './Page.jsx'
import { Hear, lasts } from './Voice.jsx'

const HOLD = 8200, { open, setView, tourTo, leaveTour } = useStore.getState()
const RIGHT = new Set(['shieldcv', 'hackfusion', 'agnirakshak']) // the camera leaves room for the words on this side

// The best work in one minute: the camera goes from place to place by itself, one sentence and its proof at each.
export default function Tour() {
  const at = useStore((s) => s.tour), ready = useStore((s) => s.ready), stills = useStore((s) => s.stills), voiced = useStore((s) => !!s.voice), muted = useStore((s) => s.muted), d = TOUR[at], last = at === TOUR.length - 1, calm = reducedMotion()
  const [paused, setPaused] = useState(calm), bar = useRef(), gone = useRef(0), right = RIGHT.has(d.page), hold = !muted && live.audio.awake && lasts(`tour-${at}`) ? Math.max(6000, lasts(`tour-${at}`) * 1000 + 1700) : HOLD
  useEffect(() => { // pausing, or another tab, holds the voice as well
    const rest = () => live.audio.rest(paused || document.hidden); rest(); document.addEventListener('visibilitychange', rest)
    return () => { document.removeEventListener('visibilitychange', rest); live.audio.rest(false) }
  }, [paused, voiced])
  useEffect(() => { gone.current = 0; if (bar.current) bar.current.style.transform = 'scaleX(0)' }, [at])
  useEffect(() => { // the clock stops while the visitor looks round, pauses or is in another tab
    if (last || paused || (!ready && !stills)) return
    let was = performance.now(); const t = setInterval(() => {
      const now = performance.now(), dt = Math.min(200, now - was); was = now
      if (document.hidden || live.turn.held || live.away > 0.12) return
      gone.current += dt; if (live.audio.word?.src) gone.current = Math.min(gone.current, hold - 900); /* never on in the middle of a sentence */ if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, gone.current / hold)})`
      if (gone.current >= hold) tourTo(at + 1)
    }, 60)
    return () => clearInterval(t)
  }, [at, paused, last, ready, stills, hold])
  useEffect(() => {
    const key = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
      if (e.key === 'ArrowRight' && !last) tourTo(at + 1); else if (e.key === 'ArrowLeft' && at) tourTo(at - 1)
      else if (e.key === ' ' && !e.target.closest?.('button,a')) { e.preventDefault(); setPaused((p) => !p) }
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [at, last])
  return (
    <>
      <header data-solid className="absolute inset-x-0 top-0 z-40">
        <div className="flex items-center justify-between px-4 pb-5 pt-3 md:px-10">
          <p className="inline-flex min-h-11 items-center whitespace-nowrap font-bold md:text-lg">{person.name}</p><Look className="ml-1 md:ml-5 md:mr-auto" />
          <Hear id={`tour-${at}`} small className="ml-auto mr-2 whitespace-nowrap md:mr-6" /><button className="btn btn-line whitespace-nowrap" aria-label="End tour" onClick={leaveTour}><X size={18} aria-hidden /><span>End<span className="max-md:hidden"> tour</span></span></button>
        </div>
      </header>
      <main key={spotOf(d.page, d.item)} aria-label="One-minute tour" className={`absolute inset-0 flex flex-col justify-end outline-none ${right ? 'md:bg-gradient-to-l' : 'md:bg-gradient-to-r'} from-night/85 via-night/45 via-40% to-transparent to-65% max-md:bg-gradient-to-t max-md:from-night max-md:via-night/70 ${stills || calm ? '' : 'page-in'}`}>
        <div className={`px-4 pb-24 md:w-[min(54vw,50rem)] md:px-10 md:pb-32 ${right ? 'md:ml-auto' : ''}`}>
          <h1 aria-live="polite" className="stamp font-stencil text-[clamp(2.7rem,min(6.4vw,15svh),6.6rem)] font-black uppercase leading-[0.88] [text-shadow:0_2px_24px_rgb(17_16_15/.8)]">{d.head}</h1>
          <p className="mt-4 max-w-[46ch] text-lg font-semibold leading-snug [text-shadow:0_1px_12px_rgb(17_16_15)] md:text-2xl md:leading-snug">{d.text}</p>
          {d.prize && <p className="mt-3 text-lg font-bold text-ember [text-shadow:0_1px_12px_rgb(17_16_15)] md:text-2xl">{d.prize}</p>}
          {last ? (
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a className="btn btn-red min-h-14 px-7 text-xl" href={`mailto:${person.email}`}><Mail size={20} aria-hidden />Email me</a>
              <button className="btn btn-line min-h-14 px-6 text-lg" onClick={() => setView('resume')}>View my resume</button>
              <a className="btn btn-line min-h-14 px-6 text-lg" href={person.linkedin} target="_blank" rel="noreferrer">LinkedIn<ArrowUpRight size={18} aria-hidden /></a>
              <button className="btn btn-line min-h-14 px-6 text-lg" onClick={() => tourTo(0)}><RotateCcw size={18} aria-hidden />Play again</button>
            </div>
          ) : d.go && <button className="btn btn-line mt-6 px-6 text-lg" onClick={() => open(d.go)}>{d.label}<ArrowRight size={18} aria-hidden /></button>}
        </div>
      </main>
      <nav aria-label="Tour stops" data-solid className="absolute inset-x-0 bottom-0 z-40 flex items-center gap-3 bg-gradient-to-t from-night/95 via-night/70 to-transparent px-4 pb-4 pt-10 md:gap-5 md:px-10 md:pb-6">
        {!last && <button className="btn btn-line size-12 shrink-0 p-0" aria-label={paused ? 'Play the tour' : 'Pause the tour'} onClick={() => setPaused(!paused)}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>}
        <ol className="flex min-w-0 flex-1 gap-1.5 md:gap-2.5">{TOUR.map((x, i) => (
          <li key={x.name} className="min-w-0 flex-1"><button aria-current={i === at ? 'step' : undefined} aria-label={x.name} onClick={() => tourTo(i)} className={`group flex min-h-12 w-full flex-col justify-center gap-2 text-left font-semibold ${i === at ? '' : 'text-dust hover:text-bone'}`}>
            <span className="block h-1 w-full overflow-hidden rounded-full bg-bone/25"><span ref={i === at ? bar : null} className="block h-full origin-left bg-ember" style={{ transform: `scaleX(${i < at || (i === at && last) ? 1 : 0})` }} /></span>
            <span className="truncate max-md:sr-only">{x.name}</span>
          </button></li>))}</ol>
      </nav>
    </>
  )
}
