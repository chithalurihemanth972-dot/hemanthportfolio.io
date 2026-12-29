import { useEffect, useRef, useState } from 'react'
import { Play, Volume2, VolumeX } from 'lucide-react'
import { live } from '../live.js'
import { reducedMotion, useStore } from '../store.js'
import { Who } from './Page.jsx'
import Poster from './Poster.jsx'

// The first thing anyone sees: Hemanth in the dark street, and the visitor's own torch. Walking in brings the street to life.
export default function Gate() {
  const ready = useStore((s) => s.ready), stills = useStore((s) => s.stills), value = useStore((s) => s.progress.value), muted = useStore((s) => s.muted), setMuted = useStore((s) => s.setMuted)
  const [going, setGoing] = useState(false), box = useRef(), touch = matchMedia('(pointer: coarse)').matches
  const enter = (scene) => { live.audio.radio(0); useStore.setState({ intro: scene && !stills && !reducedMotion() ? 'scare' : 'done' }) }
  const skip = () => { useStore.getState().hush(); enter(false) } // no sound for someone who chose not to walk in
  const walk = () => { live.audio.wake(); live.audio.key(true); setGoing(true) }
  useEffect(() => { if (ready) live.audio.prime() }, [ready])
  useEffect(() => { if (going && (ready || stills)) enter(true) }, [going, ready, stills])
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { const k = (e) => e.key === 'Escape' && skip(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  return (
    <section ref={box} tabIndex={-1} aria-label="Opening" className="fixed inset-0 z-50 isolate flex touch-none flex-col justify-between overflow-hidden bg-night outline-none">
      <Poster />
      <div className="flex items-center justify-between px-4 pt-3 md:px-10 md:pt-5">
        <p className="font-semibold [text-shadow:0_1px_8px_rgb(17_16_15)] md:text-lg">{touch ? 'Drag your torch.' : 'Move your torch.'} We’re not alone.</p>
        <button className="inline-flex min-h-11 items-center gap-2 px-2 font-semibold hover:text-ember" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={20} aria-hidden /> : <Volume2 size={20} aria-hidden />}</button>
      </div>
      <Who>
        <button className="btn btn-red min-h-14 min-w-[13.5rem] px-7 text-xl tabular-nums" disabled={going} onClick={walk}>{going ? `Opening, ${Math.round(value * 100)}%` : 'Walk in with me'}</button>
        <button className="btn btn-line min-h-14 px-6 text-xl" onClick={() => { live.audio.wake(); enter(false); useStore.getState().tourTo(0) }}><Play size={20} aria-hidden />1-minute tour</button>
        <button className="link min-h-11 px-2 font-semibold" onClick={skip}>Skip the intro</button>
      </Who>
    </section>
  )
}
