import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { spotOf, useStore } from './store.js'
import { live } from './live.js'
import Stills from './ui/Stills.jsx'
import Gate from './ui/Gate.jsx'
import Page from './ui/Page.jsx'
import Resume from './ui/Resume.jsx'

const loadWorld = () => import('./world/World.jsx'), World = Object.assign(lazy(loadWorld), { preload: () => loadWorld().catch(() => {}) }), Walk = lazy(() => import('./ui/Walk.jsx'))

// If anything in 3D breaks, show pictures of the same places instead of a blank screen.
class Guard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err) { console.error('3D world failed, showing still pictures.', err); useStore.getState().worldFailed() }
  render() { return this.state.failed ? null : this.props.children }
}

// Let the text paint before the GPU work starts.
function LateWorld() {
  const [go, setGo] = useState(false)
  useEffect(() => { const t = setTimeout(() => { World.preload(); import('./world/early.js').then((m) => m.default()).catch(() => {}).then(() => setGo(true)) }, 120); return () => clearTimeout(t) }, [])
  return go && <Suspense fallback={null}><World /></Suspense>
}

export default function App() {
  const view = useStore((s) => s.view), ready = useStore((s) => s.ready), stills = useStore((s) => s.stills), close = useStore((s) => s.close), page = useStore((s) => s.page), item = useStore((s) => s.item), intro = useStore((s) => s.intro)
  const told = intro === 'done' || view !== 'page'
  useEffect(() => { if (ready) live.audio.ahead() }, [ready])
  useEffect(() => { document.documentElement.style.overflow = view === 'resume' ? '' : 'hidden' }, [view]) // only the resume, a document, scrolls
  useEffect(() => { // M works everywhere in the world, with or without live 3D
    const onKey = (e) => { if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const s = useStore.getState(); if (s.view === 'world') s.setMap(!s.map) }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  useEffect(() => { if (view === 'resume') scrollTo({ top: 0, behavior: 'instant' }) }, [view])

  if (view === 'resume') return <Resume />
  const roam = view === 'world' && !stills
  return (
    <>
      <div className="fixed inset-0 overflow-hidden bg-night">
        {/* A picture of the first view stands in until the street is ready. */}
        {!stills && !ready && told && <img src={`/stills/${spotOf(page, item)}.avif`} alt="" className="absolute inset-0 size-full object-cover" />}
        {stills ? <Stills /> : <Guard><LateWorld /></Guard>}
        <div className="lens" /><div id="danger" className="danger" />
        {roam && <Suspense fallback={null}><Walk /></Suspense>}
      </div>
      {!roam && <div inert={!told} className="transition-opacity duration-1000" style={{ opacity: told ? 1 : 0 }}><Page /></div>}
      {!roam && intro === 'gate' && <Gate />}
    </>
  )
}
