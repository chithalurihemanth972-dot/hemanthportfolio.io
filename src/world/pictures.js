import * as THREE from 'three'

// A picture, unpacked away from the main thread so the page does not stall.
export async function picture(url, { srgb, flip } = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(`Missing picture ${url}`)
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
  t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true
  return t
}
