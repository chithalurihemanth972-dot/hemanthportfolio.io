// Recipes for the tiling surfaces. Baked to /public/surfaces by bake-surfaces.mjs, not shipped to visitors.
import { rng } from '../src/world/build/rng.js'

const N = 1024

// Value noise that wraps at `period`, so every texture tiles without a seam.
function noiseField(seed) {
  const r = rng(seed)
  const table = Float32Array.from({ length: 4096 }, r)
  const at = (x, y, p) => table[(((x % p) + p) % p * 57 + (((y % p) + p) % p) * 131 + p * 17) & 4095]
  const noise = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    let fx = x - xi, fy = y - yi
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    const a = at(xi, yi, p), b = at(xi + 1, yi, p), c = at(xi, yi + 1, p), d = at(xi + 1, yi + 1, p)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
  return (u, v, period, oct = 4) => {
    let sum = 0, amp = 0.5, norm = 0, p = period
    for (let i = 0; i < oct; i++) { sum += amp * noise(u * p, v * p, p); norm += amp; amp *= 0.5; p *= 2 }
    return sum / norm
  }
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

// paint(u, v, out) fills out = [r, g, b, height, roughness], all 0..1
function surface(paint, bump) {
  const col = new Uint8Array(N * N * 4), nrm = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4)
  const h = new Float32Array(N * N), out = [0, 0, 0, 0, 0]
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    paint(x / N, y / N, out)
    col[i * 4] = clamp(out[0]) * 255; col[i * 4 + 1] = clamp(out[1]) * 255; col[i * 4 + 2] = clamp(out[2]) * 255; col[i * 4 + 3] = 255
    h[i] = out[3]
    rgh[i * 4 + 1] = clamp(out[4]) * 255; rgh[i * 4 + 3] = 255
  }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const dx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * bump
    const dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * bump
    const l = 1 / Math.hypot(dx, dy, 1)
    nrm[i * 4] = (-dx * l * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (l * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255
  }
  return [col, nrm, rgh]
}

const recipes = {
  concrete(f) {
    return (u, v, o) => {
      const big = f(u, v, 4, 5), fine = f(u + 0.3, v, 150, 3), pit = step(0.74, 0.84, f(u, v + 0.5, 70, 2))
      const crack = 1 - step(0, 0.018, Math.abs(f(u, v, 5, 5) - 0.5)) * 1
      const seam = Math.min(Math.abs(((v * 2) % 1) - 0.5), 1) < 0.006 ? 1 : 0
      const l = 0.5 + big * 0.28 + (fine - 0.5) * 0.16 - pit * 0.18 - crack * 0.22 - seam * 0.14
      o[0] = l; o[1] = l * 0.975; o[2] = l * 0.93; o[3] = big * 0.4 + fine * 0.25 - pit * 0.5 - crack * 0.6 - seam * 0.5; o[4] = 0.86 + fine * 0.14
    }
  },
  plaster(f) {
    return (u, v, o) => {
      const big = f(u, v, 5, 5), fine = f(u, v, 180, 2), gone = step(0.7, 0.725, f(u + 0.2, v + 0.7, 4, 7)), stain = step(0.45, 0.75, f(u, v * 0.25, 16, 4)), crack = (1 - step(0, 0.012, Math.abs(f(u + 0.1, v, 4, 6) - 0.5))) * step(0.45, 0.6, f(u, v + 0.3, 3, 3))
      const course = (v * 16) % 1, bx = (u * 8 + (Math.floor(v * 16) % 2) * 0.5) % 1
      const mortar = course < 0.12 || bx < 0.05 ? 1 : 0
      const p = 0.62 + big * 0.24 + (fine - 0.5) * 0.1 - stain * 0.07 - crack * 0.22
      const b = (mortar ? 0.6 : 0.52) + fine * 0.16
      o[0] = mix(p, b * 1.05, gone); o[1] = mix(p * 0.97, b * 0.95, gone); o[2] = mix(p * 0.91, b * 0.86, gone)
      o[3] = mix(1 + fine * 0.15 - crack * 0.4, 0.3 - mortar * 0.25 + fine * 0.15, gone); o[4] = 0.88
    }
  },
  brick(f) {
    return (u, v, o) => {
      const row = Math.floor(v * 16), course = (v * 16) % 1, bu = u * 8 + (row % 2) * 0.5
      const bx = bu % 1, id = f((Math.floor(bu) % 8) / 8 + 0.01, row / 16 + 0.01, 128, 1)
      const m = Math.max(1 - step(0.05, 0.13, course), 1 - step(0.02, 0.07, bx)), fine = f(u, v, 80, 3), big = f(u, v, 4, 4)
      const l = 0.34 + id * 0.2 + (fine - 0.5) * 0.2 + (big - 0.5) * 0.2, g = 0.46 + (fine - 0.5) * 0.2
      o[0] = mix(l * 1.18, g, m); o[1] = mix(l * 0.82, g * 0.96, m); o[2] = mix(l * 0.68, g * 0.9, m)
      o[3] = (1 - m) * 0.8 + fine * 0.35; o[4] = 0.9
    }
  },
  asphalt(f) {
    return (u, v, o) => {
      const big = f(u, v, 4, 5), grit = f(u, v, 300, 2), patch = step(0.5, 0.52, f(u + 0.4, v, 3, 3))
      const w = f(u, v, 6, 5), crack = (1 - step(0, 0.014, Math.abs(w - 0.5))) * step(0.42, 0.6, f(u + 0.6, v + 0.1, 3, 2))
      const l = 0.2 + big * 0.15 + (grit - 0.5) * 0.2 + patch * 0.035 - crack * 0.16
      o[0] = l * 1.02; o[1] = l; o[2] = l * 0.95; o[3] = grit * 0.5 - crack * 1.3 + big * 0.2; o[4] = 0.8 + grit * 0.2
    }
  },
  dirt(f) {
    return (u, v, o) => {
      const big = f(u, v, 5, 5), fine = f(u, v, 60, 5), stone = step(0.7, 0.76, f(u + 0.3, v, 90, 2)), l = 0.2 + big * 0.2 + (fine - 0.5) * 0.3 + stone * 0.12
      o[0] = l * 1.08; o[1] = l * 0.98; o[2] = l * 0.78; o[3] = big + fine * 0.6 + stone * 0.4; o[4] = 0.97
    }
  },
  // Light paint (tinted per object) over rust.
  metal(f) {
    return (u, v, o) => {
      const big = f(u, v, 4, 6), fine = f(u, v, 70, 3), run = f(u, v * 0.25, 48, 2)
      const rust = step(0.535, 0.7, big * 0.62 + f(u, v, 200, 2) * 0.2 + run * 0.18), l = 0.74 + (fine - 0.5) * 0.12, r = 0.3 + fine * 0.26
      o[0] = mix(l, r * 1.12, rust); o[1] = mix(l, r * 0.66, rust); o[2] = mix(l, r * 0.42, rust)
      o[3] = mix(0.5, fine * 0.8, rust); o[4] = mix(0.5, 0.95, rust)
    }
  },
  wood(f) {
    return (u, v, o) => {
      const plank = Math.floor(u * 4), e = (u * 4) % 1, gap = e < 0.03 ? 1 : 0
      const grain = f(u * 1 + plank * 0.13, v * 0.0625 + plank * 0.21, 128, 2), big = f(u, v, 4, 4)
      const l = 0.34 + grain * 0.2 + big * 0.14 - gap * 0.25 + ((plank * 37) % 5) * 0.015
      o[0] = l * 1.08; o[1] = l * 0.92; o[2] = l * 0.72; o[3] = grain * 0.5 - gap; o[4] = 0.88
    }
  },
}

export const TEXTURE_NAMES = Object.keys(recipes)

export function paintSurface(name) {
  const bump = 2 * { concrete: 2.2, plaster: 2, brick: 2.4, asphalt: 2, dirt: 3, metal: 1.4, wood: 2 }[name] // doubled with the resolution
  return surface(recipes[name](noiseField(TEXTURE_NAMES.indexOf(name) * 911 + 7)), bump)
}

export function paintGrime() {
  const f = noiseField(4242), n = 256, data = new Uint8Array(n * n * 4)
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    data[i * 4] = clamp((f(x / n, y / n, 4, 6) - 0.5) * 1.7 + 0.5) * 255
    data[i * 4 + 1] = clamp((f(x / n + 0.5, y / n, 6, 5) - 0.5) * 1.7 + 0.5) * 255
    data[i * 4 + 3] = 255
  }
  return [data]
}
