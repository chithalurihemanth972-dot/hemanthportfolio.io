import { useEffect, useRef } from 'react'
import { live } from '../live.js'
import { reducedMotion } from '../store.js'

// The landing as pictures of the real street, shown at once while the 3D loads: the empty street, the same street full of
// the infected (seen only in the torch beam), the title, and Hemanth in front of it. Made by scripts/bake-landing.mjs.
const Words = ({ className = '' }) => <span className={`poster-title ${className}`}><span className="md:justify-self-end">The last</span><span>Developer</span></span>
const Pic = ({ name, className = '' }) => <picture><source media="(max-width: 767px)" srcSet={`/landing/${name}-tall.avif`} /><img src={`/landing/${name}.avif`} alt="" className={`absolute inset-0 size-full object-cover ${className}`} /></picture>

export default function Poster() {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current, still = reducedMotion(), p = { x: 0.3, y: 0.62 }; let id, was = performance.now()
    const draw = (now) => {
      id = requestAnimationFrame(draw); const k = 1 - Math.exp(-Math.min(0.1, (now - was) / 1000) * 9); was = now
      const own = live.aim.t && now - live.aim.t < (matchMedia('(pointer: coarse)').matches ? 2500 : 1e9), t = now / 1000 // without a mouse the torch searches the street by itself
      const x = own ? live.aim.x / innerWidth : 0.5 + Math.sin(t * 0.55) * 0.36, y = own ? live.aim.y / innerHeight : 0.55 + Math.sin(t * 0.9) * 0.09
      p.x += (x - p.x) * k; p.y += (y - p.y) * k; el.style.setProperty('--x', `${(p.x * innerWidth).toFixed(1)}px`); el.style.setProperty('--y', `${(p.y * innerHeight).toFixed(1)}px`)
    }
    if (!still) id = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div ref={ref} aria-hidden className="poster pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-night">
      <Pic name="dark" className="brightness-[0.42]" /><Pic name="lit" className="beam" />
      <Words className="opacity-40" /><Words className="beam" />
      <Pic name="hemanth" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night via-night/60 to-transparent md:h-2/5" />
    </div>
  )
}
