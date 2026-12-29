import { rng } from './rng.js'

const FH = 3.5
const GLASS = '#2b2f2f', FRAME = '#4a463f', DARK = '#0b0a09'

// A ruined block. Front faces local +z at z = 0; the body runs back to -d.
// open: leaves the ground floor as a room you can see into.
export function building(kit, { w = 13, d = 11, floors = 5, seed = 1, damage = 1.5, mat = 'plaster', tint = '#a89f90', open = false, simple = false }) {
  const r = rng(seed), bays = Math.max(3, Math.round(w / 3.1)), bw = w / bays, G = open ? 4.4 : 4
  const lvl = (f) => (f === 0 ? 0 : G + (f - 1) * FH)
  // Height of the ruin across the front: a slope of collapse plus noise.
  const lean = r() < 0.5 ? -1 : 1
  const tops = Array.from({ length: bays }, (_, b) => {
    const t = lean > 0 ? b / (bays - 1) : 1 - b / (bays - 1)
    return Math.max(open ? 3 : 2, Math.round(floors - t * t * damage * 1.6 - r() * damage * 0.7))
  })
  const X = (b) => -w / 2 + (b + 0.5) * bw

  for (let b = 0; b < bays; b++) {
    const x = X(b), top = tops[b]
    // Floors, and a dark mass set back so window openings have depth.
    for (let f = 1; f <= top; f++) kit.box('concrete', bw + 0.02, 0.28, d - 0.3, x, lvl(f) - 0.28, -d / 2, { c: '#8f887c' })
    const low = open ? 1 : 0
    if (top > low) { const end = b === 0 ? 1 : b === bays - 1 ? -1 : 0; kit.box('dark', bw + 0.02 - Math.abs(end) * 0.45, lvl(top) - lvl(low) - 0.3, d - 4, x + end * 0.23, lvl(low), -d / 2 - 1.6, { c: DARK, vary: 0 }) }

    for (let f = open ? 1 : 0; f < top; f++) {
      const y = lvl(f), h = lvl(f + 1) - y, last = f === top - 1 && top < floors, ruin = last && r() < 0.75
      if (f === 0) {
        // Shop front: shutter, boards or a dark opening.
        kit.box(mat, 0.55, h, 0.45, x - bw / 2 + 0.27, 0, -0.1, { c: tint })
        kit.box(mat, bw, 0.8, 0.42, x, h - 0.8, -0.1, { c: tint })
        const k = r()
        if (k < 0.42) {
          const drop = r() < 0.4 ? r.range(0.5, 1.6) : 0
          for (let i = 0; i < 9; i++) if (i * 0.36 >= drop) kit.box('metal', bw - 0.5, 0.33, 0.07, x + 0.2, i * 0.36, -0.3 + (i % 2) * 0.03, { c: '#77736a', vary: 0.05 })
        } else if (k < 0.7) {
          for (let i = 0; i < 5; i++) if (r() < 0.8) kit.box('wood', bw - 0.4, 0.27, 0.05, x + 0.2 + r.range(-0.1, 0.1), 0.5 + i * 0.5, -0.18, { r: [0, 0, r.range(-0.09, 0.09)], c: '#a09482' })
        } else {
          kit.box('metal', 0.07, h - 0.8, 0.1, x + 0.2, 0, -0.3, { c: FRAME })
          kit.box('metal', bw - 0.5, 0.07, 0.1, x + 0.2, 2.3, -0.3, { c: FRAME })
        }
        continue
      }
      // Pier, sill wall, lintel.
      kit.box(mat, 0.62, ruin ? h * r.range(0.35, 0.95) : h, 0.4, x - bw / 2 + 0.31, y, -0.2, { c: tint })
      kit.box(mat, bw, ruin ? r.range(0.4, 0.95) : 0.95, 0.34, x, y, -0.2, { c: tint })
      if (ruin) {
        for (let i = 0; i < 4; i++) { const rx = x + r.range(-bw / 2, bw / 2); kit.rod('metal', [rx, y + 0.8, -0.2], [rx + r.range(-0.4, 0.4), y + r.range(1.4, 2.6), -0.2 + r.range(-0.5, 0.6)], 0.022, { c: '#6a5140', sides: 3 }) }
        continue
      }
      kit.box(mat, bw, 0.5, 0.34, x, y + h - 0.5, -0.2, { c: tint })
      kit.box('concrete', bw - 0.35, 0.09, 0.2, x + 0.3, y + 0.95, 0.06, { c: '#9a9385' })
      if (simple) continue
      const ww = bw - 0.62, wh = h - 1.45, wx = x + 0.31, wy = y + 0.95
      kit.box('metal', 0.06, wh, 0.07, wx, wy, -0.24, { c: FRAME })
      kit.box('metal', ww, 0.06, 0.07, wx, wy + wh * 0.64, -0.24, { c: FRAME })
      for (const s of [-1, 1]) {
        const k = r()
        if (k < 0.45) kit.box('glass', ww / 2 - 0.05, wh * (k < 0.12 ? 0.5 : 1) - 0.05, 0.02, wx + (s * ww) / 4, wy, -0.26, { c: GLASS })
        else if (k < 0.52) kit.box('fabric', ww / 2 - 0.1, wh * r.range(0.5, 0.95), 0.03, wx + (s * ww) / 4, wy + wh * 0.06, -0.4, { c: '#6f675a' })
      }
      if (r() < 0.12) { // small balcony
        kit.box('concrete', bw * 0.9, 0.14, 1.1, x + 0.2, y - 0.05, 0.5, { c: tint })
        for (let i = 0; i < 9; i++) kit.rod('metal', [x + 0.2 - bw * 0.43 + (i * bw * 0.86) / 8, y, 1], [x + 0.2 - bw * 0.43 + (i * bw * 0.86) / 8, y + 0.95, 1], 0.015, { c: '#4d4740', sides: 3 })
        kit.box('metal', bw * 0.88, 0.05, 0.05, x + 0.2, y + 0.95, 1, { c: '#4d4740' })
      } else if (r() < 0.1) kit.box('metal', 0.85, 0.6, 0.5, x + 0.4, y + 0.25, 0.25, { c: '#9b968a', r: [0, 0, r.range(-0.12, 0.12)] })
    }
    // Side walls follow the height of the end bays.
    if (b === 0 || b === bays - 1) {
      const s = b === 0 ? -1 : 1, H = lvl(top)
      const y0 = 0
      const cells = Math.round(d / 3.4), cd = d / cells
      for (let f = 0; f < top; f++) for (let c = 0; c < cells; c++) {
        const cz = -(c + 0.5) * cd, fy = lvl(f), fh = lvl(f + 1) - fy
        if (f === top - 1 && top < floors && r() < 0.45) { kit.box(mat, 0.34, fh * r.range(0.2, 0.7), cd, s * (w / 2 - 0.17), fy, cz, { c: tint }); continue }
        if (f > 0 && r() < 0.35) {
          kit.box(mat, 0.34, 1, cd, s * (w / 2 - 0.17), fy, cz, { c: tint })
          kit.box(mat, 0.34, fh - 2.5, cd, s * (w / 2 - 0.17), fy + 2.5, cz, { c: tint })
          kit.box(mat, 0.34, 1.5, cd * 0.3, s * (w / 2 - 0.17), fy + 1, cz - cd * 0.35, { c: tint })
          kit.box(mat, 0.34, 1.5, cd * 0.3, s * (w / 2 - 0.17), fy + 1, cz + cd * 0.35, { c: tint })
        } else kit.box(mat, 0.34, fh, cd, s * (w / 2 - 0.17), fy, cz, { c: tint, vary: 0.05 })
      }
      if (top === floors) kit.box(mat, 0.34, 0.8, d, s * (w / 2 - 0.17), H + y0, -d / 2, { c: tint })
    }
    if (top === floors) {
      kit.box(mat, bw, 0.85, 0.34, x, lvl(top), -0.2, { c: tint })
      kit.box('concrete', bw, 0.16, 0.6, x, lvl(top) + 0.8, -0.16, { c: '#8f887c' })
      if (r() < 0.3) { kit.box('metal', 1.5, 1.7, 1.5, x, lvl(top) + 1, -d / 2, { c: '#7c766b' }); kit.rod('metal', [x + 0.6, lvl(top), -2], [x + 0.75, lvl(top) + 4, -2], 0.03, { c: '#544d44', sides: 3 }) }
    }
  }
  if (!open) kit.box(mat, w, lvl(Math.min(...tops)), 0.3, 0, 0, -d + 0.15, { c: tint })
  return { height: lvl(Math.max(...tops)), tops }
}

// The room at the base of an open building.
export function room(kit, { w = 13, d = 7.5, h = 4.1, wall = '#8d8577' }) {
  kit.box('concrete', w, 0.16, d + 0.6, 0, 0, -d / 2, { c: '#7d766a' })
  kit.box('plaster', w, h, 0.25, 0, 0, -d, { c: wall, uv: 0.3 })
  for (const s of [-1, 1]) {
    kit.box('plaster', 0.3, h, d, s * (w / 2 - 0.15), 0, -d / 2, { c: wall, uv: 0.3 })
    kit.box('concrete', 0.7, h + 0.3, 0.7, s * (w / 2 - 0.35), 0, -0.1, { c: '#958d80' })
  }
  kit.box('concrete', w, 0.55, 0.45, 0, h - 0.15, -0.1, { c: '#8b8477' })
  // Broken wall left at one side of the opening.
  kit.box('plaster', 1.6, 1.5, 0.3, -w / 2 + 1.3, 0, -0.1, { c: wall })
  kit.box('plaster', 0.9, 0.8, 0.3, -w / 2 + 2.5, 0, -0.1, { c: wall, r: [0, 0, 0.12] })
}
