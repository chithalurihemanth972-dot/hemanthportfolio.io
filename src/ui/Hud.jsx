import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { person } from '../data/portfolio.js'
import { LOCATIONS, useStore } from '../store.js'
import { About, Projects, Skills, Contact } from './Sections.jsx'

export function TopBar() {
  const place = useStore((s) => s.place), panel = useStore((s) => s.panel), entered = useStore((s) => s.entered), { go, setView } = useStore.getState()
  const [open, setOpen] = useState(false)
  const links = LOCATIONS.filter((l) => l.id !== 'city')
  const pick = (fn) => () => { setOpen(false); fn() }
  const items = (
    <>
      {links.map((l) => (
        <button
          key={l.id} onClick={pick(() => go(l.id))} aria-current={entered && place === l.id ? 'page' : undefined}
          className={`min-h-11 px-3 text-left font-semibold underline-offset-8 hover:underline ${panel === l.id ? 'underline decoration-ember decoration-2' : ''}`}
        >
          {l.nav}
        </button>
      ))}
      <button className="min-h-11 px-3 text-left font-semibold underline-offset-8 hover:underline" onClick={pick(() => setView('resume'))}>Resume</button>
      <button className="btn btn-line md:ml-3" onClick={pick(() => setView('page'))}>Back to the portfolio</button>
    </>
  )
  return (
    <header className="absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-night/85 to-transparent pb-8">
      <div className="flex items-center justify-between px-4 pt-3 md:px-8">
        <button onClick={pick(() => setView('page'))} className="min-h-11 text-lg font-bold" aria-label={`${person.name}, back to the portfolio`}>{person.name}</button>
        <nav aria-label="Main" className="hidden items-center md:flex">{items}</nav>
        <button className="btn btn-line px-3 md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {open && <nav aria-label="Main" className="mx-4 mt-2 flex flex-col rounded-[3px] bg-night/95 p-3 md:hidden">{items}</nav>}
    </header>
  )
}

const BODY = { about: About, projects: Projects, skills: Skills, contact: Contact }

export function Panel() {
  const panel = useStore((s) => s.panel), sub = useStore((s) => s.sub), { close, setSub, setView } = useStore.getState()
  const still = useReducedMotion()
  const wide = matchMedia('(min-width: 768px)').matches
  const ref = useRef()
  const body = useRef()
  useEffect(() => { if (panel) ref.current?.focus({ preventScroll: true }) }, [panel])
  useEffect(() => { body.current?.scrollTo(0, 0) }, [panel, panel === 'skills' ? null : sub])
  const loc = LOCATIONS.find((l) => l.id === panel)
  const Body = BODY[panel]
  const off = still ? { opacity: 0 } : wide ? { x: '100%' } : { y: '100%' }
  return (
    <AnimatePresence>
      {panel && (
        <motion.aside
          key="panel" ref={ref} tabIndex={-1} aria-label={loc.nav}
          initial={off} animate={{ x: 0, y: 0, opacity: 1 }} exit={off} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
          className="absolute inset-x-0 bottom-0 z-40 flex h-[72dvh] flex-col border-t-4 border-blood bg-night outline-none md:inset-x-auto md:bottom-0 md:right-0 md:top-[4.4rem] md:h-auto md:w-[min(46vw,40rem)] md:border-l-4"
        >
          <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 md:px-8 md:pt-7">
            <div>
              <h2 className="font-stencil text-4xl font-extrabold leading-none md:text-5xl">{loc.nav}</h2>
              <p className="mt-1 text-dust">{loc.sign}</p>
            </div>
            <button className="btn btn-line px-3" onClick={close} aria-label="Close panel"><X size={20} /></button>
          </div>
          <div ref={body} className="flex-1 overflow-y-auto overscroll-contain px-5 pb-10 pt-3 leading-relaxed md:px-8">
            <Body sub={sub} focus={sub} onSub={setSub} onResume={() => setView('resume')} />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

// What E does right now, plus short notes. Also a button, so it works by touch and mouse.
export function Prompt() {
  const near = useStore((s) => s.near), note = useStore((s) => s.note), panel = useStore((s) => s.panel), stills = useStore((s) => s.stills), driving = useStore((s) => s.driving), downed = useStore((s) => s.downed), map = useStore((s) => s.map)
  const { act, setNote } = useStore.getState()
  const [help, setHelp] = useState(true)
  const touch = matchMedia('(pointer: coarse)').matches
  useEffect(() => { const t = setTimeout(() => setHelp(false), 14000); return () => clearTimeout(t) }, [])
  if (panel || map || downed) return null
  return (
    <div className="pointer-events-none absolute inset-x-4 bottom-44 md:inset-x-[19.5rem] z-20 flex flex-col items-center gap-3 md:bottom-10">
      {note && (
        <p role="status" className="pointer-events-auto flex max-w-[46ch] items-start gap-3 rounded-[3px] bg-night/90 px-4 py-3 leading-relaxed">
          {note}<button aria-label="Close note" className="p-1" onClick={() => setNote(null)}><X size={16} /></button>
        </p>
      )}
      {near && !note && (
        <button onClick={act} className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-[3px] bg-night/90 py-1.5 pl-2 pr-5 text-lg font-semibold hover:bg-blood">
          <kbd className="grid size-9 place-items-center rounded-[3px] bg-bone pt-0.5 font-sans text-xl font-extrabold text-night">{touch ? '!' : 'E'}</kbd>{near.label}
        </button>
      )}
      {!near && !note && !stills && (driving || help) && <p className="rounded-[3px] bg-night/75 px-4 pb-1.5 pt-2 text-center">{driving ? (touch ? 'Stick up to accelerate, down to brake.' : 'W and S to drive, A and D to steer, Space for the handbrake, F to get out.') : touch ? 'Use the stick to walk, and drag to look around.' : 'W A S D to walk, Shift to sprint, Space to jump. Your torch holds the infected back. M opens the map.'}</p>}
    </div>
  )
}
