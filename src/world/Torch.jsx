import { useEffect } from 'react'

export default function Torch({ light }) {
  useEffect(() => { const l = light.current; l.parent.add(l.target); return () => { l.target.removeFromParent() } }, [light])
  return <spotLight ref={light} color="#ffe2b4" angle={0.27} penumbra={0.75} decay={1} distance={60} intensity={0} />
}
