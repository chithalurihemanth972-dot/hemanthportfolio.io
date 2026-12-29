import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../live.js'
import { useStore } from '../store.js'
import { SPOTS } from './places.js'
import { canvasTexture } from './build/textures.js'

// THE LAST DEVELOPER, standing in the street behind Hemanth. Real letters in the scene: the torch and the fires light them,
// and he stands in front of them. Sizes follow .poster-title in index.css, so the picture shown first and this one match.
const ROW = 512, FONT = 500, FAR = 6, WORDS = ['THE LAST', 'DEVELOPER']
function paint() {
  const wide = []
  const map = canvasTexture(2048, ROW * 2, (c, w) => {
    c.font = `900 ${FONT}px "Big Shoulders Stencil Variable"`; c.textBaseline = 'middle'; c.fillStyle = '#f7ece1'
    WORDS.forEach((t, i) => { wide[i] = c.measureText(t).width; c.fillText(t, 8, ROW * (i + 0.5) + 14) })
    // Weather: chips knocked out of the paint, and grime running down.
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * ROW * 2, h = 40 + r() * 190, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(70,44,28,.4)'); g.addColorStop(1, 'rgba(70,44,28,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + r() * 13, h) }
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 520; i++) { c.globalAlpha = 0.35 + r() * 0.65; c.beginPath(); c.ellipse(r() * w, r() * ROW * 2, 0.6 + r() * r() * 7, 0.6 + r() * r() * 4, r() * 3, 0, 7); c.fill() }
  })
  return { map, wide }
}
export default function Title({ lite }) {
  const g = useRef(), a = useRef(0), key = useRef('')
  const { words, mat, back, wide } = useMemo(() => {
    const { map, wide } = paint()
    const words = WORDS.map((_, i) => { const w = (wide[i] + 16) / FONT, geo = new THREE.PlaneGeometry(w, ROW / FONT).translate(w / 2, 0, 0), u = geo.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (u.getX(k) * (wide[i] + 16)) / 2048, 1 - (i + 1) / 2 + u.getY(k) / 2); return geo })
    const all = { map, transparent: true, depthWrite: false, fog: false, alphaTest: 0.02 } // the empty parts are thrown away before any light is worked out for them
    const mat = lite ? new THREE.MeshBasicMaterial(all) : new THREE.MeshStandardMaterial({ ...all, roughness: 0.75, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.26 })
    return { words, mat, back: new THREE.MeshBasicMaterial({ ...all, color: '#1d1815' }), wide: wide.map((w) => w / FONT) }
  }, [lite])
  useEffect(() => () => { mat.map.dispose(); mat.dispose(); back.dispose(); words.forEach((w) => w.dispose()) }, [mat, back, words])
  useFrame(({ size, invalidate }, dt) => {
    const s = useStore.getState(), o = g.current, on = s.view === 'page' && s.page === 'home' && !s.item && s.intro === 'done' && s.tour == null && !s.trek
    const to = on ? 1 - Math.min(1, Math.max(0, (live.away || 0) - 0.1) * 3) : 0; a.current += (to - a.current) * (1 - Math.exp(-Math.min(dt, 0.1) * (to ? 3 : 9))); if (Math.abs(to - a.current) < 0.004) a.current = to; else if (lite) invalidate()
    mat.opacity = back.opacity = a.current; o.visible = a.current > 0.004
    const k = `${size.width}x${size.height}`; if (k === key.current) return; key.current = k
    const S = SPOTS.home, big = size.width >= 768, H = 2 * FAR * Math.tan(((big ? 54 : 66) * Math.PI) / 360), W = (H * size.width) / size.height, unit = H / size.height, vh = size.height * unit / 100, vw = W / 100
    const em = big ? Math.min((92 * vw - 20 * vh) / 7.05, 27 * vh) : 22.6 * vw
    o.rotation.set(S.view.pitch, S.view.yaw, 0, 'YXZ'); o.position.copy(S.pos).add(new THREE.Vector3(0, 0, -FAR).applyEuler(o.rotation)); const [one, two] = o.children
    one.scale.setScalar(em); two.scale.setScalar(em)
    if (big) { one.position.set(-10 * vh - (wide[0] + 0.355) * em, 4 * vh, 0); two.position.set(10 * vh - 0.355 * em, 4 * vh, 0) }
    else { const y = (50 - 13 - 19) * vh - em * 0.42; one.position.set((-wide[0] * em) / 2, y, 0); two.position.set((-wide[1] * em) / 2, y - em * 0.84, 0) } // 19: the phone view is lifted by that much
  })
  // Dark sheets close behind the front one give the letters their thickness.
  return <group ref={g} name="title">{words.map((w, i) => <group key={i}><mesh geometry={w} material={mat} renderOrder={9} />{[1, 2, 3].map((k) => <mesh key={k} geometry={w} material={back} position-z={-0.036 * k} renderOrder={8} />)}</group>)}</group>
}
