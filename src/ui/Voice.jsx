import { useEffect } from 'react'
import { Square, Volume2 } from 'lucide-react'
import { LINES } from '../data/voice.js'
import { VOICED } from '../data/voiced.js'
import { live } from '../live.js'
import { useStore } from '../store.js'

export const lasts = (id) => VOICED[id]?.[0]
const heard = new Set()
const stop = () => { live.audio.shush(); const s = useStore.getState(); if (s.voice) useStore.setState({ voice: null, ...(s.say === LINES[s.voice]?.text ? { say: null } : {}) }) }
// Says one line. On a page its words appear where Hemanth's lines always do; the tour has its own words on screen.
function speak(id) {
  stop(); if (!VOICED[id]) return
  heard.add(id); useStore.setState({ voice: id, ...(id.startsWith('tour-') ? {} : { say: LINES[id].text }) })
  live.audio.speak(`/voice/${id}.mp3?${VOICED[id][1]}`, () => { if (useStore.getState().voice === id) stop() })
}
// Speaks by itself once per page, and only for someone who has sound on and has clicked something.
export function useVoice() {
  const id = useStore((s) => (s.view !== 'page' || s.intro !== 'done' || s.trek ? null : s.tour != null ? `tour-${s.tour}` : s.item && s.page === 'home' ? null : s.page)), muted = useStore((s) => s.muted)
  useEffect(() => {
    if (!id || !VOICED[id] || muted) return
    const tour = id.startsWith('tour-'), begin = () => { if ((tour || !heard.has(id)) && live.audio.awake && useStore.getState().voice !== id) speak(id) }, t = setTimeout(begin, tour ? 700 : 1100)
    return () => { clearTimeout(t); stop() }
  }, [id, muted])
}
// To hear it again, or for someone whose sound was off.
export function Hear({ id, small, className = '' }) {
  const on = useStore((s) => s.voice === id); if (!VOICED[id]) return null
  const press = () => { if (on) return stop(); const s = useStore.getState(); if (s.muted) { heard.add(id); s.setMuted(false) } else live.audio.wake(); setTimeout(() => speak(id), 60) }
  return <button onClick={press} className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 font-semibold hover:text-ember ${className}`}>{on ? <Square size={16} fill="currentColor" aria-hidden /> : <Volume2 size={19} aria-hidden />}<span className={small ? 'max-md:sr-only' : ''}>{on ? 'Stop' : 'Hear it from me'}</span></button>
}
