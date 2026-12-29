import { useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { LOCATIONS, useStore } from '../store.js'
import { SIGNS, THINGS } from './places.js'

// Labels pinned to the world. They fade out with distance.
function Pin({ at, near, far, dot, children }) {
  const el = useRef(), g = useRef()
  useFrame(({ camera }) => {
    if (!el.current) return
    const d = camera.position.distanceTo(at), s = useStore.getState()
    const o = s.entered && !s.panel ? Math.min(1, (d - near) / 2, (far - d) / 8) : 0
    if (!dot) g.current.position.y = at.y + Math.max(0, d - 12) * 0.075 // stays above the survivor's head from far away
    el.current.style.opacity = Math.max(0, o); el.current.style.visibility = o > 0.05 ? 'visible' : 'hidden'
  })
  return <group ref={g} position={at}><Html center zIndexRange={[15, 0]} pointerEvents={dot ? 'none' : 'auto'}><div ref={el} style={{ visibility: 'hidden' }}>{children}</div></Html></group>
}

export default function Signs() {
  const { go } = useStore.getState()
  return (
    <>
      {LOCATIONS.filter((l) => l.id !== 'city').map((l) => (
        <Pin key={l.id} at={SIGNS[l.id]} near={3} far={62}>
          <button onClick={() => go(l.id)} className="whitespace-nowrap rounded-[3px] border-2 border-bone/80 bg-night/85 px-3.5 pb-1 pt-2 text-left leading-tight hover:bg-blood">
            <span className="text-lg font-bold">{l.sign}</span><br /><span className="text-[0.92rem] text-bone/80">{l.holds}</span>
          </button>
        </Pin>
      ))}
      {THINGS.map((n) => (
        <Pin key={n.id} dot at={n.at} near={0.2} far={n.place ? 16 : 24}><span className="block size-2.5 rounded-full border-2 border-night/80 bg-bone" /></Pin>
      ))}
    </>
  )
}
