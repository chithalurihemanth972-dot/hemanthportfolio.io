import * as THREE from 'three'
import { picture } from '../pictures.js'

export const TEXTURE_NAMES = ['concrete', 'plaster', 'brick', 'asphalt', 'dirt', 'metal', 'wood']

async function tile(file, srgb, flat) {
  const t = await picture(`/surfaces/${file}.avif`, { srgb, flip: true })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = flat ? 1 : 8 // costly without a GPU
  return t
}

// size is 1024 or 512. flat skips the relief and roughness maps for machines without a real GPU.
export async function loadSurfaces({ size, flat }, onEach) {
  const out = { grime: await tile('grime') }
  await Promise.all(TEXTURE_NAMES.map(async (n) => {
    const [map, normalMap, roughnessMap] = await Promise.all([tile(`${n}-color-${size}`, true, flat), ...(flat ? [] : [tile(`${n}-normal-${size}`), tile(`${n}-rough-512`)])])
    out[n] = flat ? { map } : { map, normalMap, roughnessMap }
    await onEach()
  }))
  return out
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d', { willReadFrequently: true }), w, h) // drawn by the processor: the first drawing on the graphics card stalls Chrome for a quarter of a second
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
