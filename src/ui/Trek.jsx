import { useEffect, useRef } from 'react'
import { live } from '../live.js'
import { useStore } from '../store.js'

// On the run to the lab there is nothing to read but what Hemanth shouts, how far it is, and the way out.
export default function Trek() {
  const say = useStore((s) => s.say), arrive = useStore((s) => s.arrive), togo = useRef(), touch = matchMedia('(pointer: coarse)').matches
  useEffect(() => { const t = setInterval(() => { if (togo.current) togo.current.textContent = live.togo ? `${live.togo} m to the lab` : '' }, 90); const k = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); arrive() } }; addEventListener('keydown', k, true); return () => { clearInterval(t); removeEventListener('keydown', k, true) } }, [arrive])
  return (
    <main aria-label="Run to the lab" className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-night/70 via-transparent via-35% to-transparent px-4 pb-6 pt-4 md:px-10 md:pb-10 md:pt-6">
      <div className="flex items-start justify-between gap-4"><p ref={togo} className="font-stencil text-3xl font-black leading-none tabular-nums md:text-6xl" /><button className="btn btn-line pointer-events-auto shrink-0 whitespace-nowrap px-6 text-lg" onClick={arrive}>Skip to the lab</button></div>
      <div><p aria-live="polite" key={say} className="stamp max-w-[24ch] font-stencil text-[clamp(2.2rem,min(6vw,13svh),5.6rem)] font-black leading-[0.92] [text-shadow:0_2px_24px_rgb(17_16_15/.9)]">{say}</p>{!live.ride && <p className="mt-3 font-semibold text-dust">{touch ? 'Swipe to look around.' : 'Your mouse aims the torch. Drag to look around.'}</p>}</div>
    </main>
  )
}
