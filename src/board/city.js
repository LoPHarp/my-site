import { CanvasTexture, Color, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Quaternion, Vector3 } from 'three'
import { BOARD, CORE, DISTRICTS, LIME, SLOT, flight, sample, toWorld } from './layout.js'
import { Kit, M } from './kit.js'
import { hullMaterial } from './materials.js'

// Карта занятости платы, клетка 1×1.
export class Occupancy {
  constructor(w, d) { this.w = w; this.d = d; this.a = new Uint8Array(w * d); this.h = new Float32Array(w * d).fill(99) }
  idx(x, z) { const i = Math.floor(x + this.w / 2), j = Math.floor(z + this.d / 2); return i < 0 || j < 0 || i >= this.w || j >= this.d ? -1 : j * this.w + i }
  rect(cx, cz, w, d, v) { for (let x = cx - w / 2 + 0.5; x < cx + w / 2; x++) for (let z = cz - d / 2 + 0.5; z < cz + d / 2; z++) { const i = this.idx(x, z); if (i >= 0) this.a[i] = Math.max(this.a[i], v) } }
  free(cx, cz, w, d, m = 0) { for (let x = cx - w / 2 - m + 0.5; x < cx + w / 2 + m; x++) for (let z = cz - d / 2 - m + 0.5; z < cz + d / 2 + m; z++) { const i = this.idx(x, z); if (i < 0 || this.a[i]) return false } return true }
  disc(cx, cz, r, v) { for (let x = cx - r; x <= cx + r; x += 0.5) for (let z = cz - r; z <= cz + r; z += 0.5) if (Math.hypot(x - cx, z - cz) <= r) { const i = this.idx(x, z); if (i >= 0) this.a[i] = Math.max(this.a[i], v) } }
  walk(a, b, fn) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l * 1.5); for (let i = 0; i <= n; i++) if (fn(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n) === false) return false; return true }
  line(a, b, r, v) { this.walk(a, b, (x, z) => { this.disc(x, z, r, v) }) }
  freeLine(a, b, r, m) { return this.walk(a, b, (x, z) => this.free(x, z, r * 2, r * 2, 0)) && m !== undefined }
  low(cx, cz, r, h) { for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) { const i = this.idx(x, z); if (i >= 0) this.h[i] = Math.min(this.h[i], h) } }
  maxH(cx, cz, w, d) { let h = 99; for (let x = cx - w / 2 + 0.5; x < cx + w / 2; x++) for (let z = cz - d / 2 + 0.5; z < cz + d / 2; z++) { const i = this.idx(x, z); if (i >= 0) h = Math.min(h, this.h[i]) } return h }
}

export function reserve(occ) {
  occ.rect(0, 0, CORE.half * 2 + 5, CORE.half * 2 + 5, 2)
  for (const d of DISTRICTS) occ.disc(d.pos[0], d.pos[1], 11.5, 2)
  occ.rect(SLOT.pos[0], SLOT.pos[1] + 2, 22, 24, 2)
  // Подпись свободного места повёрнута вместе с ним: под неё тоже ничего не ставим.
  const [lx, , lz] = toWorld(SLOT, [0, 0, 9.6])
  occ.disc(lx, lz, 8.5, 2)
  // Края платы и крепёжные отверстия.
  const { w, d } = BOARD
  for (const s of [-1, 1]) { occ.rect(0, s * (d / 2 - 1), w, 3, 2); occ.rect(s * (w / 2 - 1), 0, 3, d, 2) }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) occ.disc(sx * (w / 2 - 6), sz * (d / 2 - 6), 5, 2)
  // Вдоль полёта камеры ставим только низкие детали и убираем то, что закрывает вид на район.
  const p = [0, 0, 0], q = [0, 0, 0]
  for (const tall of [false, true]) {
    const keys = flight(tall)
    for (let u = 0; u <= DISTRICTS.length + 1; u += 0.02) {
      sample(keys, u, 'pos', p); sample(keys, u, 'tgt', q)
      occ.low(p[0], p[2], 4, Math.max(0.6, p[1] - 3.2))
    }
    for (let i = 0; i <= DISTRICTS.length + 1; i++) {
      sample(keys, i, 'pos', p); sample(keys, i, 'tgt', q)
      const wide = i === 0 || i > DISTRICTS.length, bot = i === 0 ? 0 : 0.8
      for (let t = 0; t < 1; t += 0.02) occ.low(p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t, wide ? 7 : 3 + t * 6, Math.max(i === 0 ? 3.6 : 0.8, (p[1] - 2.4) * (1 - t) * (wide ? 0.62 : 1) + bot))
    }
  }
}

// Набор типовых деталей-«зданий». Каждая собрана один раз и рисуется много раз.
function parts() {
  const P = {}
  const def = (name, w, d, h, fn) => { const k = new Kit(); fn(k); P[name] = { w, d, h, geo: k.build() } }
  const legs = (k, n, len, side, y = 0.5) => {
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + ((i + 0.5) * len) / n
      for (const s of [1, -1]) {
        k.box(0.2, 0.09, 0.42, M.tin, { x, y: y - 0.02, z: s * (side + 0.2), bevel: 0 })
        k.box(0.2, y, 0.08, M.tin, { x, y: 0.02, z: s * (side + 0.4), bevel: 0 })
        k.box(0.2, 0.07, 0.3, M.tin, { x, y: 0.02, z: s * (side + 0.56), bevel: 0 })
      }
    }
  }
  def('soic8', 4, 5, 1.1, (k) => { k.box(3.4, 0.85, 3, M.epoxy, { y: 0.25, bevel: 0.14 }); k.cyl(0.16, 0.012, 10, M.gun, { x: -1.3, y: 1.1, z: 1.1 }); legs(k, 4, 3.2, 1.5) })
  def('soic16', 8, 5, 1.2, (k) => { k.box(7, 0.95, 3.1, M.epoxy, { y: 0.25, bevel: 0.14 }); k.cyl(0.18, 0.012, 10, M.gun, { x: -3, y: 1.2, z: 1.1 }); legs(k, 8, 6.8, 1.55) })
  def('qfp', 7, 7, 1.1, (k) => {
    k.box(5.2, 0.8, 5.2, M.epoxy, { y: 0.28, bevel: 0.16 })
    k.box(2.6, 0.02, 2.6, M.gun, { y: 1.08, bevel: 0 })
    legs(k, 9, 4.8, 2.6); k.at(0, 0, 0, () => legs(k, 9, 4.8, 2.6), { ry: Math.PI / 2 })
  })
  // Башни: корпуса друг на друге со светящимися окнами.
  const tower = (name, w, d, hs) => def(name, w, d, hs.reduce((a, b) => a + b[0], 0), (k) => {
    k.box(w - 0.3, 0.35, d - 0.3, M.board, { bevel: 0.05 })
    let y = 0.35
    hs.forEach(([h, s], i) => {
      k.box((w - 1) * s, h - 0.12, (d - 1) * s, M.win, { y, bevel: 0.1 })
      k.box((w - 1) * s - 0.25, 0.14, (d - 1) * s - 0.25, i === hs.length - 1 ? M.gun : M.neonDim, { y: y + h - 0.13, bevel: 0 })
      y += h
    })
    const [, s] = hs[hs.length - 1]
    const tw = (w - 1) * s
    k.box(tw * 0.42, 0.45, (d - 1) * s * 0.36, M.dark, { x: -tw * 0.16, y, bevel: 0.06 })
    k.cyl(0.05, 1.5, 5, M.steel, { x: tw * 0.26, y })
    k.box(0.13, 0.13, 0.13, { c: '#ff3b30', glow: 1, kind: 'blink' }, { x: tw * 0.26, y: y + 1.5, bevel: 0 })
  })
  tower('towerS', 4, 4, [[3.2, 1]])
  tower('towerM', 5, 4, [[4.2, 1], [2.4, 0.8]])
  tower('towerL', 5, 5, [[4.6, 1], [3.6, 0.82], [2.2, 0.6]])
  tower('towerXL', 6, 6, [[6, 1], [4.6, 0.8], [3.4, 0.58]])
  def('cap', 3, 3, 3.4, (k) => {
    k.box(2.6, 0.3, 2.6, M.epoxy, { bevel: 0.1 })
    k.cyl(1.15, 3, 20, M.tin, { y: 0.3, bevel: 0.16 })
    k.at(0, 0, 0, () => k.lathe([[1.165, 0.5], [1.165, 3.0]], 6, M.epoxy, { a0: 0.4, a1: 1.7 }))
    k.box(1.7, 0.012, 0.07, M.gun, { y: 3.3, bevel: 0 }); k.box(0.07, 0.012, 1.7, M.gun, { y: 3.3, bevel: 0 })
  })
  def('capS', 2, 2, 2.2, (k) => { k.cyl(0.75, 2, 14, M.steel, { y: 0.1, bevel: 0.12 }); k.lathe([[0.762, 0.2], [0.762, 1.85]], 5, M.neonDim, { a0: 2.2, a1: 2.6 }) })
  def('sink', 7, 6, 3.4, (k) => {
    k.box(6.2, 0.5, 5.2, M.gun, { y: 0.2, bevel: 0.08 })
    for (let i = 0; i < 11; i++) k.box(0.18, 2.5, 5.2, M.dark, { x: -2.95 + i * 0.59, y: 0.7, bevel: 0.03 })
  })
  def('dimm', 10, 2, 4.6, (k) => {
    k.box(9.6, 0.7, 0.9, M.epoxy, { bevel: 0.06 })
    k.box(9, 4, 0.14, M.board, { y: 0.4, bevel: 0.02 })
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) k.box(1.1, 1.7, 0.16, M.epoxy, { x: -3.6 + i * 1.44, y: 1.9, z: s * 0.14, bevel: 0.03 })
    k.box(8.8, 0.09, 0.2, M.neon, { y: 4.4, bevel: 0 })
    for (const s of [1, -1]) k.box(0.3, 1.5, 0.7, M.white, { x: s * 4.7, y: 0.4, bevel: 0.05 })
  })
  def('xtal', 4, 2, 1, (k) => { k.at(0, 0, 0, () => k.box(3.2, 0.9, 1.3, M.steel, { y: 0.06, bevel: 0.3 })) })
  def('coil', 4, 4, 2, (k) => { k.box(3.2, 1.8, 3.2, M.dark, { y: 0.1, bevel: 0.35 }); k.cyl(0.95, 0.015, 20, M.copper, { y: 1.9 }); k.box(0.7, 0.4, 3.4, M.tin, { y: 0.05, x: -1.1, bevel: 0.03 }); k.box(0.7, 0.4, 3.4, M.tin, { y: 0.05, x: 1.1, bevel: 0.03 }) })
  def('header', 7, 2, 2, (k) => { k.box(6.2, 0.8, 1.6, M.epoxy, { bevel: 0.04 }); for (let i = 0; i < 8; i++) for (const s of [1, -1]) k.box(0.16, 1.5, 0.16, M.gold, { x: -2.7 + i * 0.77, y: 0.5, z: s * 0.4, bevel: 0 }) })
  def('smd', 1, 1, 0.3, (k) => { k.box(0.42, 0.28, 0.42, M.black, { bevel: 0.03 }); k.box(0.17, 0.3, 0.44, M.tin, { x: -0.29, bevel: 0.03 }); k.box(0.17, 0.3, 0.44, M.tin, { x: 0.29, bevel: 0.03 }) })
  def('smc', 1, 1, 0.4, (k) => { k.box(0.46, 0.42, 0.5, { c: '#a9855c', rough: 0.45 }, { bevel: 0.04 }); k.box(0.15, 0.43, 0.52, M.tin, { x: -0.29, bevel: 0.03 }); k.box(0.15, 0.43, 0.52, M.tin, { x: 0.29, bevel: 0.03 }) })
  def('led', 1, 1, 0.3, (k) => { k.box(0.6, 0.16, 0.42, M.white, { bevel: 0.02 }); k.box(0.3, 0.14, 0.32, { c: '#ffffff', glow: 1, kind: 'accent' }, { y: 0.16, bevel: 0.03 }) })
  return P
}

const PLAN = [
  // деталь, сколько пробовать, доля на слабых устройствах
  ['towerXL', 26, 0.8], ['towerL', 46, 0.7], ['towerM', 60, 0.55], ['sink', 12, 0.6], ['dimm', 22, 0.6],
  ['qfp', 26, 0.5], ['soic16', 34, 0.45], ['towerS', 70, 0.5], ['cap', 44, 0.5], ['coil', 24, 0.4], ['header', 18, 0.4],
  ['soic8', 50, 0.4], ['capS', 70, 0.4], ['xtal', 24, 0.3], ['led', 150, 0.5], ['smc', 420, 0.25], ['smd', 620, 0.2],
]

export function buildCity(U, rnd, occ, scene) {
  const P = parts()
  const mat = hullMaterial(U, { instanced: true })
  const q = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4()
  const cols = [...DISTRICTS, SLOT].map((d) => ({ d, c: new Color(d.color) }))
  const lime = new Color(LIME)
  const shadows = [], meshes = []
  for (const [name, want, lite] of PLAN) {
    const part = P[name]
    const small = part.w === 1
    const list = []
    for (let t = 0; t < want * 60 && list.length < want; t++) {
      const x = Math.round((rnd() - 0.5) * (BOARD.w - 6)) + (small ? 0.5 : 0), z = Math.round((rnd() - 0.5) * (BOARD.d - 6)) + (small ? 0.5 : 0)
      const turn = Math.floor(rnd() * 4)
      const w = turn % 2 ? part.d : part.w, d = turn % 2 ? part.w : part.d
      if (!occ.free(x, z, w, d, small ? 0 : rnd() < 0.5 ? 1 : 0) || part.h > occ.maxH(x, z, w, d)) continue
      occ.rect(x, z, w, d, 1)
      const sy = part.w === 1 ? 1 : 0.85 + rnd() * 0.35
      q.setFromAxisAngle(up, (turn * Math.PI) / 2)
      m.compose(new Vector3(x, 0, z), q, new Vector3(1, sy, 1))
      // Цвет огней: ближайший район, рядом с процессором лаймовый.
      let near = cols[0], nl = 1e9
      for (const c of cols) { const l = Math.hypot(c.d.pos[0] - x, c.d.pos[1] - z); if (l < nl) { nl = l; near = c } }
      const c = near.c.clone().lerp(lime, Math.max(0, 1 - Math.hypot(x, z) / 24))
      list.push({ m: m.clone(), c, s: rnd(), key: Math.hypot(x, z) * 0.4 + nl + rnd() * 14 })
      shadows.push([x, z, w, d, Math.min(1, part.h * sy / 4)])
    }
    if (!list.length) continue
    // Первыми идут самые заметные: на слабых устройствах рисуем только начало списка.
    list.sort((a, b) => a.key - b.key)
    const geo = part.geo.clone()
    const tint = new Float32Array(list.length * 4)
    const mesh = new InstancedMesh(geo, mat, list.length)
    list.forEach((o, i) => { mesh.setMatrixAt(i, o.m); tint.set([o.c.r, o.c.g, o.c.b, o.s], i * 4) })
    geo.setAttribute('iTint', new InstancedBufferAttribute(tint, 4))
    mesh.userData = { full: list.length, lite: Math.ceil(list.length * lite) }
    mesh.frustumCulled = false
    mesh.layers.enable(small ? 0 : 1)
    scene.add(mesh)
    meshes.push(mesh)
  }
  return { meshes, shadows, mat }
}

// Запекаем на плату мягкие тени под деталями и пятна цветного света от районов.
export function bakeGround(shadows, size) {
  const S = 1024, sx = S / BOARD.w, H = Math.round(S * BOARD.d / BOARD.w), sz = H / BOARD.d
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
  const [ao, a] = make(S, H)
  a.fillStyle = '#fff'; a.fillRect(0, 0, S, H)
  const X = (x) => (x + BOARD.w / 2) * sx, Z = (z) => (z + BOARD.d / 2) * sz
  const soft = (x, z, w, d, k) => {
    // Мягкий прямоугольник: несколько вложенных рамок, без фильтра blur (его нет в Safari).
    const n = 9
    for (let i = 0; i < n; i++) {
      const e = (1.7 * (i / (n - 1)) ** 1.4 - 0.15) * k + 0.02
      a.fillStyle = `rgba(0,0,0,${(0.17 * (1 - i / n)).toFixed(3)})`
      const ww = (w + e * 2) * sx, hh = (d + e * 2) * sz, r = Math.max(0.5, (e + 0.2) * sx)
      a.beginPath(); a.roundRect(X(x) - ww / 2, Z(z) - hh / 2, ww, hh, r); a.fill()
    }
  }
  for (const [x, z, w, d, k] of shadows) if (w > 1 || d > 1) soft(x, z, w - 1, d - 1, 0.4 + k * 1.2)
  for (const s of [{ pos: [0, 0], yaw: 0, half: 8.4 }, ...DISTRICTS, SLOT]) {
    a.save(); a.translate(X(s.pos[0]), Z(s.pos[1])); a.rotate((-s.yaw * Math.PI) / 180); a.translate(-X(0), -Z(0)); soft(0, 0, s.half * 2 - 1, s.half * 2 - 1, 1.5); a.restore()
  }
  const [lt, l] = make(256, Math.round(256 * BOARD.d / BOARD.w))
  l.fillStyle = '#000'; l.fillRect(0, 0, lt.width, lt.height)
  l.globalCompositeOperation = 'lighter'
  const kx = lt.width / BOARD.w
  const pool = (x, z, r, hex, k) => {
    const g = l.createRadialGradient((x + BOARD.w / 2) * kx, (z + BOARD.d / 2) * kx, 0, (x + BOARD.w / 2) * kx, (z + BOARD.d / 2) * kx, r * kx)
    const c = new Color(hex)
    for (let i = 0; i <= 10; i++) { const t = i / 10, f = k * (1 - t) ** 2.2; g.addColorStop(t, `rgb(${[c.r, c.g, c.b].map((v) => Math.round(255 * v * f)).join(',')})`) }
    l.fillStyle = g; l.fillRect(0, 0, lt.width, lt.height)
  }
  pool(0, 0, 30, LIME, 0.75)
  for (const d of DISTRICTS) pool(d.pos[0], d.pos[1], 25, d.color, 1)
  pool(SLOT.pos[0], SLOT.pos[1], 16, SLOT.color, 0.22)
  const tex = (c, mip) => { const t = new CanvasTexture(c); t.flipY = false; t.generateMipmaps = mip; t.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter; t.anisotropy = size; return t }
  return { ao: tex(ao, true), light: tex(lt, false) }
}
