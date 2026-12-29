import { BufferAttribute, BufferGeometry, Color, Mesh } from 'three'
import { BUSES, DISTRICTS, LIME, SLOT } from './layout.js'
import { traceMaterial } from './materials.js'

const col = (h) => { const c = new Color(h); return [c.r, c.g, c.b] }

// Параллельная линия к ломаной на расстоянии o (стыки под тем же углом).
export function offsetLine(pts, o) {
  const n = pts.length
  const dir = []
  for (let i = 0; i < n - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz); dir.push([dx / l, dz / l]) }
  return pts.map((p, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)]
    const na = [-a[1], a[0]], nb = [-b[1], b[0]]
    const k = o / (1 + na[0] * nb[0] + na[1] * nb[1])
    return [p[0] + (na[0] + nb[0]) * k, p[1] + (na[1] + nb[1]) * k]
  })
}

export class Ribbons {
  constructor() { this.p = []; this.r = []; this.i = []; this.o = []; this.x = [] }

  // pts: [[x, z]]; w: ширина дорожки; ink: [r, g, b]; a: яркость; ink2: цвет в конце.
  line(pts, { w = 0.16, halo = 0.62, ink, ink2 = ink, a = 1, seed = 0, dir = 1, y = 0.035, caps = true }) {
    const n = pts.length
    let len = 0
    const cum = [0]
    for (let i = 1; i < n; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(len) }
    const P = pts.map((p) => [...p])
    const ext = caps ? halo : 0
    const e = (i, j, s) => { const dx = pts[i][0] - pts[j][0], dz = pts[i][1] - pts[j][1], l = Math.hypot(dx, dz); P[i][0] += (dx / l) * s; P[i][1] += (dz / l) * s }
    if (ext) { e(0, 1, ext); e(n - 1, n - 2, ext) }
    const L = offsetLine(P, halo), R = offsetLine(P, -halo)
    const base = this.p.length / 3
    for (let i = 0; i < n; i++) {
      const d = i === 0 ? -ext : i === n - 1 ? len + ext : cum[i]
      const t = len ? cum[i] / len : 0
      const c = [0, 1, 2].map((k) => ink[k] + (ink2[k] - ink[k]) * t)
      for (const [q, s] of [[L[i], 1], [R[i], -1]]) {
        this.p.push(q[0], y, q[1]); this.r.push(s, d, len, seed); this.i.push(...c, a); this.o.push(w / 2 / halo, dir)
      }
      if (i) { const b = base + i * 2; this.x.push(b - 2, b - 1, b, b, b - 1, b + 1) }
    }
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3))
    g.setAttribute('aRun', new BufferAttribute(new Float32Array(this.r), 4))
    g.setAttribute('aInk', new BufferAttribute(new Float32Array(this.i), 4))
    g.setAttribute('aOpt', new BufferAttribute(new Float32Array(this.o), 2))
    g.setIndex(new BufferAttribute(new Uint32Array(this.x), 1))
    return g
  }
}

// Шины к районам и мелкие дорожки между корпусами. Возвращает занятые места, чтобы город их не закрывал.
export function buildTraces(U, rnd, occ, withSlot = true) {
  const rb = new Ribbons()
  const lime = col(LIME)
  const vias = []

  for (const d of withSlot ? [...DISTRICTS, SLOT] : DISTRICTS) {
    const mid = BUSES[d.id], ink2 = col(d.color)
    const n = d.id === 'slot' ? 9 : 8, pitch = 0.52
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * pitch
      const pts = offsetLine(mid, o)
      rb.line(pts, { w: 0.15, halo: 0.5, ink: lime, ink2, a: d.id === 'slot' ? 0.35 : 0.8, seed: rnd(), dir: rnd() < 0.7 ? 1 : -1 })
      if (i === 0 || i === n - 1) {
        // Крайние линии отводят «хвосты» с переходными отверстиями.
        const k = pts.length > 3 ? 2 : 1
        const a = pts[k], s = Math.sign(o) || 1
        const q = pts[k + 1] || pts[k]
        const dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1
        const u = [dx / l, dz / l], nrm = [-u[1] * s, u[0] * s]
        const g = 1.2 + rnd()
        const e = [a[0] + u[0] * 3 + nrm[0] * g, a[1] + u[1] * 3 + nrm[1] * g]
        vias.push([...e, ...ink2])
      }
    }
    for (let i = 1; i < mid.length; i++) occ.line(mid[i - 1], mid[i], 2.9, 2)
  }

  // Соседние районы связаны дорожками по кругу: данные ходят и мимо процессора.
  const ringPts = [
    [[-42, 33], [-47, 28], [-47, 14], [-52, 9]], [[-52, -9], [-47, -14], [-47, -27], [-42, -32]],
    [[-28, -34], [-24, -38], [-9, -38]], [[9, -38], [24, -38], [28, -34]],
    [[42, -32], [47, -27], [47, -14], [52, -9]], [[52, 9], [47, 14], [47, 28], [42, 33]],
    [[28, 34], [23, 39], [9.5, 39]], [[-9.5, 39], [-23, 39], [-28, 34]],
  ]
  // Без свободного места кольцо идёт напрямую там, где оно стояло.
  if (!withSlot) ringPts.push([[9.5, 39], [-9.5, 39]])
  ringPts.forEach((pts, k) => {
    const A = col([...DISTRICTS, SLOT][k % 8].color), B = col([...DISTRICTS, SLOT][(k + 1) % 8].color)
    for (let i = 0; i < 4; i++) rb.line(offsetLine(pts, (i - 1.5) * 0.5), { w: 0.13, halo: 0.42, ink: A, ink2: B, a: 0.5, seed: rnd(), dir: rnd() < 0.5 ? 1 : -1 })
    for (let i = 1; i < pts.length; i++) occ.line(pts[i - 1], pts[i], 1.6, 2)
  })

  // Мелкие дорожки: пучки по 2–5 линий, прямые и 45°.
  const D8 = Array.from({ length: 8 }, (_, i) => [Math.round(Math.cos((i * Math.PI) / 4)), Math.round(Math.sin((i * Math.PI) / 4))])
  let made = 0
  for (let tries = 0; tries < 1500 && made < 150; tries++) {
    let x = Math.round((rnd() - 0.5) * (occ.w - 8)), z = Math.round((rnd() - 0.5) * (occ.d - 8))
    let k = Math.floor(rnd() * 8)
    const pts = [[x, z]]
    const segs = 2 + Math.floor(rnd() * 3)
    let ok = true
    for (let s = 0; s < segs && ok; s++) {
      const step = 3 + Math.floor(rnd() * 9)
      const nx = x + D8[k][0] * step, nz = z + D8[k][1] * step
      if (!occ.freeLine([x, z], [nx, nz], 1.1, 1)) ok = false
      else { pts.push([nx, nz]); x = nx; z = nz; k = (k + (rnd() < 0.5 ? 1 : 7)) % 8 }
    }
    if (pts.length < 3) continue
    made++
    const lines = 2 + Math.floor(rnd() * 4)
    const near = DISTRICTS.reduce((m, d) => { const l = Math.hypot(d.pos[0] - x, d.pos[1] - z); return l < m.l ? { l, d } : m }, { l: 1e9 })
    const c = col(near.d.color), ink = [0, 1, 2].map((j) => c[j] * 0.65 + lime[j] * 0.35)
    for (let i = 0; i < lines; i++) {
      const p = offsetLine(pts, (i - (lines - 1) / 2) * 0.46)
      rb.line(p, { w: 0.11, halo: 0.34, ink, a: 0.24 + rnd() * 0.2, seed: rnd(), dir: rnd() < 0.5 ? 1 : -1 })
      vias.push([...p[0], ...ink], [...p[p.length - 1], ...ink])
    }
    for (let i = 1; i < pts.length; i++) occ.line(pts[i - 1], pts[i], 1.0, 1)
  }

  const mesh = new Mesh(rb.build(), traceMaterial(U))
  mesh.renderOrder = 5
  mesh.frustumCulled = false
  return { mesh, vias }
}
