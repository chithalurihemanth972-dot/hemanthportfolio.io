import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Kit } from '../build/kit.js'
import { canvasTexture } from '../build/textures.js'
import { useStore } from '../../store.js'

// What the machines in the store, on the workbench and at the tower are made from.
export const FONT = '"Overpass Variable", sans-serif', STENCIL = '"Big Shoulders Stencil Variable", sans-serif', HALF = Math.PI / 2
export const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o })
export const MAT = { paint: std({ vertexColors: true, roughness: 0.62, metalness: 0.15 }), steel: std({ vertexColors: true, roughness: 0.38, metalness: 0.75 }), cloth: std({ vertexColors: true, roughness: 0.95 }) }
export const RED = std({ color: '#a3202c', roughness: 0.45 }), DARK = std({ color: '#1b1a18', roughness: 0.65 }), STEEL = std({ color: '#8d8a82', roughness: 0.35, metalness: 0.75 })
export const ease = (from, to, k, dt) => from + (to - from) * Math.min(1, dt * k)

// Everything on a machine that never moves, joined into one mesh for each material.
export function Fixed({ make }) {
  const group = useMemo(() => { const k = new Kit(); make(k); return k.build(MAT) }, [])
  useEffect(() => () => group.children.forEach((m) => m.geometry.dispose()), [group])
  return <primitive object={group} dispose={null} />
}

// A lit picture that is drawn again a few times a second, but only while someone is near enough to see it.
export function Screen({ size, px, draw, fps = 12, position, rotation, glow = 1 }) {
  const ref = useRef(), next = useRef(0), at = useMemo(() => new THREE.Vector3(), []), tex = useMemo(() => canvasTexture(px[0], px[1], (c, w, h) => draw(c, w, h, 0)), [])
  useEffect(() => () => tex.dispose(), [tex])
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime; if (t < next.current) return
    next.current = t + 1 / fps; if (ref.current.getWorldPosition(at).distanceTo(camera.position) > 8) return
    const c = tex.image.getContext('2d', { willReadFrequently: true }); c.save(); draw(c, px[0], px[1], t); c.restore(); tex.needsUpdate = true
  })
  return <mesh ref={ref} position={position} rotation={rotation}><planeGeometry args={size} /><meshBasicMaterial map={tex} color={[glow, glow, glow]} fog={false} /></mesh>
}

let halo
export const Glow = ({ color = '#ffb25c', ...rest }) => { halo ||= canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }); return <sprite {...rest}><spriteMaterial map={halo} color={color} blending={THREE.AdditiveBlending} depthWrite={false} transparent fog={false} /></sprite> }

// In the walkable city a thing opens its part of the panel. The end of a look-around drag does not count.
export function Hot({ onPick, children, ...rest }) {
  const over = (on) => (e) => { e.stopPropagation(); document.body.style.cursor = on && !document.pointerLockElement ? 'pointer' : '' }
  return <group {...rest} onClick={(e) => { e.stopPropagation(); const s = useStore.getState(); if (e.delta < 6 && s.entered && !s.map && !document.pointerLockElement) onPick() }} onPointerOver={over(true)} onPointerOut={over(false)}>{children}</group>
}
