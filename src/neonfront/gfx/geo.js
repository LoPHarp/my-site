// Сборщик низкополигональных моделей: всё рисуется кодом, цвета и свойства лежат в вершинах.
import * as THREE from 'three'

const _c = new THREE.Color()
export const hex = (h) => { _c.set(h); return [_c.r, _c.g, _c.b] } // сразу в линейное пространство

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.b = []; this.M = new THREE.Matrix4(); this.stack = [] }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.stack.push(this.M.clone())
    this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)))
    return this
  }
  pop() { this.M = this.stack.pop(); return this }
  // o: c цвет, em свечение, metal, team (1: цвет команды), sway (качание), bone, smooth, grad (затемнение к низу)
  add(geo, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo
    if (!o.smooth) g.computeVertexNormals()
    const L = new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1))
    const W = this.M.clone().multiply(L), N = new THREE.Matrix3().getNormalMatrix(W)
    const P = g.attributes.position, Q = g.attributes.normal, v = new THREE.Vector3()
    const col = typeof o.c === 'number' || typeof o.c === 'string' ? hex(o.c) : o.c || [1, 1, 1]
    const flip = W.determinant() < 0
    for (let k = 0; k < P.count; k++) {
      const i = flip ? k - (k % 3) + (2 - (k % 3)) : k
      v.fromBufferAttribute(P, i); const ly = v.y
      const js = o.jit ? 1 + (hash(v.x, v.y, v.z) - 0.5) * o.jit : 1
      v.multiplyScalar(js).applyMatrix4(W); this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z)
      let s = 1
      if (o.grad) s = 1 - o.grad * (1 - Math.min(1, Math.max(0, (ly - (o.g0 ?? -0.5)) / (o.gh ?? 1))))
      if (o.vary) s *= 1 + (hash(P.getX(k - (k % 3)), P.getY(k - (k % 3)), P.getZ(k - (k % 3))) - 0.5) * o.vary
      this.c.push(col[0] * s, col[1] * s, col[2] * s)
      const sw = o.sway ? (typeof o.sway === 'function' ? o.sway(this.p[this.p.length - 2]) : o.sway) : 0
      this.m.push(o.em || 0, o.metal || 0, o.team || 0, sw)
      this.b.push(o.bone || 0)
    }
    return this
  }
  box(w, h, d, o = {}) { return this.add(o.bevel && !Geo.lite ? bevelBox(w, h, d, o.bevel) : new THREE.BoxGeometry(w, h, d), o) }
  // цилиндр вдоль Y; axis:'z' кладёт вдоль ствола
  cyl(r0, r1, h, seg = 10, o = {}) {
    if (Geo.lite) seg = Math.max(5, Math.ceil(seg * 0.6))
    const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, !!o.open)
    if (o.axis === 'z') g.rotateX(-Math.PI / 2); else if (o.axis === 'x') g.rotateZ(-Math.PI / 2)
    return this.add(g, o)
  }
  ico(r, det = 0, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, Geo.lite && r < 0.2 ? 0 : det), o) }
  cone(r, h, seg = 7, o = {}) { return this.add(new THREE.ConeGeometry(r, h, seg, o.rows || 1), o) }
  torus(r, t, o = {}) { const g = new THREE.TorusGeometry(r, t, Geo.lite ? 4 : o.rs || 6, Geo.lite ? 8 : o.ts || 14, o.arc || Math.PI * 2); if (o.axis === 'x') g.rotateY(Math.PI / 2); if (o.axis === 'y') g.rotateX(Math.PI / 2); return this.add(g, o) }
  // боковой силуэт [[z, y], ...] толщиной w вдоль X. z вперёд отрицательный
  side(pts, w, o = {}) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))
    const bv = Geo.lite ? 0 : o.bevel ?? 0.004
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, w - bv * 2), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 1, curveSegments: 6 })
    g.translate(0, 0, -(w - bv * 2) / 2); g.rotateY(-Math.PI / 2)
    return this.add(g, o)
  }
  // круглый профиль [[r, y], ...]
  lathe(pts, seg, o = {}) { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); if (o.axis === 'z') g.rotateX(-Math.PI / 2); return this.add(g, o) }
  // труба между двумя точками
  tube(a, b, r, seg = 6, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length()
    const g = new THREE.CylinderGeometry(o.r1 ?? r, r, L, Geo.lite ? 4 : seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2)
    return this.add(g, o)
  }
  // готовая модель, растянутая до w x h x l (без w и l растёт равномерно по высоте); yaw поворачивает её до растяжки
  model(m, o = {}) {
    let [mw, mh, ml] = m.size
    const yaw = o.yaw || 0, turn = Math.abs(Math.sin(yaw)) > 0.5
    if (turn) [mw, ml] = [ml, mw]
    const sy = o.h / mh, sx = o.w ? o.w / mw : sy, sz = o.l ? o.l / ml : sy
    const T = new THREE.Matrix4().makeTranslation(o.x || 0, o.y || 0, o.z || 0).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)).multiply(new THREE.Matrix4().makeRotationY(yaw))
    return this.raw(m.parts, T, o)
  }
  // треугольники готовой модели через матрицу T, нормали плоские
  raw(parts, T, o = {}) {
    const W = this.M.clone().multiply(T), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3()
    for (const p of parts) {
      const col = o.paint?.(p.mat, p.color) || p.color, em = o.em?.[p.mat] || 0, team = o.team?.includes(p.mat) ? 1 : 0, metal = o.metal || 0
      for (let i = 0; i < p.idx.length; i += 3) {
        for (let k = 0; k < 3; k++) v[k].fromArray(p.pos, p.idx[i + k] * 3).applyMatrix4(W)
        e1.subVectors(v[1], v[0]); e2.subVectors(v[2], v[0]); e1.cross(e2).normalize()
        for (let k = 0; k < 3; k++) {
          const q = v[k], s = o.grad ? 1 - o.grad * (1 - Math.min(1, Math.max(0, (q.y - (o.y || 0)) / o.h))) : 1
          this.p.push(q.x, q.y, q.z); this.n.push(e1.x, e1.y, e1.z); this.c.push(col[0] * s, col[1] * s, col[2] * s)
          this.m.push(em, metal, team, o.sway ? o.sway(q.y) : 0); this.b.push(o.bone || 0)
        }
      }
    }
    return this
  }
  tris() { return this.p.length / 9 }
  build(bones = false) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.c, (v) => Math.min(255, Math.sqrt(Math.max(0, v)) * 255)), 3, true)) // корень: точнее в тёмных
    g.setAttribute('aM', new THREE.BufferAttribute(Uint8Array.from(this.m, (v) => Math.min(255, v * 255)), 4, true))
    if (bones) g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.b, 1))
    g.computeBoundingSphere()
    return g
  }
}
Geo.lite = false // слабый телефон: без фасок, меньше граней
const hash = (x, y, z) => { const s = Math.sin(Math.round(x * 97) * 12.9898 + Math.round(y * 97) * 78.233 + Math.round(z * 97) * 37.719) * 43758.5453; return s - Math.floor(s) }

function bevelBox(w, h, d, b) {
  const x = w / 2, y = h / 2, z = d / 2
  b = Math.min(b, x * 0.9, y * 0.9, z * 0.9)
  const pos = []
  const q = (a, b2, c, d2) => pos.push(...a, ...b2, ...c, ...a, ...c, ...d2)
  const X = x - b, Y = y - b, Z = z - b
  // грани
  q([-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]); q([X, -Y, -z], [-X, -Y, -z], [-X, Y, -z], [X, Y, -z])
  q([x, -Y, Z], [x, -Y, -Z], [x, Y, -Z], [x, Y, Z]); q([-x, -Y, -Z], [-x, -Y, Z], [-x, Y, Z], [-x, Y, -Z])
  q([-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]); q([-X, -y, -Z], [X, -y, -Z], [X, -y, Z], [-X, -y, Z])
  // рёбра
  for (const s of [1, -1]) for (const t of [1, -1]) {
    const e = (a, b2, c, d2) => (s * t > 0 ? q(a, b2, c, d2) : q(d2, c, b2, a))
    e([s * X, -Y, t * z], [s * x, -Y, t * Z], [s * x, Y, t * Z], [s * X, Y, t * z]) // вертикальные
    e([s * x, t * Y, -Z], [s * X, t * y, -Z], [s * X, t * y, Z], [s * x, t * Y, Z]) // вдоль Z
    e([-X, s * y, t * Z], [-X, s * Y, t * z], [X, s * Y, t * z], [X, s * y, t * Z]) // вдоль X
    for (const u of [1, -1]) { const A = [s * x, t * Y, u * Z], B = [s * X, t * y, u * Z], C = [s * X, t * Y, u * z]; s * t * u > 0 ? pos.push(...A, ...B, ...C) : pos.push(...C, ...B, ...A) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g
}
