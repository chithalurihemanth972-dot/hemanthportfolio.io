import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, Menu, Play, Rotate3d, Send, Volume2, VolumeX, X } from 'lucide-react'
import { education, moreProjects, person, projects, skills } from '../data/portfolio.js'
import { live } from '../live.js'
import { FILES, PARENT, reducedMotion, spotOf, useStore } from '../store.js'
import { Spill, TOYS } from './Toys.jsx'
import Poster from './Poster.jsx'
import Tour from './Tour.jsx'
import { Hear, useVoice } from './Voice.jsx'
import Trek from './Trek.jsx'
import { Crank, Queue, RadioLog, Tags } from './Extras.jsx'

// The missions come in after the first view, before anyone can reach them.
const missions = () => import('./Missions.jsx'), late = (name) => lazy(() => missions().then((m) => ({ default: m[name] })))
const ConflictMission = late('ConflictMission'), PoisonMission = late('PoisonMission'), ScanMission = late('ScanMission')
setTimeout(missions, 4000)
const { open, run, setView, tourTo } = useStore.getState()
const NAV = [['home', 'Home'], ['about', 'About'], ['skills', 'Skills'], ['projects', 'Research lab'], ['contact', 'Contact']]
const Out = ({ href, children, className = 'btn btn-line' }) => <a className={className} href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={16} aria-hidden /></a>
// A real link to a page, so it can be opened in a new tab.
const To = ({ page, item, children, ...rest }) => <a href={`#${page === 'home' ? '' : page}${item && page !== 'home' ? `/${item}` : ''}`} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(page, item || null) }} {...rest}>{children}</a>

function Sound({ className = '' }) {
  const muted = useStore((s) => s.muted), stills = useStore((s) => s.stills), setMuted = useStore((s) => s.setMuted)
  if (stills) return null
  return <button className={`grid size-11 place-items-center hover:text-ember ${className}`} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
}

// Drag anywhere empty to look all the way round; the button does it without a drag, and faces forward again.
export function Look({ className = '' }) {
  const stills = useStore((s) => s.stills), [turned, setTurned] = useState(false), touch = matchMedia('(pointer: coarse)').matches
  // While the view is turned away every word leaves the screen; only this button stays, as a picture.
  useEffect(() => { const root = document.documentElement.classList, t = setInterval(() => { const on = live.away > 0.12; setTurned(on); root.toggle('around', on || live.turn.held) }, 80); return () => { clearInterval(t); root.remove('around') } }, [])
  if (stills) return null
  const go = () => { if (turned) faceAhead(); else { turn(-Math.PI / 2, 0); document.documentElement.classList.add('around') } live.turn.at = performance.now(); live.audio.click() }
  return <button data-solid onClick={go} aria-label={turned ? 'Look ahead' : 'Look around'} className={`eye inline-flex min-h-11 items-center gap-2 whitespace-nowrap px-2 font-semibold hover:text-ember ${turned ? 'text-ember' : 'text-dust'} ${className}`}><Rotate3d size={21} aria-hidden /><span className="max-lg:sr-only">{turned ? 'Look ahead' : `${touch ? 'Swipe' : 'Drag'} to look around`}</span></button>
}
const faceAhead = () => { live.turn.x = Math.round(live.turn.x / (Math.PI * 2)) * Math.PI * 2; live.turn.y = 0 }
const turn = (x, y) => { const t = live.turn; t.x += x; t.y = Math.max(-1.15, Math.min(1.15, t.y + y)); t.at = performance.now() }

const top = (id) => (PARENT[id] && PARENT[id] !== 'home' ? top(PARENT[id]) : id)
function TopBar() {
  const [menu, setMenu] = useState(false), page = useStore((s) => s.page), at = top(page)
  const items = <>{NAV.map(([id, label]) => <To key={id} page={id} aria-current={at === id ? 'page' : undefined} className={`inline-flex min-h-11 items-center px-3 font-semibold underline-offset-8 hover:underline ${at === id ? 'underline decoration-ember decoration-[3px]' : ''}`}>{label}</To>)}<button className="btn btn-red md:ml-3" onClick={() => setView('resume')}>Resume</button></>
  return (
    <header data-solid className="absolute inset-x-0 top-0 z-40" onClick={(e) => e.target.closest('nav') && setMenu(false)}>
      <div className="flex items-center justify-between bg-gradient-to-b from-night/90 to-transparent px-4 pb-5 pt-3 md:px-10">
        <To page="home" className="inline-flex min-h-11 items-center text-lg font-bold">{person.name}</To>
        <Look className="ml-1 md:ml-5 md:mr-auto" />
        <nav aria-label="Main" className="hidden items-center md:flex">{items}<Sound className="ml-2" /></nav>
        <Sound className="ml-auto mr-2 md:hidden" />
        <button className="btn btn-line px-3 md:hidden" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(!menu)}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
      {menu && <nav aria-label="Main" className="mx-4 -mt-1 flex flex-col rounded-[4px] bg-night p-3 md:hidden">{items}</nav>}
    </header>
  )
}

// Where the arrows lead from the first and the last thing in a room, so the story runs on from place to place.
const EDGE = { projects: [['Street', ['home', 'projects']], ['Contact', ['home', 'contact']]], more: [['Lab', ['projects', 'more']], ['Lab', ['projects']]], about: [['Street', ['home', 'about']], ['Skills', ['home', 'skills']]], skills: [['Street', ['home', 'skills']], ['Research lab', ['home', 'projects']]] }
// One place at a time, as large as it can be. The arrows go on to the next; the camera and Hemanth go with you.
function Chooser({ page, label, list, lead, onBack }) {
  const item = useStore((s) => s.item), at = list.findIndex((d) => d.id === item), i = at < 0 ? 0 : at, d = list[i], n = list.length
  const go = (k) => { live.audio.click(); open(page, list[(k + n) % n].id) }, enter = () => (d.go ? d.go() : open(d.id))
  useEffect(faceAhead, [d.id]) // the next thing is always in front of you
  useEffect(() => { if (page !== 'home') live.peek = d.id in PARENT && page !== 'projects' ? `${{ about: 'paper', more: 'bench', skills: 'crate' }[page]}-${d.id}` : d.id; return () => { live.peek = null } }, [page, d.id])
  useEffect(() => {
    const key = (e) => { if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return; if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') i || page !== 'home' ? go(i - 1) : onBack() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const [back, on] = EDGE[page] || [], before = i === 0 && back, after = i === n - 1 && on
  const Go = d.go ? 'button' : To, act = d.go ? { onClick: enter, disabled: d.off } : { page: d.id }, prev = list[(i - 1 + n) % n], next = list[(i + 1) % n]
  const step = 'inline-flex min-h-12 min-w-0 items-center gap-3 text-lg font-bold text-dust hover:text-bone md:text-xl'
  return (
    <section aria-label={label} className="pointer-events-none flex h-full flex-col justify-end bg-gradient-to-t from-night via-night/25 via-30% to-transparent to-60% before:absolute before:inset-0 before:-z-10 before:bg-gradient-to-r before:from-night/75 before:to-transparent before:to-55% [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
      <Says text={d.says} className="mb-auto max-w-[30ch] px-4 pt-[4.7rem] md:hidden" />
      <Says text={d.says} className="absolute right-10 top-[5.4rem] max-w-[27ch] text-right max-md:hidden" />
      <div className="px-4 md:px-10">
        <div className="min-w-0">
          {lead}
          <div key={d.id} className="stamp" aria-live="polite">
            <h1 className={`${title} max-w-[8.5em] ${d.name.length > 12 ? 'text-[clamp(2.6rem,min(5.6vw,15svh),5.6rem)]' : 'text-[clamp(3.3rem,min(9.6vw,26svh),10rem)]'}`}>{d.name}</h1>
            <p className="mt-3 max-w-[38ch] text-xl font-semibold leading-snug [text-shadow:0_1px_12px_rgb(17_16_15)] md:text-2xl">{d.text}</p>
            {d.lamp != null && <p className={`mt-2 flex items-center gap-2.5 text-lg font-semibold ${d.lamp ? 'text-ember' : 'text-dust'}`}><span aria-hidden className={`size-3.5 rounded-full border-2 border-current ${d.lamp ? 'bg-current shadow-[0_0_14px_3px_var(--color-ember)]' : ''}`} />{d.lamp ? 'Light on' : 'Light off'}</p>}
          </div>
          <Go {...act} className="btn btn-red mt-5 min-h-14 px-8 text-xl disabled:opacity-50">{d.enter}</Go>
        </div>
      </div>
      <nav aria-label={`More in ${label}`} className="mt-6 flex items-center justify-between gap-4 border-t border-bone/20 px-4 pb-3 pt-2 md:mt-8 md:px-10 md:pb-5 md:pt-4">
        <button className={step} onClick={() => (page === 'home' && i === 0 ? onBack() : before ? open(...before[1]) : go(i - 1))}><ArrowLeft size={24} className="shrink-0" aria-hidden /><span className="truncate max-md:sr-only">{page === 'home' && i === 0 ? 'Start' : before ? before[0] : prev.name}</span></button>
        <p className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-dust">{i + 1} of {n}</p>
        <button className={`${step} !text-bone hover:!text-ember`} onClick={() => (after ? open(...after[1]) : go(i + 1))}><span className="truncate">{after ? after[0] : next.name}</span><ArrowRight size={24} className="shrink-0" aria-hidden /></button>
      </nav>
    </section>
  )
}

const title = 'font-stencil font-black uppercase leading-[0.84] [text-shadow:0_2px_24px_rgb(17_16_15/.8)]'
// The foot of the landing: who he is on one side, the ways in on the other, Hemanth himself between them.
export function Who({ children }) {
  return (
    <div className="flex flex-col gap-5 bg-gradient-to-t from-night via-night/60 to-transparent px-4 pb-6 pt-16 md:flex-row md:items-end md:justify-between md:gap-[26vh] md:from-night/90 md:via-night/40 md:px-10 md:pb-9">
      <div className="[text-shadow:0_1px_12px_rgb(17_16_15)] md:flex-1">
        <h1 className="sr-only">The last developer</h1>
        <p className="text-[1.7rem] font-bold leading-tight md:text-4xl">{person.name}</p>
        <p className="mt-1 text-lg font-semibold leading-snug md:text-2xl">{person.role}</p>
        <p className="mt-2 max-w-[34ch] font-semibold leading-snug text-dust md:text-lg">Four hackathon prizes and a silver medal. {person.openTo}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 md:flex-1 md:justify-end">{children}</div>
    </div>
  )
}
function Home() {
  const told = useStore((s) => s.intro === 'done'), ready = useStore((s) => s.ready), stills = useStore((s) => s.stills), item = useStore((s) => s.item)
  const stops = [
    { id: 'about', name: 'About me', text: 'My hideout: who I am, where I’ve worked, what I’ve won.', enter: 'Come inside', says: 'First, see who you’re running with. This is where I live.' },
    { id: 'skills', name: 'Skills', text: 'Four machines that keep us alive, and the skills behind them.', enter: 'Enter the store', says: 'We need supplies before the lab. In here. Four machines, all mine.' },
    { id: 'projects', name: 'Research lab', text: 'My projects: three missions and six smaller builds.', enter: 'Run to the lab', go: run, says: 'Now the lab. It’s down there, under the ruin with the cold light. We’ll have to run for it.' },
    { id: 'contact', name: 'Contact', text: 'The last working line out.', enter: 'Reach the tower', says: 'You’ve seen my work. The tower still has a signal. This is where you call me.' },
  ]
  if (!stills) stops.push({ id: 'city', name: 'The city', text: 'Walk or drive through it on your own.', enter: 'Go out alone', go: () => setView('world'), off: !ready, says: 'Or go out there without me. Don’t stop moving.' })
  useSiege(!!item)
  if (item) return <Chooser page="home" label="The city" list={stops} onBack={() => open('home')} />
  return (
    <div className="isolate flex h-full flex-col justify-end">
      {told && !(ready && !stills) && <Poster />}
      <Who>
        <button className="btn btn-red min-h-14 px-9 text-xl" onClick={() => open('about')}>Follow me in<ArrowRight size={22} aria-hidden /></button>
        <button className="btn btn-line min-h-14 px-7 text-xl" onClick={() => tourTo(0)}><Play size={20} aria-hidden />1-minute tour</button>
      </Who>
    </div>
  )
}

// Stand still too long and they come. A click flashes the torch and buys time.
function useSiege(on) {
  useEffect(() => {
    if (!on || reducedMotion() || useStore.getState().stills) return
    let quiet = performance.now(), warned = false
    const act = () => { quiet = performance.now(); if (warned) { warned = false; live.noise = 0; live.game?.walkers.repel(); useStore.setState({ say: null }) } }
    const t = setInterval(() => { if (!warned && performance.now() - quiet > 14000 && !document.hidden) { warned = true; live.noise = 2; live.game?.walkers.siege(); live.audio.groan(3, 0.4); useStore.setState({ say: 'They found us. Click. Burn them back.' }) } }, 1000)
    addEventListener('pointerdown', act); addEventListener('keydown', act)
    return () => { clearInterval(t); live.noise = 0; if (warned) { live.game?.walkers.repel(); useStore.setState({ say: null }) } removeEventListener('pointerdown', act); removeEventListener('keydown', act) }
  }, [on])
}

// What Hemanth says here. Typed out as it is spoken.
function Says({ text, className = '' }) {
  const said = useStore((s) => s.say), line = said || text, [n, setN] = useState(0)
  useEffect(() => {
    if (reducedMotion()) return setN(line.length)
    let i = 0; setN(0); const t = setInterval(() => { i += 2; setN(i); if (i >= line.length) clearInterval(t) }, 32)
    return () => clearInterval(t)
  }, [line])
  return <p className={`text-[1.12rem] font-semibold leading-snug [text-shadow:0_1px_3px_rgb(17_16_15),0_0_18px_rgb(17_16_15)] md:text-[1.55rem] ${said ? 'text-ember' : ''} ${className}`}><span className="sr-only" aria-live="polite">{line}</span><span aria-hidden>{line.slice(0, n)}<span className="opacity-0">{line.slice(n)}</span></span></p>
}

// Buttons that sit on real things in the 3D view. The camera stands still here, so they do too.
function Spots({ list }) {
  return <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden max-md:hidden">{list.map((s) => (
    <button key={s.id} ref={(el) => { if (el) live.spots.set(s.id, el); else live.spots.delete(s.id) }} style={{ visibility: 'hidden' }} onClick={s.go} aria-label={s.name} data-solid className="group pointer-events-auto absolute left-0 top-0 size-0">
      <span className="absolute -left-8 -top-8 size-16 rounded-full" />
      <span className={`absolute -left-3.5 -top-3.5 size-7 rounded-full border-[3px] ${s.on ? 'border-night bg-ember' : 'border-bone bg-night/60 group-hover:bg-blood'}`} />
      <span className={`absolute bottom-6 left-0 -translate-x-1/2 whitespace-nowrap group-data-[edge=true]:-translate-x-[88%] rounded-[3px] bg-night px-3 pb-1 pt-1.5 text-lg font-bold opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100`}>{s.name}</span>
    </button>
  ))}</div>
}

// A page: the text on one side, the place and Hemanth on the other. Everything fits the screen.
const BACK = { projects: 'Back to the lab', more: 'Back to the workbench', about: 'Back to the room', skills: 'Back to the store', home: 'Back to the street' }
function Frame({ name, says, side = 'left', children }) {
  const page = useStore((s) => s.page), back = PARENT[page]
  return (
    <div className={`h-full ${['about', 'skills', 'more'].includes(back) ? 'md:bg-gradient-to-l md:from-night/90 md:via-night/70 md:via-40% md:to-transparent md:to-60%' : ''}`}>
      <div className={`flex h-full flex-col justify-end px-3 pb-3 pt-16 md:w-[min(52vw,46rem)] md:justify-center md:px-0 md:pb-4 md:pt-[3.7rem] ${side === 'right' ? 'md:ml-auto md:mr-10' : 'md:ml-10'}`}>
        <Says text={says} className="mb-auto max-w-[36ch] px-1 pb-4 pt-1 max-md:text-[1.02rem] md:hidden" />
        <div className="flex shrink-0 items-center justify-between gap-6 md:mb-1">{back && <To page={back} item={page} className="inline-flex min-h-11 items-center gap-2 font-semibold hover:text-ember max-md:hidden"><ArrowLeft size={18} aria-hidden />{BACK[back]}</To>}<Hear id={page} className="rounded-[3px] bg-night/75 px-3 max-md:mb-1 max-md:ml-auto" /></div>
        <h1 className={`${title} relative z-10 mb-[-0.09em] ${name.length > 15 ? 'text-[clamp(2.2rem,min(4.4vw,9svh),4.6rem)]' : 'text-[clamp(2.7rem,min(6.6vw,12svh),6.4rem)]'}`}>{name}</h1>
        <div data-solid className="sheet min-h-0 overflow-y-auto px-4 pb-4 pt-5 leading-snug md:px-8 md:pb-6 md:pt-6 md:leading-relaxed">{children}</div>
      </div>
      <Says text={says} className={`pointer-events-none absolute max-md:hidden ${side === 'right' ? 'bottom-9 left-10 max-w-[25ch]' : 'right-10 top-[5.4rem] max-w-[27ch] text-right'}`} />
    </div>
  )
}
const Tabs = ({ list, on, pick, label }) => (
  <div role="tablist" aria-label={label} className="mb-4 flex flex-wrap gap-1 md:mb-5 md:gap-1.5">
    {list.map(([id, name]) => <button key={id} role="tab" aria-selected={on === id} onClick={() => { live.audio.click(); pick(id) }} className={`min-h-11 rounded-[3px] px-2 pt-1 font-semibold leading-tight max-md:grow max-md:text-[0.9rem] md:px-4 ${on === id ? 'bg-bone text-night' : 'bg-ash/60 hover:bg-ash'}`}>{name}</button>)}
  </div>
)

function Lab() {
  const solved = useStore((s) => s.solved), n = projects.filter((p) => solved[p.id]).length
  const says = { clinexus: n === 3 ? 'All three lights are on. You’d have made it out here.' : 'Two pages, read side by side, would have saved them. Start here.', shieldcv: 'Somebody taught the cameras to look away. Find out who.', secureverify: 'One forged card gets everyone inside killed. Check it.', more: 'Scrap and wire. Pick something up. It won’t bite.' }
  const list = [...projects.map((p) => ({ id: p.id, name: p.name, text: p.line, lamp: !!solved[p.id], enter: 'Take the mission', says: says[p.id] })), { id: 'more', name: 'Workbench', text: 'Six smaller builds, all of them playable.', enter: 'Go to the bench', says: says.more }]
  return <Pick page="projects" label="Projects" list={list} />
}
// A chooser with the things themselves marked in the room.
function Pick({ page, label, list, kind }) {
  const item = useStore((s) => s.item), on = list.find((d) => d.id === item) || list[0]
  return <><Spots list={list.map((d) => ({ id: kind ? `${kind}-${d.id}` : d.id, name: d.name, on: d === on, go: () => open(...(d === on ? [d.id] : [page, d.id])) }))} /><Chooser page={page} label={label} list={list} /></>
}
const After = ({ list, parent }) => { const page = useStore((s) => s.page), i = list.findIndex(([id]) => id === page), n = list[i + 1]; return <div className="mt-3 flex border-t border-ash pt-3"><To page={n ? n[0] : 'home'} item={n ? null : parent} className="btn btn-line ml-auto">{n ? `Next: ${n[1]}` : 'Back to the street'}<ArrowRight size={18} aria-hidden /></To></div> }

const MISSION = { clinexus: ConflictMission, shieldcv: PoisonMission, secureverify: ScanMission }
const SAYS = {
  clinexus: 'The hospitals went first. All they left was paper. Find the two that kill together.',
  shieldcv: 'Someone poisoned what the cameras learned. I don’t trust a machine with my back until I’ve checked it.',
  secureverify: 'People come to the gate with papers. Some are real. This one isn’t.',
}
const H = ({ children }) => <h2 className="mb-0.5 mt-3 text-lg font-bold first:mt-0 md:mt-4">{children}</h2>
function Steps({ list }) {
  const [n, setN] = useState(0)
  return (
    <div>
      <ol className="grid gap-1.5">
        {list.map(([step], i) => <li key={step}><button aria-pressed={n === i} onClick={() => { setN(i); live.audio.good(i * 0.6) }} onPointerEnter={() => setN(i)} className={`flex min-h-11 w-full items-center gap-4 rounded-[3px] px-4 pt-1 text-left text-lg font-bold transition-colors ${i === n ? 'bg-blood' : i < n ? 'bg-ash' : 'bg-ash/40'}`}><span className="w-4 text-right tabular-nums">{i + 1}</span>{step}</button></li>)}
      </ol>
      <p role="status" className="mt-3 min-h-[2.6em] leading-snug md:text-lg">{list[n][1]}.</p>
    </div>
  )
}
function Project({ p }) {
  const item = useStore((s) => s.item), tab = ['why', 'how', 'results'].includes(item) ? item : 'try', Mission = MISSION[p.id], i = projects.indexOf(p), next = projects[i + 1]
  return (
    <Frame name={p.name} says={SAYS[p.id]} side={i % 2 ? 'right' : 'left'}>
      <p className="mb-3 font-semibold leading-snug text-ember md:text-lg">{p.proof}</p>
      <Tabs label={p.name} list={[['try', 'Mission'], ['why', 'The story'], ['how', 'How it works'], ['results', 'Results']]} on={tab} pick={(id) => open(p.id, id === 'try' ? null : id)} />
      <div role="tabpanel" className="max-md:text-[0.95rem]">
        {tab === 'try' && <Suspense fallback={<div className="h-[24rem]" />}><Mission /></Suspense>}
        {tab === 'why' && <><p className="text-xl font-semibold leading-snug">{p.line}</p><p className="mb-3 text-dust">{p.note}</p><H>Problem</H><p>{p.problem}</p><H>Solution</H><p>{p.solution}</p><H>My part</H><p>{p.contribution}</p></>}
        {tab === 'how' && <><Steps list={p.architecture} /><H>Built with</H><p>{p.tech.join(', ')}</p></>}
        {tab === 'results' && <>
          {p.results && <><H>Results</H><p>{p.results}</p></>}
          <H>What it does</H><ul className="list-disc pl-5 marker:text-ember">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
          {p.status && <><H>Documents</H><p>Working: {p.status.built.join(', ')}. Planned: {p.status.planned.join(', ')}.</p></>}
          <H>Limits</H><p>{p.limits}</p>
        </>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ash pt-4 max-md:[&_.btn]:px-3 max-md:[&_.btn]:text-[0.92rem] max-md:[&_svg]:hidden md:gap-2.5">
        {p.demo && <Out href={p.demo} className="btn btn-red">Open the demo</Out>}
        {p.github && <Out href={p.github}>View the code</Out>}
        {p.githubNote && <p className="text-dust">{p.githubNote}</p>}
        <To page={next ? next.id : 'more'} className="btn btn-line ml-auto"><span>Next<span className="max-md:sr-only">: {next ? next.name : 'Workbench'}</span></span></To>
      </div>
    </Frame>
  )
}

const BUILD_SAYS = { 'line-follower': 'It never gets lost. I wish I could say the same.', 'face-security': 'One of those faces isn’t one of ours. Look at the eyes.', 'ocr-pipeline': 'Names, numbers, addresses. A machine can read what tired eyes miss.', priorix: 'Everyone shouts that theirs is urgent. Somebody has to choose.', agnirakshak: 'Fire kills faster than they do. This one fights back.', 'weed-detection': 'You want to eat next winter? Pull the right ones.' }
function Bench() {
  return <Pick page="more" label="Workbench" kind="bench" list={moreProjects.map((m) => ({ id: m.id, name: m.name, text: m.note, enter: 'Pick it up', says: BUILD_SAYS[m.id] }))} />
}
function Build({ m }) {
  const Toy = TOYS[m.id] || Queue
  return (
    <Frame name={m.name} side="right" says={BUILD_SAYS[m.id]}>
      <Toy />
      <p className="mt-4 text-lg font-bold">{m.note}</p><p className="mt-1">{m.detail}</p>{m.tech && <p className="mt-1 text-dust">Built with {m.tech.join(', ')}</p>}{m.url && <Out href={m.url} className="btn btn-line mt-3">View the code</Out>}
      <After list={moreProjects.map((x) => [x.id, x.name])} parent="projects" />
    </Frame>
  )
}

const FILE_SAYS = { background: 'That is my file. Every string on it ends in something I built.', experience: 'I recorded everything. The static is bad tonight, so go slowly.', achievements: 'I don’t show these to everyone.', hackfusion: 'Twelve hours. I organised it. Now you keep the lights on.' }
const FILE_TEXT = { background: 'Who I am, what I study, what I’m looking for.', experience: 'Two internships and an ambassador role.', achievements: 'Four hackathon prizes, a silver medal and one stage.', hackfusion: 'The 12-hour hackathon I organised.' }
const FILE_DO = { background: 'Read my file', experience: 'Turn on the radio', achievements: 'Take one down', hackfusion: 'Start the generator' }
function About() {
  return <Pick page="about" label="About me" kind="paper" list={FILES.map(([id, name]) => ({ id, name, text: FILE_TEXT[id], enter: FILE_DO[id], says: FILE_SAYS[id] }))} />
}
// Words in the text that are really projects. Pointing at one lifts its picture off the wall.
const STRINGS = { 'scanned hospital papers': 'clinexus', 'poisoned training data': 'shieldcv', 'a camera that has to know who is at the door': 'face-security', HackFusion: 'hackfusion' }
const lift = (id) => ({ onPointerEnter: () => { live.card = id }, onPointerLeave: () => { live.card = null }, onFocus: () => { live.card = id }, onBlur: () => { live.card = null } })
const strung = (text) => text.split(new RegExp(`(${Object.keys(STRINGS).join('|')})`)).map((t, i) => (STRINGS[t] ? <To key={i} page={STRINGS[t]} className="string" {...lift(STRINGS[t])}>{t}</To> : t))
function Background() {
  useEffect(() => () => { live.card = null }, [])
  return (
    <div className="paper-in -rotate-[0.5deg] bg-paper p-4 text-ink md:p-6">
      <div className="flex gap-4 md:gap-6">
        <img src="/cards/hemanth.webp" alt="Chithaluri Hemanth" width="238" height="288" className="w-24 shrink-0 self-start rotate-[-1.5deg] border-[5px] border-white shadow-[0_3px_10px_rgb(0_0_0/.35)] md:w-36" />
        <dl className="grid content-center gap-y-1.5 text-base leading-snug md:text-lg [&_dd]:font-bold [&_dt]:text-[0.95em]">
          <div><dt>Looking for</dt><dd className="text-[#9c1f33]">{person.openTo.replace('Open to s', 'S').replace(/\.$/, '')}</dd></div>
          {education.map((e) => <div key={e.title}><dt>Studies</dt><dd>{e.title}, {e.org}</dd></div>)}
        </dl>
      </div>
      <div className="mt-4 border-t-2 border-ink/25 pt-3">{person.about.map((p) => <p key={p} className="mt-2 first:mt-0">{strung(p)}</p>)}</div>
    </div>
  )
}
const FILE = { background: Background, experience: RadioLog, achievements: Tags, hackfusion: Crank }
function File({ id, name }) {
  const Body = FILE[id]
  return <Frame name={name} side="right" says={FILE_SAYS[id]}><Body /><After list={FILES} parent="about" /></Frame>
}

const known = [...projects, ...moreProjects]
const GEAR_SAYS = { vision: 'You can’t fight what you can’t see. This finds them first.', software: 'No power, no locks, no light. This bank holds everything up.', interface: 'If nobody can read it, the signal dies. So I make it clear.', hardware: 'Scrap, wire and a small brain. It goes out so I don’t have to.' }
const GEAR_DO = { vision: 'Switch on the camera', software: 'Connect the batteries', interface: 'Open the terminal', hardware: 'Build the rover' }
const GEAR_DONE = { vision: 'There. Now the dark works for us.', software: 'Hear that hum? We have power.', interface: 'It’s going out. Someone will read it.', hardware: 'It’s alive. Go on, little one.' }
function Skills() {
  return <Pick page="skills" label="Skills" kind="crate" list={skills.map((s) => ({ id: s.id, name: s.survival, text: <>{s.name}<span className="mt-1 block text-lg font-semibold text-dust md:text-xl">{s.used}.</span></>, enter: GEAR_DO[s.id], says: GEAR_SAYS[s.id] }))} />
}
// Every skill is a part of the machine on the counter. Fitting one makes the machine do more.
function Gear({ s }) {
  const [fit, setFit] = useState(live.fit[s.id] || []), [pick, setPick] = useState(null), used = pick && known.filter((p) => p.tech?.includes(pick)).map((p) => p.name), full = fit.length === s.items.length
  const add = (list) => { const next = [...new Set([...fit, ...list])]; live.fit = { ...live.fit, [s.id]: next }; setFit(next); if (next.length === s.items.length && !full) { live.audio.power(); useStore.setState({ say: GEAR_DONE[s.id] }) } else live.audio.good(next.length * 0.3) }
  return (
    <Frame name={s.survival} side="right" says={GEAR_SAYS[s.id]}>
      <h2 className="text-xl font-bold leading-snug text-ember md:text-2xl">{s.name}</h2>
      <p className="mt-1">{full ? 'Every part is in. It runs.' : 'Click a part to fit it to the machine. Or throw it around first.'}</p>
      <Spill items={s.items} picked={pick} fitted={fit} onPick={(t) => { setPick(t); add([t]) }} />
      <p role="status" className="mt-3 min-h-[3em] text-lg leading-snug">{pick ? <><strong className="text-ember">{pick}</strong>{used.length ? `: used in ${used.join(', ')}.` : `. ${s.used}.`}</> : `${s.used}.`}</p>
      <div className="flex min-h-11 flex-wrap items-center gap-3">{!full && <button className="btn btn-red" onClick={() => add(s.items)}>Fit them all</button>}<p className="font-bold tabular-nums">{fit.length} of {s.items.length} fitted</p></div>
      <After list={skills.map((x) => [x.id, x.name])} parent="skills" />
    </Frame>
  )
}

function Contact() {
  const [done, setDone] = useState(false), [text, setText] = useState(live.msg)
  useEffect(() => () => { live.sent = 0 }, [])
  const copy = () => navigator.clipboard.writeText(person.email).then(() => { setDone(true); live.audio.good(1); setTimeout(() => setDone(false), 2500) }).catch(() => {})
  const write = (e) => { const t = e.target.value; if (t.length > text.length) live.audio.morse(t.at(-1)); live.msg = t; live.sent = 0; setText(t) }
  const send = (e) => { e.preventDefault(); live.sent = performance.now(); live.audio.key(true); live.audio.morse(text); useStore.setState({ say: 'It’s in your email app now. Press send there, and I’ll hear you.' }); location.href = `mailto:${person.email}?subject=${encodeURIComponent('From your portfolio')}&body=${encodeURIComponent(text)}` }
  return (
    <Frame name="Contact" says="End of the road, and the line still works. Tell me where you need me.">
      <p className="mb-3 text-lg font-semibold leading-snug">{person.openTo}</p>
      <div className="flex flex-wrap items-center gap-3">
        <a className="link break-all text-[1.08rem] font-bold sm:text-xl md:text-2xl" href={`mailto:${person.email}`}>{person.email}</a>
        <button className="btn btn-line" onClick={copy}>{done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}<span aria-live="polite">{done ? 'Copied' : 'Copy'}</span></button>
      </div>
      <form onSubmit={send} className="mt-5">
        <label htmlFor="msg" className="font-semibold">Send a message<span className="font-normal text-dust max-md:hidden">. The transmitter picks it up as you type.</span></label>
        <textarea id="msg" required rows={3} value={text} onChange={write} placeholder="We could use someone like you." className="mt-1.5 block w-full resize-none rounded-[3px] border border-ash bg-char p-3 text-lg leading-snug placeholder:text-dust" />
        <button className="btn btn-red mt-3"><Send size={16} aria-hidden />Write it in my email app</button>
      </form>
      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-ash pt-4"><Out href={person.linkedin}>LinkedIn</Out><Out href={person.github}>GitHub</Out><button className="btn btn-line" onClick={() => setView('resume')}>View my resume</button><a className="link ml-auto self-center text-dust" href="/credits.html">Credits</a></div>
    </Frame>
  )
}

const VIEW = { home: Home, projects: Lab, more: Bench, about: About, skills: Skills, contact: Contact, ...Object.fromEntries([...projects.map((p) => [p.id, () => <Project p={p} />]), ...moreProjects.map((m) => [m.id, () => <Build m={m} />]), ...FILES.map(([id, name]) => [id, () => <File id={id} name={name} />]), ...skills.map((s) => [s.id, () => <Gear s={s} />])]) }
const NAME = Object.fromEntries([...projects, ...moreProjects, ...skills].map((x) => [x.id, x.name]).concat(FILES, [['more', 'Workbench'], ['about', 'About me'], ['projects', 'Research lab'], ['skills', 'Skills'], ['contact', 'Contact']]))

export default function Page() {
  const page = useStore((s) => s.page), spot = useStore((s) => spotOf(s.page, s.item)), stills = useStore((s) => s.stills), trek = useStore((s) => s.trek), touring = useStore((s) => s.tour != null), Body = VIEW[page], main = useRef(), first = useRef(true)
  useEffect(() => {
    document.title = page === 'home' ? `${person.name}, ${person.role}` : `${NAME[page]}, ${person.name}`
    if (!first.current) main.current?.focus({ preventScroll: true }); first.current = false
  }, [page])
  useEffect(() => {
    let from = null // where a drag on the empty part of the screen began
    const aim = (e) => {
      live.aim.x = e.clientX; live.aim.y = e.clientY; live.aim.t = performance.now()
      if (!from || from.id !== e.pointerId) return
      if (e.pointerType === 'mouse' && !e.buttons) return up(e)
      if (!from.on && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 7) { from.on = true; from.x = e.clientX; from.y = e.clientY; live.turn.held = true; getSelection()?.removeAllRanges(); document.documentElement.classList.add('looking', 'around') }
      if (from.on) { const k = e.pointerType === 'touch' ? 0.0075 : 0.0048; turn((e.clientX - from.x) * k, (e.clientY - from.y) * k * 0.8); from.x = e.clientX; from.y = e.clientY }
    }
    // A press that did not become a drag is a click: the torch flashes.
    const up = (e) => { if (!from || from.id !== e.pointerId) return; const { on } = from; from = null; live.turn.held = false; document.documentElement.classList.remove('looking'); if (!on && e.type === 'pointerup') { live.flash = 1; live.audio.flash() } }
    const down = (e) => { aim(e); if (!useStore.getState().muted) live.audio.wake(); if (!e.target.closest?.('[data-solid],button,a,input') && useStore.getState().intro === 'done' && !useStore.getState().stills) from = { id: e.pointerId, x: e.clientX, y: e.clientY } } // browsers only allow sound after a click
    const key = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return
      const s = useStore.getState(); if (s.view !== 'page' || s.intro !== 'done') return
      if (e.shiftKey && /^Arrow/.test(e.key)) { e.preventDefault(); turn({ ArrowLeft: 0.35, ArrowRight: -0.35 }[e.key] || 0, { ArrowUp: 0.25, ArrowDown: -0.25 }[e.key] || 0); return }
      if (e.key === 'Escape' && live.away > 0.12) return faceAhead()
      if (e.key === 'Escape' && s.tour != null) return useStore.getState().leaveTour()
      if (e.key === 'Escape') { if (PARENT[s.page]) open(PARENT[s.page], s.page); else if (s.item) open('home') }
    }
    addEventListener('pointermove', aim, { passive: true }); addEventListener('pointerdown', down, { passive: true }); addEventListener('keydown', key); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { document.documentElement.classList.remove('looking'); live.turn.held = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('pointermove', aim); removeEventListener('pointerdown', down); removeEventListener('keydown', key) }
  }, [])
  const quick = stills || reducedMotion(); useVoice()
  return (
    <div className="look fixed inset-0 z-10 overflow-hidden">
      {trek ? <Trek /> : touring ? <Tour /> : <><div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-night/95 via-night/65 to-transparent md:hidden" /><TopBar />
      <main key={spot} ref={main} tabIndex={-1} className={`absolute inset-0 outline-none ${quick ? '' : 'page-in'}`}><Body /></main></>}
    </div>
  )
}
