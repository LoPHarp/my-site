// Боец: одна модель из сегментов, привязанных к костям. Все бойцы рисуются одним вызовом.
import * as THREE from 'three'
import { Geo } from './geo.js'
import { soldierParts } from './models.js'
import { material } from './shaders.js'
import { CLASS_IDS } from '../sim/classes.js'

export const NB = 16
export const BI = { pelvis: 0, chest: 1, head: 2, uaL: 3, faL: 4, haL: 5, uaR: 6, faR: 7, haR: 8, thL: 9, shL: 10, foL: 11, thR: 12, shR: 13, foR: 14, abd: 15 }
const FAB = [0.078, 0.078, 0.074], FAB2 = [0.046, 0.047, 0.047], ARM = [0.12, 0.122, 0.122], BLK = [0.022, 0.023, 0.027], RUB = [0.035, 0.034, 0.034], SKIN = [0.42, 0.25, 0.17], N = { c: [1, 1, 1], team: 1 }

function swat(g, var_) {
  for (const p of soldierParts()) {
    const col = p.mat === 'Skin' ? SKIN : p.mat === 'Visor' ? [1, 1, 1] : p.mat === 'Swat' ? FAB : BLK, lit = p.mat === 'Visor' ? 1 : 0
    const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]
    for (let i = 0; i < p.idx.length; i += 3) {
      const t = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]
      ;[a, b, c].forEach((v, k) => { for (let n = 0; n < 3; n++) v[n] = p.pos[t[k] * 3 + n] })
      // нормаль плоская; вершины могут жить на разных костях, поэтому это приближение
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l
      if (p.bone[t[0]] !== p.bone[t[1]] || p.bone[t[0]] !== p.bone[t[2]]) { const m = Math.hypot(a[0], a[2]) || 1; nx = a[0] / m; ny = 0; nz = a[2] / m }
      for (let k = 0; k < 3; k++) {
        g.p.push(p.pos[t[k] * 3], p.pos[t[k] * 3 + 1], p.pos[t[k] * 3 + 2]); g.n.push(nx, ny, nz)
        g.c.push(col[0], col[1], col[2]); g.m.push(lit * 0.6, 0.05, lit, 0); g.b.push(p.bone[t[k]]); var_.push(0)
      }
    }
  }
}

export function soldierGeo() {
  const g = new Geo(), var_ = []
  let bone = 0, v = 0
  const wrap = (fn) => (...a) => { const o = a[a.length - 1]; if (o && typeof o === 'object' && !Array.isArray(o)) { o.bone = bone } const n = g.p.length / 3; fn.apply(g, a); for (let i = n; i < g.p.length / 3; i++) var_.push(v) }
  const box = wrap(g.box), cyl = wrap(g.cyl), ico = wrap(g.ico), side = wrap(g.side), sph = wrap((r, o) => g.add(new THREE.SphereGeometry(r, 12, 8), { ...o, bone }))
  const B = (n, fn) => { bone = BI[n]; fn() }
  // на слабых устройствах остаётся самодельный боец: он легче
  const full = Geo.lite
  if (!full) {
    swat(g, var_)
    B('chest', () => {
      for (const s of [-1, 1]) box(0.032, 0.12, 0.012, { x: s * 0.11, y: -0.09, z: -0.205, rz: s * -0.5, ...N, em: 1 })
      box(0.27, 0.32, 0.12, { y: -0.12, z: 0.21, bevel: 0.03, c: FAB2 }); box(0.19, 0.022, 0.012, { y: -0.06, z: 0.275, ...N, em: 1 })
    })
    B('head', () => { box(0.17, 0.036, 0.02, { y: 0.0, z: -0.17, ...N, em: 1 }) })
    B('pelvis', () => box(0.07, 0.04, 0.02, { y: 0.06, z: -0.16, ...N, em: 0.5 }))
    for (const [S, s] of [['L', -1], ['R', 1]]) B('ua' + S, () => box(0.014, 0.08, 0.08, { x: s * 0.085, y: -0.07, ...N, em: 1 }))
  } else {
  B('pelvis', () => {
    box(0.35, 0.22, 0.25, { y: -0.02, bevel: 0.055, c: FAB }); box(0.365, 0.065, 0.265, { y: 0.06, bevel: 0.012, c: BLK }); box(0.06, 0.045, 0.02, { y: 0.06, z: -0.137, ...N, em: 0.5 })
    for (const s of [-1, 1]) { box(0.075, 0.1, 0.06, { x: s * 0.125, y: 0.015, z: -0.14, bevel: 0.012, c: FAB2 }); box(0.05, 0.11, 0.09, { x: s * 0.2, y: 0.0, z: 0.03, bevel: 0.012, c: FAB2 }) } box(0.17, 0.09, 0.06, { y: 0.03, z: 0.145, bevel: 0.015, c: FAB2 })
  })
  B('abd', () => { box(0.325, 0.3, 0.235, { bevel: 0.06, c: FAB2 }); for (let i = 0; i < 3; i++) box(0.22, 0.05, 0.03, { y: -0.06 + i * 0.06, z: -0.118, c: BLK, bevel: 0.006 }) })
  B('chest', () => {
    side([[-0.13, -0.29], [-0.16, -0.08], [-0.13, 0.05], [-0.03, 0.08], [0.09, 0.07], [0.13, -0.04], [0.115, -0.29]], 0.4, { c: FAB, bevel: 0.045 })
    box(0.33, 0.26, 0.055, { y: -0.115, z: -0.155, bevel: 0.02, c: ARM, metal: 0.15 }); box(0.13, 0.13, 0.03, { x: -0.07, y: -0.16, z: -0.185, bevel: 0.012, c: FAB2 }); box(0.1, 0.13, 0.03, { x: 0.08, y: -0.16, z: -0.185, bevel: 0.012, c: FAB2 })
    box(0.028, 0.1, 0.012, { x: -0.11, y: -0.035, z: -0.186, rz: 0.5, ...N, em: 1 }); box(0.028, 0.1, 0.012, { x: 0.11, y: -0.035, z: -0.186, rz: -0.5, ...N, em: 1 })
    for (const s of [-1, 1]) box(0.055, 0.05, 0.27, { x: s * 0.115, y: 0.07, z: -0.005, bevel: 0.012, c: BLK }); cyl(0.075, 0.095, 0.08, 10, { y: 0.095, c: FAB2 })
    // ранец с неоновой линией: своих и чужих видно со спины
    box(0.29, 0.34, 0.14, { y: -0.1, z: 0.17, bevel: 0.03, c: FAB2 }); box(0.2, 0.13, 0.05, { y: -0.18, z: 0.245, bevel: 0.015, c: FAB }); cyl(0.05, 0.05, 0.33, 9, { axis: 'x', y: 0.105, z: 0.165, c: FAB }); box(0.19, 0.022, 0.012, { y: -0.02, z: 0.243, ...N, em: 1 }); box(0.022, 0.12, 0.012, { y: -0.075, z: 0.243, ...N, em: 1 })
    v = 1; cyl(0.005, 0.005, 0.42, 5, { x: 0.12, y: 0.24, z: 0.2, rx: 0.12, c: BLK }); ico(0.012, 0, { x: 0.12, y: 0.45, z: 0.226, ...N, em: 1 }); v = 0
  })
  B('head', () => {
    cyl(0.055, 0.065, 0.1, 9, { y: -0.13, z: 0.015, c: BLK }); box(0.17, 0.12, 0.17, { y: -0.055, z: -0.02, bevel: 0.045, c: BLK })
    // шлем
    sph(0.143, { y: 0.03, z: 0.012, sy: 0.95, sz: 1.1, c: ARM, metal: 0.12 }); box(0.25, 0.035, 0.12, { y: 0.075, z: -0.1, bevel: 0.015, c: ARM, metal: 0.12 }); for (const s of [-1, 1]) { cyl(0.05, 0.05, 0.035, 10, { axis: 'x', x: s * 0.14, y: -0.015, z: 0.01, c: BLK }); cyl(0.022, 0.022, 0.04, 8, { axis: 'x', x: s * 0.145, y: -0.015, z: 0.01, ...N, em: 0.7 }) }
    // визор
    v = 1; box(0.215, 0.05, 0.08, { y: 0.028, z: -0.108, bevel: 0.018, ...N, em: 1 })
    v = 2; box(0.21, 0.075, 0.07, { y: 0.02, z: -0.105, bevel: 0.022, c: BLK, metal: 0.7 }); for (const s of [-1, 1]) cyl(0.024, 0.024, 0.03, 9, { axis: 'z', x: s * 0.048, y: 0.022, z: -0.142, ...N, em: 1 }); for (const [z, y, r] of [[-0.075, 0.143, -0.5], [0.01, 0.165, 0], [0.1, 0.143, 0.5]]) box(0.03, 0.05, 0.11, { y, z, rx: r, c: BLK, bevel: 0.008 })
    v = 3; box(0.16, 0.085, 0.03, { y: 0.018, z: -0.115, c: SKIN, bevel: 0.01 }); box(0.2, 0.012, 0.05, { y: 0.03, z: -0.125, ...N, em: 1 }); cyl(0.185, 0.165, 0.02, 14, { y: 0.075, c: FAB2 }); cyl(0.03, 0.03, 0.05, 8, { axis: 'z', x: 0.05, y: -0.06, z: -0.12, c: RUB }); cyl(0.03, 0.03, 0.05, 8, { axis: 'z', x: -0.05, y: -0.06, z: -0.12, c: RUB })
    v = 0
  })
  for (const [S, s] of [['L', -1], ['R', 1]]) {
    B('ua' + S, () => { cyl(0.068, 0.056, 0.27, 9, { y: -0.14, c: FAB }); ico(0.076, 1, { c: FAB }); box(0.135, 0.16, 0.17, { x: s * 0.022, y: -0.035, bevel: 0.04, c: ARM, metal: 0.12 }); box(0.012, 0.06, 0.07, { x: s * 0.092, y: -0.035, ...N, em: 0.9 }) })
    B('fa' + S, () => { ico(0.06, 1, { c: FAB }); cyl(0.058, 0.043, 0.24, 9, { y: -0.12, c: FAB }); box(0.095, 0.14, 0.055, { y: -0.13, z: 0.035, bevel: 0.015, c: ARM, metal: 0.12 }); if (s < 0) box(0.045, 0.05, 0.012, { y: -0.13, z: 0.067, ...N, em: 0.6 }); cyl(0.05, 0.05, 0.035, 9, { y: -0.225, c: BLK }) })
    B('ha' + S, () => { box(0.052, 0.1, 0.085, { y: -0.045, bevel: 0.014, c: RUB }); box(0.022, 0.05, 0.022, { x: 0, y: -0.045, z: -0.045, rx: 0.5, c: RUB, bevel: 0.006 }) })
    B('th' + S, () => { cyl(0.108, 0.082, 0.42, 10, { y: -0.2, c: FAB }); ico(0.11, 1, { y: -0.01, c: FAB }); if (s > 0) { box(0.045, 0.17, 0.09, { x: 0.105, y: -0.16, bevel: 0.012, c: BLK }); box(0.03, 0.07, 0.04, { x: 0.11, y: -0.06, z: 0.02, rx: 0.3, c: RUB }) } else box(0.04, 0.13, 0.1, { x: -0.105, y: -0.17, bevel: 0.015, c: FAB2 }); cyl(0.097, 0.095, 0.035, 10, { y: -0.2, c: BLK }) })
    B('sh' + S, () => { ico(0.083, 1, { c: FAB }); cyl(0.08, 0.058, 0.36, 10, { y: -0.19, c: FAB }); box(0.125, 0.14, 0.07, { y: 0.0, z: -0.06, bevel: 0.025, c: ARM, metal: 0.12 }); box(0.095, 0.21, 0.04, { y: -0.2, z: -0.06, bevel: 0.015, c: ARM, metal: 0.12 }); box(0.05, 0.014, 0.01, { y: -0.13, z: -0.084, ...N, em: 0.9 }); cyl(0.073, 0.066, 0.12, 10, { y: -0.35, c: RUB }) })
    B('fo' + S, () => { side([[-0.185, -0.075], [-0.19, -0.035], [-0.12, 0.0], [-0.04, 0.045], [0.055, 0.045], [0.075, -0.075]], 0.105, { c: RUB, bevel: 0.014 }); box(0.113, 0.022, 0.285, { y: -0.08, z: -0.055, bevel: 0.006, c: BLK }) })
  }
  }
  // приметы классов: по силуэту видно, кто перед тобой (aVar 3 + номер класса из CLASS_IDS)
  const orange = [0.55, 0.16, 0.015], green = [0.09, 0.2, 0.05], white = [0.55, 0.57, 0.6], hair = [0.16, 0.06, 0.02]
  const kit = (cls, n, fn) => { v = 4 + CLASS_IDS.indexOf(cls); B(n, fn); v = 0 }
  kit('assault', 'chest', () => { box(0.34, 0.09, 0.075, { y: -0.27, z: -0.16, bevel: 0.015, c: BLK }); for (let i = 0; i < 4; i++) box(0.04, 0.085, 0.02, { x: -0.105 + i * 0.07, y: -0.27, z: -0.205, c: [0.3, 0.2, 0.05], metal: 0.5 }); box(0.16, 0.12, 0.13, { x: -0.19, y: -0.18, z: 0.2, bevel: 0.02, c: ARM }) })
  kit('runner', 'head', () => { cyl(0.155, 0.155, 0.035, 14, { y: 0.07, z: 0.012, ...N, em: 0.9 }); box(0.05, 0.03, 0.17, { x: 0.04, y: 0.07, z: 0.2, rx: -0.4, ...N, em: 0.6 }) })
  kit('runner', 'pelvis', () => { for (let i = 0; i < 3; i++) { cyl(0.022, 0.022, 0.13, 8, { x: -0.19 - 0.012 * i, y: -0.02, z: -0.08 + i * 0.07, c: white }); cyl(0.024, 0.024, 0.04, 8, { x: -0.19 - 0.012 * i, y: -0.02, z: -0.08 + i * 0.07, ...N, em: 1.2 }) } })
  kit('medic', 'head', () => { sph(0.09, { y: 0.04, z: 0.15, c: hair }); cyl(0.05, 0.02, 0.27, 8, { y: -0.08, z: 0.2, rx: -0.35, c: hair }); box(0.022, 0.085, 0.01, { y: 0.11, z: -0.147, c: green, em: 1.2 }); box(0.085, 0.022, 0.01, { y: 0.11, z: -0.147, c: green, em: 1.2 }) })
  kit('medic', 'chest', () => { box(0.3, 0.26, 0.11, { y: -0.14, z: 0.29, bevel: 0.03, c: white }); box(0.04, 0.16, 0.012, { y: -0.14, z: 0.352, c: green, em: 1 }); box(0.16, 0.04, 0.012, { y: -0.14, z: 0.352, c: green, em: 1 }) })
  kit('pyro', 'chest', () => { for (const s of [-1, 1]) { cyl(0.085, 0.085, 0.36, 10, { x: s * 0.09, y: -0.11, z: 0.31, c: orange, metal: 0.4 }); sph(0.085, { x: s * 0.09, y: 0.07, z: 0.31, c: orange, metal: 0.4 }) } cyl(0.012, 0.012, 0.3, 6, { x: 0.2, y: -0.24, z: 0.12, rx: 1.4, c: BLK }) })
  kit('pyro', 'head', () => { box(0.15, 0.1, 0.07, { y: -0.05, z: -0.135, bevel: 0.025, c: BLK }); for (const s of [-1, 1]) cyl(0.035, 0.035, 0.07, 9, { axis: 'z', x: s * 0.06, y: -0.075, z: -0.17, c: orange, metal: 0.5 }) })
  kit('scout', 'chest', () => { box(0.24, 0.24, 0.09, { y: -0.08, z: 0.29, bevel: 0.025, c: FAB2 }); cyl(0.008, 0.008, 0.55, 5, { x: -0.09, y: 0.22, z: 0.3, c: BLK }); cyl(0.1, 0.1, 0.012, 14, { axis: 'z', y: -0.08, z: 0.345, ...N, em: 0.7 }); sph(0.03, { x: -0.09, y: 0.5, z: 0.3, ...N, em: 1.4 }) })
  kit('bomber', 'chest', () => { box(0.34, 0.07, 0.34, { y: -0.07, z: 0.34, rx: Math.PI / 2, bevel: 0.02, c: BLK }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(0.07, 0.07, 0.015, 10, { axis: 'z', x: x * 0.17, y: -0.07 + y * 0.17, z: 0.35, c: [0.2, 0.2, 0.22] }); cyl(0.05, 0.05, 0.16, 8, { y: -0.07, z: 0.4, c: orange, em: 0.4 }) })
  kit('bomber', 'head', () => { box(0.25, 0.1, 0.09, { y: 0.02, z: -0.15, bevel: 0.03, c: BLK, metal: 0.5 }); box(0.19, 0.025, 0.012, { y: 0.02, z: -0.2, c: orange, em: 2 }) })
  kit('engineer', 'head', () => { sph(0.158, { y: 0.055, z: 0.012, sy: 0.7, c: [0.6, 0.33, 0.01] }); cyl(0.17, 0.17, 0.016, 16, { y: 0.05, z: 0.012, c: [0.6, 0.33, 0.01] }) })
  kit('engineer', 'chest', () => { box(0.36, 0.3, 0.14, { y: -0.12, z: 0.3, bevel: 0.025, c: [0.22, 0.15, 0.02] }); cyl(0.018, 0.018, 0.42, 6, { x: 0.12, y: 0.04, z: 0.38, rz: 0.5, c: ARM, metal: 0.6 }); box(0.1, 0.05, 0.03, { x: 0.23, y: 0.21, z: 0.38, c: ARM, metal: 0.6 }) })
  kit('shield', 'chest', () => { for (const s of [-1, 1]) box(0.19, 0.09, 0.24, { x: s * 0.26, y: 0.06, bevel: 0.035, c: ARM, metal: 0.4 }); box(0.36, 0.2, 0.08, { y: -0.05, z: -0.17, bevel: 0.025, c: ARM, metal: 0.35 }) })
  kit('shield', 'head', () => { box(0.27, 0.19, 0.04, { y: -0.01, z: -0.16, bevel: 0.015, c: ARM, metal: 0.4 }); box(0.2, 0.022, 0.012, { y: 0.02, z: -0.186, ...N, em: 1.3 }) })
  kit('blade', 'head', () => { cyl(0.1, 0.12, 0.09, 12, { y: -0.1, ...N, em: 0.25 }); box(0.09, 0.028, 0.34, { x: 0.05, y: -0.11, z: 0.24, rx: -0.25, ...N, em: 0.35 }) })
  kit('blade', 'chest', () => { box(0.055, 0.72, 0.035, { y: -0.08, z: 0.265, rz: 0.72, c: BLK }); cyl(0.022, 0.022, 0.2, 8, { x: -0.27, y: 0.23, z: 0.265, rz: 0.72, c: ARM, metal: 0.6 }) })
  const geo = g.build(true); geo.setAttribute('aVar', new THREE.Float32BufferAttribute(var_, 1)); geo.userData = { tris: g.tris() }
  return geo
}

export class Soldiers {
  constructor(scene, rows, q) {
    this.rows = rows
    const data = this.data = new Float32Array(NB * 3 * rows * 4)
    this.tex = new THREE.DataTexture(data, NB * 3, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true
    const base = soldierGeo(), g = this.geo = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k])
    this.tris = base.userData.tris
    this.row = new THREE.InstancedBufferAttribute(new Float32Array(rows), 1); this.skin = new THREE.InstancedBufferAttribute(new Float32Array(rows), 1); this.skin.setUsage(THREE.DynamicDrawUsage); this.col = new THREE.InstancedBufferAttribute(new Float32Array(rows * 4), 4)
    this.row.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('iRow', this.row); g.setAttribute('iCol', this.col); g.setAttribute('iSkin', this.skin); g.instanceCount = 0
    this.mat = material({ skin: true, uniforms: { uBones: { value: this.tex } } })
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; if (q.shNear) this.mesh.layers.enable(1); scene.add(this.mesh)
  }
  begin() { this.n = 0 }
  // team, оттенок, вспышка от попадания, вариант: голова 1..3 плюс 16 * (номер класса + 1)
  add(row, team, tint, flash, variant, skin = 0) { const n = this.n++; this.row.array[n] = row; this.skin.array[n] = skin; this.col.array.set([team, tint, flash, variant], n * 4) }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.row.needsUpdate = this.col.needsUpdate = this.skin.needsUpdate = true; this.tex.needsUpdate = true }
}
