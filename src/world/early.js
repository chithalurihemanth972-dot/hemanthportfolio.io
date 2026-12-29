import { early } from './files.js'
import { TIERS, pickTier, scout } from './quality.js'

// The big downloads begin at once, side by side with the 3D code instead of after it.
export default async function start() {
  early(['/kit/physics.bin', '/kit/lab.glb'])
  await scout()
  const q = TIERS[pickTier()]; if (!q) return
  const low = q.lite || q.small ? '-lite' : ''
  early([`/kit/cars${low}.glb`, ...(q.lite ? [] : ['/kit/city.glb']), `/people/hemanth${q.lite ? '-lite' : ''}.bin`])
}
