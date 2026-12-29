// The street plan as plain numbers. The 3D builder, physics, zombie navigation, radar and map all read this,
// so moving a road or building here moves it everywhere. No three.js in this file: the interface imports it.
export const AVENUES = [-60, 0, 60]          // run along z
export const STREETS = [63, 7, -35, -91]     // run along x
export const SLOTS = [49, 35, 21, -7, -21, -49, -63, -77] // building plots between the streets
export const BOUNDS = { x0: -72, x1: 94, z0: -142, z1: 71 }
export const SHORE = 87                      // where sand meets sea

// [x0, x1, z0, z1]
export const ROADS = [
  ...AVENUES.map((x) => [x - 6.2, x + 6.2, x ? -96.8 : -108, 68.8]),
  ...STREETS.map((z) => [-66, 66, z - 5.7, z + 5.7]),
]
const inStreet = (z, pad = 6) => STREETS.some((s) => Math.abs(z - s) < pad)
export const WALKS = []
for (const x of AVENUES) for (const s of [-1, 1]) {
  // Pavement runs beside each avenue and stops wherever a street crosses.
  if (x === -60 && s < 0) { WALKS.push([-70, -66.2, -98, 70]); continue }
  if (x === 60 && s > 0) { WALKS.push([66.2, 70, -98, 70]); continue }
  const a = Math.min(x + s * 6.2, x + s * 10), b = Math.max(x + s * 6.2, x + s * 10)
  for (const [z0, z1] of [[13, 57], [-29, 1], [-85, -41]]) WALKS.push([a, b, z0, z1])
  if (!x) WALKS.push([a, b, -108, -97])
}
for (const z of STREETS) for (const s of [-1, 1]) {
  if (z === 63 && s > 0) { WALKS.push([-66, 66, 68.8, 70]); continue }
  if (z === -91 && s < 0) { WALKS.push([-66, -10, -98, -96.8], [10, 66, -98, -96.8]); continue }
  for (const x of [-1, 1]) WALKS.push([x < 0 ? -50 : 10, x < 0 ? -10 : 50, z + (s > 0 ? 5.7 : -7), z + (s > 0 ? 7 : -5.7)])
}

// Plots. ry turns the front (+z) towards its street. st marks the open building of a portfolio station.
const E = Math.PI / 2
export const LOTS = []
for (const s of [-1, 1]) for (const z of SLOTS) {
  const st = s < 0 ? (z === -21 ? 'about' : z === -77 ? 'skills' : null) : z === -49 ? 'projects' : null
  if (st !== 'skills') LOTS.push({ x: s * 10, z, ry: s < 0 ? E : -E, st, row: 'main' })
  LOTS.push({ x: s * 50, z, ry: s < 0 ? -E : E, row: 'inner' })
}
for (let z = 63; z >= -91; z -= 14) LOTS.push({ x: -70, z, ry: E, row: 'west' })
for (let x = -70; x <= 70; x += 14) LOTS.push({ x, z: 70, ry: Math.PI, row: 'north' })
for (const x of [-70, -56, -42, 42, 56, 70]) LOTS.push({ x, z: -98, ry: 0, row: 'south' })
for (const l of LOTS) {
  const d = 11, h = 6.65
  l.rect = l.ry === E ? [l.x - d, l.x, l.z - h, l.z + h] : l.ry === -E ? [l.x, l.x + d, l.z - h, l.z + h] : l.ry ? [l.x - h, l.x + h, l.z, l.z + d] : [l.x - h, l.x + h, l.z - d, l.z]
}

// Yards behind the buildings, reached from the side streets.
export const YARDS = [-1, 1].flatMap((s) => [[14, 56], [-28, 0], [-84, -42]].map(([z0, z1]) => [s < 0 ? -39 : 21, s < 0 ? -21 : 39, z0, z1]))

export const STOPS = { city: [0, 34.6], about: [-10, -21], projects: [10, -49], skills: [-10, -77], contact: [0, -114] }
// Doorstep of each station: where a route ends. The infected stay out of the circles around them.
export const DOORS = { city: [1.2, 34], about: [-7.5, -21], projects: [7.5, -49], skills: [-7.5, -77], contact: [0, -111] }
export const SAFE = [['city', 1, 38, 8], ['about', -12, -21, 11], ['projects', 12, -49, 11], ['skills', -12, -77, 11], ['contact', 0, -116, 13]]
export const inSafe = (x, z, pad = 0) => SAFE.some(([, a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r + pad) ** 2)
export { inStreet }
