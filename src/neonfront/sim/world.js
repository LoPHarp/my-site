// Мир: рельеф, коробки-препятствия, лучи, движение бойца, сетка путей.
import { clamp, lerp } from '../core/math.js'

export const HALF = 256
export const CELL = 2
export const GN = 257
const GRID = 8
const GW = 64
export const STEP = 0.55
export const WATER = -1.2

// Виды коробок
export const BOX = 0, RAMP = 1

// клетки под мостом проходимы для пехоты и техники
function openBridges(world, cost, n, wide, half) {
  for (const b of world.bridges || []) {
    const ux = Math.sin(b.yaw), uz = Math.cos(b.yaw)
    for (let s = -b.len / 2 - 1.5; s <= b.len / 2 + 1.5; s += 0.5) for (let q = -3; q <= 3; q += 0.5) {
      const x = b.x + ux * s + uz * q, z = b.z + uz * s - ux * q
      cost[Math.floor(z + n / 2) * n + Math.floor(x + n / 2)] = 9
      if (Math.abs(q) <= 1.5) wide[Math.floor((z + n / 2) / 2) * half + Math.floor((x + n / 2) / 2)] = 8
    }
  }
}

export class World {
  constructor() {
    this.h = new Float32Array(GN * GN)
    this.cols = []
    this.cells = Array.from({ length: GW * GW }, () => [])
    this.stamp = 0
    this.hit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, col: null, terrain: false }
    this.smokes = [] // {x,y,z,r}
  }

  // --- рельеф ---
  height(x, z) {
    let gx = (x + HALF) / CELL, gz = (z + HALF) / CELL
    gx = clamp(gx, 0, GN - 1.001); gz = clamp(gz, 0, GN - 1.001)
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * GN + ix, h = this.h
    const a = h[i], b = h[i + 1], c = h[i + GN], d = h[i + GN + 1]
    // диагональ b-c, как в сетке модели
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)
  }
  normal(x, z, o) {
    const e = 1.2
    const dx = this.height(x + e, z) - this.height(x - e, z), dz = this.height(x, z + e) - this.height(x, z - e)
    const l = Math.hypot(dx, 2 * e, dz)
    o.nx = -dx / l; o.ny = (2 * e) / l; o.nz = -dz / l
    return o
  }

  // --- препятствия ---
  addBox(o) {
    const yaw = o.yaw || 0
    const c = { id: this.cols.length, x: o.x, y: o.y, z: o.z, hx: o.hx, hy: o.hy, hz: o.hz, c: Math.cos(yaw), s: Math.sin(yaw), yaw, kind: o.kind || BOX, mat: o.mat || 'stone', panel: o.panel || null, on: true, thin: !!o.thin, see: !!o.see }
    this.cols.push(c)
    this.hook(c)
    return c
  }
  hook(c) {
    const ex = Math.abs(c.c) * c.hx + Math.abs(c.s) * c.hz + 0.6, ez = Math.abs(c.s) * c.hx + Math.abs(c.c) * c.hz + 0.6
    const x0 = clamp(Math.floor((c.x - ex + HALF) / GRID), 0, GW - 1), x1 = clamp(Math.floor((c.x + ex + HALF) / GRID), 0, GW - 1)
    const z0 = clamp(Math.floor((c.z - ez + HALF) / GRID), 0, GW - 1), z1 = clamp(Math.floor((c.z + ez + HALF) / GRID), 0, GW - 1)
    c.cells = []
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { this.cells[z * GW + x].push(c); c.cells.push(z * GW + x) }
  }
  // подвижное препятствие (вагон) переезжает в другие клетки
  moveBox(c, x, z) { this.removeCol(c); c.x = x; c.z = z; c.on = true; this.hook(c) }
  removeCol(c) {
    if (!c.on) return
    c.on = false
    for (const i of c.cells) { const a = this.cells[i], k = a.indexOf(c); if (k >= 0) a.splice(k, 1) }
  }
  cellAt(x, z) {
    return this.cells[clamp(Math.floor((z + HALF) / GRID), 0, GW - 1) * GW + clamp(Math.floor((x + HALF) / GRID), 0, GW - 1)]
  }
  // верх коробки в точке (для ската зависит от места)
  top(c, lz) { return c.kind === RAMP ? c.y - c.hy + ((clamp(lz, -c.hz, c.hz) + c.hz) / (2 * c.hz)) * 2 * c.hy : c.y + c.hy }

  // Опора под ногами: рельеф или верх препятствия, на которое можно наступить
  ground(x, z, feet, r = 0.22) {
    let g = this.height(x, z), col = null
    const list = this.cellAt(x, z)
    for (let i = 0; i < list.length; i++) {
      const c = list[i], dx = x - c.x, dz = z - c.z
      const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c
      if (lx < -c.hx - r || lx > c.hx + r || lz < -c.hz - r || lz > c.hz + r) continue
      const t = this.top(c, lz)
      if (t <= feet + STEP && t > g) { g = t; col = c }
    }
    this.groundCol = col
    return g
  }

  // Выталкивание круга из препятствий
  push(e, r, height) {
    for (let pass = 0; pass < 2; pass++) {
      const list = this.cellAt(e.x, e.z)
      let any = false
      for (let i = 0; i < list.length; i++) {
        const c = list[i]
        const dx = e.x - c.x, dz = e.z - c.z
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c
        const px = Math.abs(lx) - c.hx, pz = Math.abs(lz) - c.hz
        if (px >= r || pz >= r) continue
        if (c.y - c.hy > e.y + height - 0.05 || this.top(c, lz) <= e.y + STEP) continue
        let nx = 0, nz = 0, d = 0
        if (px > 0 && pz > 0) { // угол
          const l = Math.hypot(px, pz); if (l >= r) continue
          nx = (Math.sign(lx) * px) / l; nz = (Math.sign(lz) * pz) / l; d = r - l
        } else if (px > pz) { nx = Math.sign(lx) || 1; d = r - px } else { nz = Math.sign(lz) || 1; d = r - pz }
        e.x += (nx * c.c + nz * c.s) * d
        e.z += (-nx * c.s + nz * c.c) * d
        const wx = nx * c.c + nz * c.s, wz = -nx * c.s + nz * c.c
        if (e.vx !== undefined) { const vn = e.vx * wx + e.vz * wz; if (vn < 0) { e.vx -= vn * wx; e.vz -= vn * wz } }
        e.wallX = wx; e.wallZ = wz; e.wall = c
        any = true
      }
      if (!any) break
    }
  }
  // потолок над головой
  ceiling(x, z, feet, height, r = 0.2) {
    let best = 1e9
    const list = this.cellAt(x, z)
    for (let i = 0; i < list.length; i++) {
      const c = list[i], b = c.y - c.hy
      if (b < feet + height * 0.6 || b > best) continue
      const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c
      if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) best = b
    }
    return best
  }

  // --- лучи ---
  rayCol(c, ox, oy, oz, dx, dy, dz, max) {
    const rx = ox - c.x, rz = oz - c.z
    const lx = rx * c.c - rz * c.s, lz = rx * c.s + rz * c.c, ly = oy - c.y
    const vx = dx * c.c - dz * c.s, vz = dx * c.s + dz * c.c
    let t0 = 0, t1 = max, ax = -1, sg = 0
    // X
    if (Math.abs(vx) < 1e-9) { if (Math.abs(lx) > c.hx) return -1 } else {
      const i = 1 / vx; let a = (-c.hx - lx) * i, b = (c.hx - lx) * i, s = -1
      if (a > b) { const q = a; a = b; b = q; s = 1 }
      if (a > t0) { t0 = a; ax = 0; sg = s } if (b < t1) t1 = b; if (t0 > t1) return -1
    }
    if (Math.abs(dy) < 1e-9) { if (Math.abs(ly) > c.hy) return -1 } else {
      const i = 1 / dy; let a = (-c.hy - ly) * i, b = (c.hy - ly) * i, s = -1
      if (a > b) { const q = a; a = b; b = q; s = 1 }
      if (a > t0) { t0 = a; ax = 1; sg = s } if (b < t1) t1 = b; if (t0 > t1) return -1
    }
    if (Math.abs(vz) < 1e-9) { if (Math.abs(lz) > c.hz) return -1 } else {
      const i = 1 / vz; let a = (-c.hz - lz) * i, b = (c.hz - lz) * i, s = -1
      if (a > b) { const q = a; a = b; b = q; s = 1 }
      if (a > t0) { t0 = a; ax = 2; sg = s } if (b < t1) t1 = b; if (t0 > t1) return -1
    }
    if (c.kind === RAMP) { // y <= -hy + (z+hz)/(2hz)*2hy
      const k = c.hy / c.hz // ly - k*lz <= 0
      const f = ly - k * lz, g = dy - k * vz
      if (Math.abs(g) < 1e-9) { if (f > 0) return -1 } else {
        const t = -f / g
        if (g < 0) { if (t > t0) { t0 = t; ax = 3 } } else if (t < t1) t1 = t
        if (t0 > t1) return -1
      }
    }
    this._ax = ax; this._sg = sg
    return t0
  }
  _setN(c) {
    const h = this.hit
    if (this._ax === 1) { h.nx = 0; h.ny = this._sg; h.nz = 0 } else if (this._ax === 3) {
      const k = c.hy / c.hz, l = Math.hypot(1, k), nz = -k / l; h.ny = 1 / l; h.nx = nz * c.s; h.nz = nz * c.c
    } else { const lx = this._ax === 0 ? this._sg : 0, lz = this._ax === 2 ? this._sg : 0; h.nx = lx * c.c + lz * c.s; h.ny = 0; h.nz = -lx * c.s + lz * c.c }
  }

  // Ближайшее попадание луча. see=true: прозрачное для взгляда (сетки, кусты) пропускается.
  raycast(ox, oy, oz, dx, dy, dz, max, see = false) {
    const H = this.hit
    H.col = null; H.terrain = false
    let best = max
    const st = ++this.stamp
    // обход клеток
    let cx = Math.floor((ox + HALF) / GRID), cz = Math.floor((oz + HALF) / GRID)
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1
    const ix = Math.abs(dx) > 1e-9 ? 1 / Math.abs(dx) : 1e9, iz = Math.abs(dz) > 1e-9 ? 1 / Math.abs(dz) : 1e9
    let tx = (dx > 0 ? (cx + 1) * GRID - HALF - ox : ox - (cx * GRID - HALF)) * ix
    let tz = (dz > 0 ? (cz + 1) * GRID - HALF - oz : oz - (cz * GRID - HALF)) * iz
    let t = 0
    for (let guard = 0; guard < 140; guard++) {
      if (cx >= 0 && cz >= 0 && cx < GW && cz < GW) {
        const list = this.cells[cz * GW + cx]
        for (let i = 0; i < list.length; i++) {
          const c = list[i]
          if (c.st === st || (see && c.see)) continue
          c.st = st
          const r = this.rayCol(c, ox, oy, oz, dx, dy, dz, best)
          if (r >= 0 && r < best) { best = r; H.col = c; this._setN(c) }
        }
      }
      if (tx < tz) { t = tx; tx += GRID * ix; cx += sx } else { t = tz; tz += GRID * iz; cz += sz }
      if (t > best) break
    }
    // рельеф
    const tt = this.rayTerrain(ox, oy, oz, dx, dy, dz, best)
    if (tt >= 0) { best = tt; H.col = null; H.terrain = true; this.normal(ox + dx * tt, oz + dz * tt, H) }
    if (!H.col && !H.terrain) return null
    H.t = best; H.x = ox + dx * best; H.y = oy + dy * best; H.z = oz + dz * best
    return H
  }
  rayTerrain(ox, oy, oz, dx, dy, dz, max) {
    let t = 0, prev = 0
    if (oy < this.height(ox, oz)) return 0
    while (t < max) {
      const x = ox + dx * t, z = oz + dz * t, y = oy + dy * t, gap = y - this.height(x, z)
      if (gap < 0) {
        let a = prev, b = t
        for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (oy + dy * m < this.height(ox + dx * m, oz + dz * m)) b = m; else a = m }
        return b
      }
      if (gap > 60 && dy >= 0) return -1
      prev = t
      t += clamp(gap * 0.7, 0.5, 6)
    }
    const y = oy + dy * max
    if (y < this.height(ox + dx * max, oz + dz * max)) {
      let a = prev, b = max
      for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (oy + dy * m < this.height(ox + dx * m, oz + dz * m)) b = m; else a = m }
      return b
    }
    return -1
  }
  // Видна ли точка из точки. Дым тоже закрывает.
  los(ax, ay, az, bx, by, bz, smoke = true) {
    let dx = bx - ax, dy = by - ay, dz = bz - az
    const d = Math.hypot(dx, dy, dz) || 1e-6
    dx /= d; dy /= d; dz /= d
    if (smoke) for (const s of this.smokes) {
      const ex = s.x - ax, ey = s.y - ay, ez = s.z - az, t = clamp(ex * dx + ey * dy + ez * dz, 0, d)
      const qx = ex - dx * t, qy = ey - dy * t, qz = ez - dz * t
      if (qx * qx + qy * qy + qz * qz < s.r * s.r * 0.8) return false
    }
    const h = this.raycast(ax, ay, az, dx, dy, dz, d - 0.05, true)
    return !h
  }

  // --- пути: сетка 1 м для пехоты, 2 м для техники ---
  buildNav() {
    const n = 2 * HALF, cost = new Uint8Array(n * n)
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const wx = x - HALF + 0.5, wz = z - HALF + 0.5
      const g = this.height(wx, wz)
      const sl = Math.hypot(this.height(wx + 1, wz) - this.height(wx - 1, wz), this.height(wx, wz + 1) - this.height(wx, wz - 1)) / 2
      let c = 10 + Math.min(40, sl * 30)
      if (g < WATER - 0.2) c += 70
      if (sl > 1.1 || Math.abs(wx) > 236 || Math.abs(wz) > 236) c = 255
      cost[z * n + x] = c
    }
    const wide = new Uint8Array(HALF * HALF)
    for (const c of this.cols) {
      if (c.panel && c.panel.def && c.panel.def.bridge) continue
      const g = this.height(c.x, c.z)
      if (c.y - c.hy > g + 1.7 && c.kind === BOX) continue
      if (c.y + c.hy < g + STEP) continue
      if (c.kind === RAMP && c.y - c.hy > g + 1.2) continue
      this._mark(cost, n, 1, c, 0.3, 255)
      this._mark(wide, HALF, 2, c, 1.7, 255)
    }
    // клетки у стен чуть дороже, чтобы бойцы не тёрлись об углы
    const soft = cost.slice()
    for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
      const i = z * n + x
      if (cost[i] < 255 && (cost[i - 1] === 255 || cost[i + 1] === 255 || cost[i - n] === 255 || cost[i + n] === 255)) soft[i] = Math.min(250, cost[i] + 8)
    }
    for (let z = 0; z < HALF; z++) for (let x = 0; x < HALF; x++) {
      const i = z * HALF + x; if (wide[i] === 255) continue
      const wx = x * 2 - HALF + 1, wz = z * 2 - HALF + 1
      const sl = Math.hypot(this.height(wx + 2, wz) - this.height(wx - 2, wz), this.height(wx, wz + 2) - this.height(wx, wz - 2)) / 4
      wide[i] = sl > 0.75 || this.height(wx, wz) < WATER - 0.4 || Math.abs(wx) > 228 || Math.abs(wz) > 228 ? 255 : 10 + Math.min(60, sl * 90) + (this.roadAt && this.roadAt(wx, wz) > 0.4 ? -4 : 0)
    }
    openBridges(this, soft, n, wide, HALF)
    this.nav = { n, cost: soft, cell: 1 }
    this.navV = { n: HALF, cost: wide, cell: 2 }
  }
  _mark(grid, n, cell, c, pad, val) {
    const ex = Math.abs(c.c) * c.hx + Math.abs(c.s) * c.hz + pad, ez = Math.abs(c.s) * c.hx + Math.abs(c.c) * c.hz + pad
    const x0 = clamp(Math.floor((c.x - ex + HALF) / cell), 0, n - 1), x1 = clamp(Math.ceil((c.x + ex + HALF) / cell), 0, n - 1)
    const z0 = clamp(Math.floor((c.z - ez + HALF) / cell), 0, n - 1), z1 = clamp(Math.ceil((c.z + ez + HALF) / cell), 0, n - 1)
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) * cell - HALF - c.x, dz = (z + 0.5) * cell - HALF - c.z
      if (Math.abs(dx * c.c - dz * c.s) < c.hx + pad && Math.abs(dx * c.s + dz * c.c) < c.hz + pad) grid[z * n + x] = val
    }
  }
  // Поле направлений к цели: в каждой клетке номер соседа, через которого ближе (корзинный Дейкстра)
  flow(nav, tx, tz) {
    const { n, cost, cell } = nav
    const dist = new Uint32Array(n * n).fill(0xffffffff), dir = new Uint8Array(n * n).fill(255)
    const NB = 512, buckets = Array.from({ length: NB }, () => [])
    const gx = clamp(Math.floor((tx + HALF) / cell), 0, n - 1), gz = clamp(Math.floor((tz + HALF) / cell), 0, n - 1)
    // цель может стоять в занятой клетке: стартуем из кружка вокруг
    let count = 0
    const R = Math.ceil(3 / cell)
    for (let z = gz - R; z <= gz + R; z++) for (let x = gx - R; x <= gx + R; x++) {
      if (x < 0 || z < 0 || x >= n || z >= n) continue
      const i = z * n + x
      if (cost[i] < 255) { dist[i] = 0; dir[i] = 8; buckets[0].push(i); count++ }
    }
    const DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1]
    for (let d = 0; count > 0; d++) {
      const b = buckets[d % NB]
      for (let k = 0; k < b.length; k++) {
        const i = b[k]; count--
        if (dist[i] !== d) continue
        const x = i % n, z = (i / n) | 0
        for (let q = 0; q < 8; q++) {
          const xx = x + DX[q], zz = z + DZ[q]
          if (xx < 0 || zz < 0 || xx >= n || zz >= n) continue
          const j = zz * n + xx, c = cost[j]
          if (c === 255) continue
          if (q & 1 && (cost[z * n + xx] === 255 || cost[zz * n + x] === 255)) continue
          const nd = d + (q & 1 ? ((c * 181) >> 7) : c)
          if (nd < dist[j]) { dist[j] = nd; dir[j] = (q + 4) & 7; buckets[nd % NB].push(j); count++ }
        }
      }
      b.length = 0
    }
    return { dir, dist, nav }
  }
  // Направление движения по полю, сглаженное по двум шагам вперёд
  flowDir(f, x, z, o) {
    const { n, cell } = f.nav
    let gx = clamp(Math.floor((x + HALF) / cell), 0, n - 1), gz = clamp(Math.floor((z + HALF) / cell), 0, n - 1)
    let d = f.dir[gz * n + gx]
    if (d === 255) { // стоим в занятой клетке: ищем свободную рядом
      let best = 0xffffffff
      for (let r = 1; r < 5 && best === 0xffffffff; r++) for (let zz = -r; zz <= r; zz++) for (let xx = -r; xx <= r; xx++) {
        const j = clamp(gz + zz, 0, n - 1) * n + clamp(gx + xx, 0, n - 1)
        if (f.dist[j] < best) { best = f.dist[j]; o.x = xx; o.z = zz }
      }
      const l = Math.hypot(o.x, o.z) || 1; o.x /= l; o.z /= l
      return best !== 0xffffffff
    }
    if (d === 8) { o.x = 0; o.z = 0; return false }
    for (let k = 0; k < 4; k++) {
      d = f.dir[gz * n + gx]
      if (d > 7) break
      gx += NX[d]; gz += NZ[d]
    }
    o.x = (gx + 0.5) * cell - HALF - x; o.z = (gz + 0.5) * cell - HALF - z
    const l = Math.hypot(o.x, o.z) || 1
    o.x /= l; o.z /= l
    return true
  }
  walkable(x, z) {
    const n = this.nav.n, i = Math.floor(z + HALF) * n + Math.floor(x + HALF)
    return this.nav.cost[i] < 255
  }
}
const NX = [1, 1, 0, -1, -1, -1, 0, 1], NZ = [0, 1, 1, 1, 0, -1, -1, -1]
export { lerp }
