import { create } from 'zustand'
import { live } from './live.js'
import { TOUR, moreProjects, projects, skills } from './data/portfolio.js'
import { Audio } from './world/game/audio.js'

export const LOCATIONS = [
  { id: 'city', nav: 'Start', sign: 'Abandoned city', holds: 'Start here' },
  { id: 'about', nav: 'About', sign: 'Survivor database', holds: 'About, education, achievements' },
  { id: 'skills', nav: 'Skills', sign: 'Survival inventory', holds: 'Skills and tools' },
  { id: 'projects', nav: 'Projects', sign: 'Research lab', holds: 'Projects' },
  { id: 'contact', nav: 'Contact', sign: 'Communication tower', holds: 'GitHub, LinkedIn, resume' },
]
// The portfolio's pages and the one above each. Every one has its own address: #projects, #clinexus, #experience.
// Pages with others below them show those one at a time; item is the one in view.
export const FILES = [['background', 'Background'], ['experience', 'Experience'], ['achievements', 'Achievements'], ['hackfusion', 'HackFusion']]
const under = (ids, parent) => Object.fromEntries(ids.map((id) => [id, parent]))
export const PARENT = { home: null, projects: 'home', ...under(projects.map((p) => p.id), 'projects'), more: 'projects', ...under(moreProjects.map((m) => m.id), 'more'), about: 'home', ...under(FILES.map((f) => f[0]), 'about'), skills: 'home', ...under(skills.map((s) => s.id), 'skills'), contact: 'home' }
// Which place in the city a page is shown at. On the way in, each stop on the street is a place of its own.
const INSIDE = { projects: [...projects.map((p) => p.id), 'more'], about: FILES.map((f) => f[0]), skills: skills.map((s) => s.id), more: moreProjects.map((m) => m.id) }
export const spotOf = (page, item) => (page === 'home' && item ? `home-${item}` : INSIDE[page]?.indexOf(item) > 0 ? `${page}-${item}` : page)
const IDS = LOCATIONS.map((l) => l.id)

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function readHash() {
  const [head, sub, item] = location.hash.replace(/^#\/?/, '').split('/')
  if (head === 'resume') return { view: 'resume', tour: null }
  if (head === 'tour') return { view: 'page', page: 'home', item: null, tour: 0, entered: false, place: 'city', panel: null, sub: null }
  if (head === 'walk') return IDS.includes(sub) && sub !== 'city' ? { view: 'world', entered: true, place: sub, panel: sub, sub: item || null } : { view: 'world', entered: true, place: 'city', panel: null, sub: null }
  return { view: 'page', tour: null, page: head in PARENT ? head : 'home', item: (head in PARENT && sub) || null, entered: false, place: 'city', panel: null, sub: null }
}

// Cheap check only: creating a real context here would delay the first paint by seconds.
// World.jsx does the real test and falls back to still pictures.
const webgl = 'WebGL2RenderingContext' in window
const first = readHash()

export const useStore = create((set, get) => ({
  entered: false,
  place: 'city',
  panel: null,
  sub: null,
  page: 'home', item: null, // the open page, and the part of it that is open
  solved: {}, // projects whose puzzle was solved: their light is on
  voice: null, // the recorded line being spoken
  say: null, // what Hemanth says right now, in place of the page's own line
  ready: false,
  progress: { value: 0, label: 'Loading the world' },
  note: null,
  near: null, // the thing within reach of the survivor
  stills: false, // pictures instead of live 3D, for machines that cannot draw it
  live: false, // the visitor asked for live 3D, so do not switch to pictures for them
  visited: [],
  map: false, // full-screen city map
  waypoint: null, // [x, z] picked on the map
  driving: false, downed: false,
  foes: localStorage.getItem('foes') !== 'off', // visitors can switch the infected off
  muted: localStorage.getItem('sound') === 'off',
  trek: false, ran: false, lite: false, // trek: on the run to the lab. It happens once a visit.
  trip: 0, // increases on each travel request so the camera rig reacts even to the same place
  tour: null, // which stop of the one-minute tour is on
  intro: first.view === 'page' && first.page === 'home' && first.tour == null ? 'gate' : 'done', // gate, scare, done. Links to a section skip the opening.
  ...first,
  stills: !webgl || new URLSearchParams(location.search).get('quality') === 'stills',

  // Menu links open the panel at once; signs in the world open it on arrival.
  go: (place, { sub = null, open = true } = {}) =>
    set((s) => ({ place, entered: true, view: 'world', sub, note: null, map: false, panel: open && place !== 'city' ? place : null, trip: s.trip + 1 })),
  open: (page, item = null) => { if (spotOf(page, item) !== spotOf(get().page, get().item)) FILES.some((f) => f[0] === page) ? live.audio.paper() : live.audio.whoosh(); set({ page, item, say: null, trek: false, tour: null }) },
  tourTo: (i) => { const s = get(), d = TOUR[i]; if (d.page !== s.page) live.audio.whoosh(); live.turn.x = Math.round(live.turn.x / (Math.PI * 2)) * Math.PI * 2; live.turn.y = 0; set({ tour: i, page: d.page, item: d.item || null, say: null, trek: false }) },
  leaveTour: () => get().open('home'),
  run: () => { const s = get(); if (s.ran || s.stills || s.lite || !s.ready || reducedMotion()) s.open('projects'); else set({ trek: true, say: null }) },
  arrive: () => { set({ ran: true }); get().open('projects') },
  openPanel: (panel, sub = null) => set({ map: false, panel, place: panel, sub: sub || null, note: null }),
  setSub: (sub) => set({ sub }),
  close: () => set({ panel: null, sub: null, note: null, map: false }),
  setMap: (map) => { if (map) document.exitPointerLock?.(); set((s) => ({ map: map && s.entered && !s.panel })) },
  setWaypoint: (waypoint) => set({ waypoint }),
  setFoes: (foes) => { localStorage.setItem('foes', foes ? 'on' : 'off'); set({ foes }) },
  hush: () => { live.audio.mute(true); set({ muted: true }) }, // for this visit only
  setMuted: (muted) => { localStorage.setItem('sound', muted ? 'off' : 'on'); live.audio.wake(); live.audio.mute(muted); set({ muted }) },
  setView: (view) => { document.exitPointerLock?.(); set((s) => ({ map: false, tour: null, view, entered: view === 'world', panel: null, sub: null, note: null, place: 'city', trip: s.trip + 1 })) },
  setStills: (stills) => set({ map: false, stills, near: null, ready: stills, live: !stills, view: 'page', entered: false, panel: null }),
  setNote: (note) => set({ note }),
  act: () => { const { near: n, openPanel, setNote } = get(); if (get().driving || n?.car) live.game?.toggleCar(); else if (n) n.note ? setNote(n.note) : openPanel(n.place, n.sub) },
  worldFailed: () => set((s) => ({ stills: true, ready: true, view: s.view === 'world' ? 'page' : s.view, entered: false, panel: null })),
}))

live.audio = new Audio(useStore.getState().muted)
useStore.subscribe((s) => { if (s.panel && !s.visited.includes(s.panel)) useStore.setState({ visited: [...s.visited, s.panel] }) })

// Keep the address bar in step with the state, and the state in step with back/forward.
useStore.subscribe((s) => {
  const now = location.hash.replace(/^#\/?/, '')
  const want = s.view === 'resume' ? 'resume' : s.tour != null ? 'tour' : s.view === 'world' ? 'walk' + (s.panel ? `/${s.panel}` + (s.sub ? `/${s.sub}` : '') : '') : s.page === 'home' ? '' : s.page + (s.item ? `/${s.item}` : '')
  // Moving inside a page does not add a step to the back button.
  if (now !== want) history[now.split('/')[0] === want.split('/')[0] ? 'replaceState' : 'pushState'](null, '', want ? `#${want}` : location.pathname + location.search)
})
addEventListener('popstate', () => {
  const next = readHash()
  const s = useStore.getState()
  useStore.setState({ panel: null, sub: null, say: null, trek: false, ...next, trip: next.place && next.place !== s.place ? s.trip + 1 : s.trip })
})
if (import.meta.env.DEV) window.__store = useStore
