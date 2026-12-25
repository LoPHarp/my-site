import { BufferAttribute, BufferGeometry, Color, Euler, Matrix3, Matrix4, Quaternion, Vector3 } from 'three'

// Маленький конструктор моделей: складывает детали в одну геометрию, чтобы целый район рисовался одним вызовом.
export const KIND = { plain: 0, windows: 1, brushed: 2, blink: 3, accent: 4, light: 5 }

// Готовые материалы: цвет, металл, шероховатость, свечение, рисунок.
export const M = {
  black: { c: '#17171c', metal: 0.0, rough: 0.42 },
  epoxy: { c: '#0f0f13', metal: 0.0, rough: 0.55 },
  dark: { c: '#23232b', metal: 0.55, rough: 0.4 },
  steel: { c: '#a9adb8', metal: 1, rough: 0.26 },
  brushed: { c: '#c3c6cf', metal: 1, rough: 0.34, kind: 'brushed' },
  gun: { c: '#4b4e5a', metal: 1, rough: 0.32 },
  gold: { c: '#e2ad4e', metal: 1, rough: 0.24 },
  copper: { c: '#d9814f', metal: 1, rough: 0.3 },
  tin: { c: '#cfd2d8', metal: 1, rough: 0.38 },
  board: { c: '#0c1512', metal: 0, rough: 0.5 },
  glass: { c: '#20242e', metal: 0.3, rough: 0.08 },
  white: { c: '#d9d6cd', metal: 0, rough: 0.6 },
  win: { c: '#14141a', metal: 0.1, rough: 0.35, kind: 'windows' },
  neon: { c: '#ffffff', metal: 0, rough: 0.5, glow: 0.6, kind: 'accent' },
  neonDim: { c: '#ffffff', metal: 0, rough: 0.5, glow: 0.22, kind: 'accent' },
}

const tmpC = new Color()
const V = (x, y, z) => new Vector3(x, y, z)

export class Kit {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.m = []
    this.stack = [new Matrix4()]
  }

  // Временное смещение и поворот для группы деталей.
  at(x, y, z, fn, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    const top = this.stack[this.stack.length - 1]
    const local = new Matrix4().compose(V(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), V(s, s, s))
    this.stack.push(top.clone().multiply(local))
    fn(this)
    this.stack.pop()
    return this
  }

  // Повторить n раз по кругу.
  around(n, fn, start = 0) {
    for (let i = 0; i < n; i++) this.at(0, 0, 0, () => fn(this, i), { ry: start + (i / n) * Math.PI * 2 })
    return this
  }

  add(pos, nor, mat) {
    const m = this.stack[this.stack.length - 1]
    const nm = new Matrix3().getNormalMatrix(m)
    const v = new Vector3()
    tmpC.set(mat.c)
    const kind = (KIND[mat.kind || 'plain'] || 0) / 10
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m)
      this.p.push(v.x, v.y, v.z)
      v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize()
      this.n.push(v.x, v.y, v.z)
      this.c.push(tmpC.r, tmpC.g, tmpC.b)
      this.m.push(mat.metal || 0, mat.rough ?? 0.5, mat.glow || 0, kind)
    }
    return this
  }

  // Многоугольник с плоской нормалью (против часовой, если смотреть снаружи).
  poly(pts, mat, out = null) {
    const a = pts[0], b = pts[1], c = pts[2]
    const n = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize()
    let P = pts
    if (out && n.dot(V(...out)) < 0) { P = [...pts].reverse(); n.negate() }
    out = out || [n.x, n.y, n.z]
    for (let i = 1; i < P.length - 1; i++) this.add([...P[0], ...P[i], ...P[i + 1]], [n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], mat)
    return this
  }

  // Коробка со снятыми фасками: на фасках держится блик, поэтому деталь выглядит дорого. y: низ.
  box(w, h, d, mat, { x = 0, y = 0, z = 0, bevel = 0.06, open = true } = {}) {
    const X = w / 2, Z = d / 2
    const b = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45)
    const y0 = y, y1 = y + h
    const q = (...pts) => pts.map(([a, e, f]) => [a + x, e, f + z])
    if (b <= 0.004) {
      this.poly(q([-X, y1, Z], [X, y1, Z], [X, y1, -Z], [-X, y1, -Z]), mat, [0, 1, 0])
      this.poly(q([-X, y0, Z], [X, y0, Z], [X, y1, Z], [-X, y1, Z]), mat, [0, 0, 1])
      this.poly(q([-X, y0, -Z], [X, y0, -Z], [X, y1, -Z], [-X, y1, -Z]), mat, [0, 0, -1])
      this.poly(q([X, y0, -Z], [X, y0, Z], [X, y1, Z], [X, y1, -Z]), mat, [1, 0, 0])
      this.poly(q([-X, y0, -Z], [-X, y0, Z], [-X, y1, Z], [-X, y1, -Z]), mat, [-1, 0, 0])
      if (!open) this.poly(q([-X, y0, Z], [X, y0, Z], [X, y0, -Z], [-X, y0, -Z]), mat, [0, -1, 0])
      return this
    }
    const xi = X - b, zi = Z - b, yt = y1 - b
    const yb = open ? y0 : y0 + b
    this.poly(q([-xi, y1, zi], [xi, y1, zi], [xi, y1, -zi], [-xi, y1, -zi]), mat, [0, 1, 0])
    for (const s of [1, -1]) {
      this.poly(q([-xi, yb, s * Z], [xi, yb, s * Z], [xi, yt, s * Z], [-xi, yt, s * Z]), mat, [0, 0, s])
      this.poly(q([s * X, yb, -zi], [s * X, yb, zi], [s * X, yt, zi], [s * X, yt, -zi]), mat, [s, 0, 0])
      this.poly(q([-xi, yt, s * Z], [xi, yt, s * Z], [xi, y1, s * zi], [-xi, y1, s * zi]), mat, [0, 1, s])
      this.poly(q([s * X, yt, -zi], [s * X, yt, zi], [s * xi, y1, zi], [s * xi, y1, -zi]), mat, [s, 1, 0])
      for (const t of [1, -1]) {
        this.poly(q([s * X, yb, t * zi], [s * xi, yb, t * Z], [s * xi, yt, t * Z], [s * X, yt, t * zi]), mat, [s, 0, t])
        this.poly(q([s * X, yt, t * zi], [s * xi, yt, t * Z], [s * xi, y1, t * zi]), mat, [s, 1, t])
      }
      if (!open) {
        this.poly(q([-xi, yb, s * Z], [xi, yb, s * Z], [xi, y0, s * zi], [-xi, y0, s * zi]), mat, [0, -1, s])
        this.poly(q([s * X, yb, -zi], [s * X, yb, zi], [s * xi, y0, zi], [s * xi, y0, -zi]), mat, [s, -1, 0])
      }
    }
    if (!open) this.poly(q([-xi, y0, zi], [xi, y0, zi], [xi, y0, -zi], [-xi, y0, -zi]), mat, [0, -1, 0])
    return this
  }

  // Тело вращения по профилю [[r, y], ...]. smooth: сглаживать по кругу.
  lathe(profile, seg, mat, { a0 = 0, a1 = Math.PI * 2, smooth = true } = {}) {
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, y0] = profile[j], [r1, y1] = profile[j + 1]
      const dr = r1 - r0, dy = y1 - y0
      const l = Math.hypot(dr, dy) || 1
      const nr = dy / l, ny = -dr / l
      for (let i = 0; i < seg; i++) {
        const t0 = a0 + ((a1 - a0) * i) / seg, t1 = a0 + ((a1 - a0) * (i + 1)) / seg
        const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1)
        const A = [r0 * c0, y0, r0 * s0], B = [r0 * c1, y0, r0 * s1], C = [r1 * c1, y1, r1 * s1], D = [r1 * c0, y1, r1 * s0]
        const cm = Math.cos((t0 + t1) / 2), sm = Math.sin((t0 + t1) / 2)
        const n0 = smooth ? [nr * c0, ny, nr * s0] : [nr * cm, ny, nr * sm]
        const n1 = smooth ? [nr * c1, ny, nr * s1] : n0
        if (r1 > 1e-5) this.add([...A, ...D, ...C], [...n0, ...n0, ...n1], mat)
        if (r0 > 1e-5) this.add([...A, ...C, ...B], [...n0, ...n1, ...n1], mat)
      }
    }
    return this
  }

  cyl(r, h, seg, mat, { x = 0, y = 0, z = 0, top = r, bevel = 0, rx = 0, rz = 0, cap = true, bottom = false, smooth = true } = {}) {
    const b = Math.min(bevel, r * 0.5, h * 0.5)
    const pr = []
    if (bottom) pr.push([0, 0])
    pr.push([r, 0])
    if (b) pr.push([top, h - b], [top - b, h]); else pr.push([top, h])
    if (cap) pr.push([0, h])
    return this.at(x, y, z, () => this.lathe(pr, seg, mat, { smooth }), { rx, rz })
  }

  // Кольцо прямоугольного сечения, ось Y.
  ring(r0, r1, h, seg, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, bevel = 0.04, a0, a1 } = {}) {
    const b = Math.min(bevel, (r1 - r0) * 0.4, h * 0.4)
    const pr = [[r0, 0], [r1 - b, 0], [r1, b], [r1, h - b], [r1 - b, h], [r0 + b, h], [r0, h - b], [r0, 0]]
    return this.at(x, y, z, () => this.lathe(pr, seg, mat, { a0, a1 }), { rx, ry, rz })
  }

  // Труба по точкам.
  tube(pts, r, seg, mat, { closed = false } = {}) {
    const P = pts.map((p) => V(...p))
    const n = P.length
    const frames = []
    let up = V(0, 1, 0)
    for (let i = 0; i < n; i++) {
      const t = (i === 0 ? P[1].clone().sub(closed ? P[n - 1] : P[0]) : i === n - 1 ? (closed ? P[0] : P[n - 1]).clone().sub(P[n - 2]) : P[i + 1].clone().sub(P[i - 1])).normalize()
      if (Math.abs(t.dot(up)) > 0.96) up = Math.abs(t.x) < 0.9 ? V(1, 0, 0) : V(0, 0, 1)
      const u = up.clone().sub(t.clone().multiplyScalar(up.dot(t))).normalize()
      const w = t.clone().cross(u)
      up = u
      frames.push([P[i], u, w])
    }
    const rings = closed ? n : n - 1
    for (let i = 0; i < rings; i++) {
      const [p0, u0, w0] = frames[i], [p1, u1, w1] = frames[(i + 1) % n]
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2, b = ((j + 1) / seg) * Math.PI * 2
        const N = (u, w, t) => u.clone().multiplyScalar(Math.cos(t)).add(w.clone().multiplyScalar(Math.sin(t)))
        const na = N(u0, w0, a), nb = N(u0, w0, b), nc = N(u1, w1, b), nd = N(u1, w1, a)
        const A = p0.clone().addScaledVector(na, r), B = p0.clone().addScaledVector(nb, r), C = p1.clone().addScaledVector(nc, r), D = p1.clone().addScaledVector(nd, r)
        this.add([A, B, C, A, C, D].flatMap((v) => [v.x, v.y, v.z]), [na, nb, nc, na, nc, nd].flatMap((v) => [v.x, v.y, v.z]), mat)
      }
    }
    return this
  }

  // Балка между двумя точками квадратного сечения.
  beam(a, b, t, mat) {
    const A = V(...a), B = V(...b)
    const len = A.distanceTo(B)
    const q = new Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize())
    const top = this.stack[this.stack.length - 1]
    this.stack.push(top.clone().multiply(new Matrix4().compose(A, q, V(1, 1, 1))))
    this.box(t, len, t, mat, { bevel: 0 })
    this.stack.pop()
    return this
  }

  // Плоская фигура из точек [x, y], выдавленная по z на d. Точки против часовой.
  slab(shape, d, mat, { bevel = 0.05, back = true } = {}) {
    const n = shape.length
    const nrm = shape.map((p, i) => { const q = shape[(i + 1) % n]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] })
    const inset = shape.map((p, i) => {
      const a = nrm[(i - 1 + n) % n], b = nrm[i]
      const k = bevel / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1])
      return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k]
    })
    const tri = earcut(inset)
    for (const [a, b, c] of tri) {
      this.poly([[...inset[a], d], [...inset[b], d], [...inset[c], d]], mat, [0, 0, 1])
      if (back) this.poly([[...inset[a], 0], [...inset[b], 0], [...inset[c], 0]], mat, [0, 0, -1])
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, o = [nrm[i][0], nrm[i][1], 0]
      this.poly([[...shape[i], bevel], [...shape[j], bevel], [...shape[j], d - bevel], [...shape[i], d - bevel]], mat, o)
      this.poly([[...shape[i], d - bevel], [...shape[j], d - bevel], [...inset[j], d], [...inset[i], d]], mat, [o[0], o[1], 1])
      if (back) this.poly([[...shape[i], bevel], [...shape[j], bevel], [...inset[j], 0], [...inset[i], 0]], mat, [o[0], o[1], -1])
    }
    return this
  }

  // Рамка: внешний и внутренний контур с одинаковым числом точек, толщина по z.
  frame(outer, inner, d, mat, { z = 0 } = {}) {
    const n = outer.length
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const [a, b, c, e] = [outer[i], outer[j], inner[j], inner[i]]
      this.poly([[...a, z + d], [...b, z + d], [...c, z + d], [...e, z + d]], mat, [0, 0, 1])
      this.poly([[...a, z], [...b, z], [...c, z], [...e, z]], mat, [0, 0, -1])
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l > 1e-5) {
        const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, s = nx * mx + ny * my > 0 ? 1 : -1
        this.poly([[...a, z], [...b, z], [...b, z + d], [...a, z + d]], mat, [nx * s, ny * s, 0])
        this.poly([[...e, z], [...c, z], [...c, z + d], [...e, z + d]], mat, [-nx * s, -ny * s, 0])
      }
    }
    return this
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3))
    const n = new Int8Array((this.n.length / 3) * 4)
    for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) { n[j] = this.n[i] * 127; n[j + 1] = this.n[i + 1] * 127; n[j + 2] = this.n[i + 2] * 127 }
    g.setAttribute('normal', new BufferAttribute(n, 4, true))
    g.setAttribute('aColor', new BufferAttribute(new Uint8Array(this.c.map((v) => Math.round(Math.min(1, Math.sqrt(v)) * 255))), 3, true))
    g.setAttribute('aMat', new BufferAttribute(new Uint8Array(this.m.map((v) => Math.round(v * 255))), 4, true))
    g.computeBoundingSphere()
    return g
  }
}

// Простая триангуляция многоугольника без дыр.
function earcut(pts) {
  const idx = pts.map((_, i) => i)
  const out = []
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
  let guard = 0
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i - 1 + idx.length) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]
      if (area(pts[a], pts[b], pts[c]) <= 1e-9) continue
      let ok = true
      for (const k of idx) {
        if (k === a || k === b || k === c) continue
        const p = pts[k]
        if (area(pts[a], pts[b], p) >= 0 && area(pts[b], pts[c], p) >= 0 && area(pts[c], pts[a], p) >= 0) { ok = false; break }
      }
      if (ok) { out.push([a, b, c]); idx.splice(i, 1); cut = true; break }
    }
    if (!cut) break
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]])
  return out
}

// Фигуры для slab.
export const shapes = {
  round(w, h, r, seg = 4) {
    const o = []
    const c = [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]]
    for (const [x, y, a] of c) for (let i = 0; i <= seg; i++) { const t = a + (i / seg) * Math.PI / 2; o.push([x + Math.cos(t) * r, y + Math.sin(t) * r]) }
    return o
  },
  bubble(w, h, r, tail = 0.35, seg = 4) {
    const o = this.round(w, h, r, seg)
    // Хвостик снизу слева.
    o.push([-w / 2 + r + tail * 0.1, -h / 2], [-w / 2 + r * 0.6, -h / 2 - tail], [-w / 2 + r + tail * 1.4, -h / 2])
    return o.filter((p, i) => i === 0 || Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > 1e-4)
  },
  shield(w, h) {
    const o = []
    const pts = [[0, -0.5], [0.24, -0.36], [0.42, -0.14], [0.48, 0.12], [0.48, 0.36], [0.25, 0.4], [0, 0.5], [-0.25, 0.4], [-0.48, 0.36], [-0.48, 0.12], [-0.42, -0.14], [-0.24, -0.36]]
    pts.forEach(([x, y]) => o.push([x * w, y * h]))
    return o
  },
}
