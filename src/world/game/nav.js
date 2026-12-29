import { BOUNDS } from '../../citymap.js'

// One-metre grid of the city. A flood fill from the target gives every cell its walking distance, so any number
// of infected can find a way round buildings for the price of one search. Routes on the map use the same fill.
const { x0, x1, z0, z1 } = BOUNDS
const W = x1 - x0, H = z1 - z0, N = W * H, FAR = 65535
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1]

export class Nav {
  constructor({ walls, solids }) {
    this.solid = new Uint8Array(N)
    const pad = 0.42
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = x0 + i + 0.5, z = z0 + j + 0.5
      if (!i || !j || i === W - 1 || j === H - 1 || (x > 70 && (z < -110 || z > 82)) || x > 86) this.solid[j * W + i] = 1
    }
    const fill = (a, b, c, d, test) => { for (let j = Math.max(0, Math.floor(c - z0)); j <= Math.min(H - 1, Math.floor(d - z0)); j++) for (let i = Math.max(0, Math.floor(a - x0)); i <= Math.min(W - 1, Math.floor(b - x0)); i++) { const x = x0 + i + 0.5, z = z0 + j + 0.5; if (x > a && x < b && z > c && z < d && (!test || test(x, z))) this.solid[j * W + i] = 1 } }
    for (const [a, b, c, d] of walls) fill(a - pad, b + pad, c - pad, d + pad)
    for (const s of solids) {
      const r = Math.hypot(s.hx, s.hz) + pad, c = Math.cos(s.ry), n = Math.sin(s.ry)
      fill(s.x - r, s.x + r, s.z - r, s.z + r, (x, z) => { const dx = x - s.x, dz = z - s.z; return Math.abs(dx * c - dz * n) < s.hx + pad && Math.abs(dx * n + dz * c) < s.hz + pad })
    }
    this.queue = new Int32Array(N)
  }
  cell(x, z) { const i = Math.floor(x - x0), j = Math.floor(z - z0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i }
  open(x, z) { const c = this.cell(x, z); return c >= 0 && !this.solid[c] }
  nearest(x, z) { // closest walkable cell
    const c = this.cell(x, z)
    if (c >= 0 && !this.solid[c]) return c
    for (let r = 1; r < 14; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const k = this.cell(x + i, z + j); if (k >= 0 && !this.solid[k]) return k }
    return -1
  }
  // Fills dist (steps from the target) out to limit cells.
  flood(x, z, dist = new Uint16Array(N), limit = FAR - 1) {
    dist.fill(FAR)
    const start = this.nearest(x, z), { solid, queue } = this
    if (start < 0) return dist
    let a = 0, b = 0
    dist[start] = 0; queue[b++] = start
    while (a < b) {
      const c = queue[a++], d = dist[c] + 1
      if (d > limit) break
      for (let k = 0; k < 8; k++) {
        const n = c + DX[k] + DZ[k] * W
        if (n < 0 || n >= N || solid[n] || dist[n] !== FAR) continue
        if (k > 3 && (solid[c + DX[k]] || solid[c + DZ[k] * W])) continue // no cutting corners
        dist[n] = d; queue[b++] = n
      }
    }
    return dist
  }
  // Is the straight line between two points walkable?
  sees(x, z, a, b) { const n = Math.ceil(Math.hypot(a - x, b - z) / 0.35); for (let i = 1; i <= n; i++) if (!this.open(x + ((a - x) * i) / n, z + ((b - z) * i) / n)) return false; return true }
  // Where to head next from here, looking a few cells ahead but never through a corner. Null when unreachable.
  next(dist, x, z, ahead = 2, out = {}) {
    let c = this.cell(x, z)
    if (c < 0 || this.solid[c] || dist[c] === FAR) c = this.nearest(x, z)
    if (c < 0 || dist[c] === FAR) return null
    for (let s = 0; s < ahead; s++) {
      let best = c, bd = dist[c]
      for (let k = 0; k < 8; k++) { const n = c + DX[k] + DZ[k] * W; if (n < 0 || n >= N || dist[n] >= bd) continue; if (k > 3 && (this.solid[c + DX[k]] || this.solid[c + DZ[k] * W])) continue; best = n; bd = dist[n] }
      if (best === c || (s && !this.sees(x, z, x0 + (best % W) + 0.5, z0 + Math.floor(best / W) + 0.5))) break
      c = best
    }
    out.x = x0 + (c % W) + 0.5; out.z = z0 + Math.floor(c / W) + 0.5; out.d = dist[c]
    return out
  }
  path(dist, x, z) { // points from here to the target
    const pts = [[x, z]], p = { x, z }
    for (let i = 0; i < 260; i++) { const n = this.next(dist, p.x, p.z, 2, p); if (!n) break; pts.push([p.x, p.z]); if (!p.d) break }
    return pts
  }
}
