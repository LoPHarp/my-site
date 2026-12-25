export const TAU = Math.PI * 2
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI }
export const angDamp = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt))
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z }

export function makeRng(seed) {
  let s = seed >>> 0
  const r = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  r.range = (a, b) => a + (b - a) * r()
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1))
  r.pick = (arr) => arr[Math.floor(r() * arr.length)]
  r.sign = () => (r() < 0.5 ? -1 : 1)
  return r
}

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
// Гладкий шум значений, -1..1
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z)
  const fx = x - ix, fz = z - iz
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}
export function fbm(x, z, oct = 4, seed = 0) {
  let s = 0, a = 0.5, f = 1
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, z * f, seed + i * 17); a *= 0.5; f *= 2.03 }
  return s
}
