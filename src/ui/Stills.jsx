import { useEffect, useRef, useState } from 'react'
import { spotOf, useStore } from '../store.js'

// Pictures of the same places, for computers that cannot draw them live. The torch is a cheap CSS light.
export default function Stills() {
  const page = useStore((s) => spotOf(s.page, s.item)), torch = useRef(), [was, setWas] = useState(page)
  useEffect(() => {
    const move = (e) => { torch.current?.style.setProperty('--x', `${e.clientX}px`); torch.current?.style.setProperty('--y', `${e.clientY}px`) }
    addEventListener('pointermove', move, { passive: true }); return () => removeEventListener('pointermove', move)
  }, [])
  return (
    <div ref={torch} className="absolute inset-0">
      {/* The last picture stays underneath until the next one has faded in. */}
      {was !== page && <img src={`/stills/${was}.avif`} alt="" className="absolute inset-0 size-full object-cover" />}
      <img key={page} src={`/stills/${page}.avif`} alt="" className="still-in absolute inset-0 size-full object-cover" onAnimationEnd={() => setWas(page)} />
      <div className="css-torch" />
    </div>
  )
}
