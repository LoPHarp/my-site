// Модели техники: мотоцикл, квадроцикл, багги, БТР, танк, вертолёт, самолёт, пулемётное гнездо. Каждая деталь рисуется пачкой на все машины сразу.
import * as THREE from 'three'
import { Geo } from './geo.js'
import { material, TEAM } from './shaders.js'
import { damp, wrap, clamp } from '../core/math.js'
import { model } from './models.js'
import { CARS as TRAIN, TRACK_X, TRACK_Y } from '../sim/train.js'

const PI = Math.PI
const HULL = [0.105, 0.11, 0.105], HULL2 = [0.07, 0.073, 0.074], DARK = [0.025, 0.026, 0.03], STEEL = [0.2, 0.205, 0.22], RUB = [0.022, 0.021, 0.021], GLASS = [0.02, 0.035, 0.06], SEAT = [0.055, 0.04, 0.03]
const M = { metal: 0.45 }, P = { metal: 0.15 }, N = { c: [1, 1, 1], team: 1 }
const mk = (fn) => { const g = new Geo(); fn(g); return g.build() }

const buggyBody = (g) => {
  // рама и днище
  g.box(1.36, 0.1, 3.1, { y: 0.45, c: DARK, ...M }).side([[-1.95, 0.52], [-1.2, 0.42], [-0.55, 0.42], [-0.55, 0.92], [-0.9, 0.98], [-1.75, 0.78], [-2, 0.66]], 1.02, { bevel: 0.05, c: HULL, ...P })
  g.side([[0.75, 0.45], [1.75, 0.55], [1.85, 0.8], [1.6, 1.02], [0.8, 1.0]], 0.98, { bevel: 0.05, c: HULL, ...P })
  for (const s of [-1, 1]) {
    g.side([[-0.6, 0.45], [0.85, 0.45], [0.8, 0.78], [-0.1, 0.7], [-0.6, 0.84]], 0.07, { x: s * 0.68, bevel: 0.015, c: HULL, ...P }).box(0.02, 0.05, 1.2, { x: s * 0.725, y: 0.58, z: 0.1, ...N, em: 1 })
    // крылья над колёсами
    for (const z of [-1.3, 1.25]) g.push(s * 0.98, 0, z).box(0.38, 0.05, 0.52, { y: 0.93, c: HULL2, ...P }).box(0.38, 0.05, 0.36, { y: 0.84, z: -0.4, rx: 0.55, c: HULL2, ...P }).box(0.38, 0.05, 0.36, { y: 0.84, z: 0.4, rx: -0.55, c: HULL2, ...P }).pop()
    // подвеска
    for (const z of [-1.3, 1.25]) { g.tube([s * 0.45, 0.5, z - 0.12], [s * 0.86, 0.42, z], 0.03, 6, { c: STEEL, ...M }).tube([s * 0.45, 0.5, z + 0.12], [s * 0.86, 0.42, z], 0.03, 6, { c: STEEL, ...M }).tube([s * 0.5, 0.86, z], [s * 0.82, 0.46, z], 0.045, 8, { c: [0.7, 0.32, 0.04], ...P }) }
    // каркас
    const T = { c: DARK, ...M }, r = 0.036
    g.tube([s * 0.62, 0.8, -0.72], [s * 0.56, 1.66, -0.12], r, 7, T).tube([s * 0.56, 1.66, -0.12], [s * 0.56, 1.7, 0.95], r, 7, T).tube([s * 0.56, 1.7, 0.95], [s * 0.5, 0.95, 1.55], r, 7, T).tube([s * 0.62, 0.5, 0.72], [s * 0.56, 1.7, 0.72], r, 7, T).tube([s * 0.62, 0.75, 0.0], [s * 0.6, 1.12, 0.7], r * 0.8, 6, T).tube([s * 0.64, 1.08, -0.5], [s * 0.6, 1.12, 0.7], r * 0.8, 6, T)
    // фары и стопы
    g.cyl(0.11, 0.09, 0.09, 12, { axis: 'z', x: s * 0.36, y: 0.84, z: -1.62, c: DARK, ...M }).cyl(0.085, 0.085, 0.02, 12, { axis: 'z', x: s * 0.36, y: 0.84, z: -1.67, c: [1, 0.9, 0.7], em: 1 }).box(0.16, 0.05, 0.03, { x: s * 0.34, y: 0.86, z: 1.86, c: [1, 0.05, 0.03], em: 1 })
    g.box(0.44, 0.1, 0.5, { x: s * 0.36, y: 0.6, z: 0.18, bevel: 0.03, c: SEAT }).box(0.44, 0.62, 0.1, { x: s * 0.36, y: 0.94, z: 0.47, rx: -0.18, bevel: 0.03, c: SEAT }).box(0.24, 0.16, 0.08, { x: s * 0.36, y: 1.3, z: 0.53, rx: -0.18, bevel: 0.03, c: SEAT })
    g.tube([s * 0.2, 0.8, 1.8], [s * 0.26, 0.98, 2.02], 0.04, 7, { c: STEEL, ...M })
  }
  g.tube([-0.56, 1.66, -0.12], [0.56, 1.66, -0.12], 0.036, 7, { c: DARK, ...M }).tube([-0.56, 1.7, 0.95], [0.56, 1.7, 0.95], 0.036, 7, { c: DARK, ...M }).box(1.06, 0.03, 0.9, { y: 1.72, z: 0.42, c: HULL2, ...P })
  g.box(0.9, 0.05, 0.05, { y: 1.75, z: -0.08, c: DARK }); for (const x of [-0.33, -0.11, 0.11, 0.33]) g.cyl(0.055, 0.045, 0.05, 10, { axis: 'z', x, y: 1.77, z: -0.13, c: [1, 0.92, 0.75], em: 0.9 })
  g.box(1.0, 0.24, 0.3, { y: 0.92, z: -0.58, bevel: 0.05, c: DARK }).box(0.26, 0.1, 0.02, { x: -0.36, y: 0.98, z: -0.42, rx: -0.4, c: [0.2, 0.8, 1], em: 0.6 }).torus(0.17, 0.018, { x: -0.36, y: 0.98, z: -0.28, rx: -0.5, ts: 16, c: DARK }).tube([-0.36, 0.94, -0.45], [-0.36, 0.98, -0.28], 0.02, 6, { c: DARK })
  g.box(0.6, 0.3, 0.5, { y: 1.08, z: 1.25, bevel: 0.04, c: STEEL, ...M }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.cyl(0.035, 0.035, 0.14, 7, { x: s * 0.16, y: 1.27, z: 1.08 + i * 0.12, c: STEEL, ...M })
  g.tube([-0.72, 0.62, -1.92], [0.72, 0.62, -1.92], 0.045, 8, { c: DARK, ...M }).tube([-0.42, 0.95, -1.86], [0.42, 0.95, -1.86], 0.035, 8, { c: DARK, ...M }).tube([-0.42, 0.95, -1.86], [-0.5, 0.62, -1.92], 0.035, 8, { c: DARK, ...M }).tube([0.42, 0.95, -1.86], [0.5, 0.62, -1.92], 0.035, 8, { c: DARK, ...M })
  g.box(0.5, 0.02, 0.5, { y: 0.965, z: -1.18, rx: 0.17, ...N, em: 0.45 }).cyl(0.3, 0.34, 0.08, 14, { y: 1.77, z: 0.55, c: DARK, ...M }).tube([0.5, 1.0, 1.4], [0.54, 2.5, 1.62], 0.008, 4, { c: DARK }).ico(0.025, 0, { x: 0.54, y: 2.5, z: 1.62, ...N, em: 1 })
}
const buggyGun = (g) => { // начало координат: ось пулемёта
  g.cyl(0.05, 0.07, 0.2, 8, { y: -0.12, c: STEEL, ...M }).box(0.17, 0.19, 0.62, { z: -0.02, bevel: 0.02, c: HULL2, ...M }).cyl(0.045, 0.045, 0.55, 10, { axis: 'z', z: -0.58, c: DARK, ...M }).cyl(0.026, 0.026, 0.6, 8, { axis: 'z', z: -1.05, c: STEEL, ...M }).cyl(0.045, 0.045, 0.14, 8, { axis: 'z', z: -1.32, c: DARK, ...M })
  for (let i = 0; i < 6; i++) g.cyl(0.052, 0.052, 0.018, 10, { axis: 'z', z: -0.4 - i * 0.075, c: [0.01, 0.01, 0.01] })
  g.box(0.24, 0.22, 0.3, { x: -0.2, y: -0.02, bevel: 0.02, c: HULL }).box(0.012, 0.03, 0.3, { x: 0.09, y: 0.03, ...N, em: 1 }).box(0.34, 0.34, 0.02, { x: 0.27, y: 0.02, z: -0.26, ry: -0.35, c: HULL2, ...P }).box(0.34, 0.34, 0.02, { x: -0.36, y: 0.02, z: -0.26, ry: 0.35, c: HULL2, ...P })
}
const wheel = (g) => { g.cyl(0.42, 0.42, 0.3, 16, { axis: 'x', c: RUB }); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; g.push(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42, -a).box(0.32, 0.075, 0.05, { x: 0, c: [0.03, 0.028, 0.027] }).pop() } g.cyl(0.25, 0.25, 0.32, 10, { axis: 'x', c: STEEL, ...M }).cyl(0.18, 0.18, 0.33, 10, { axis: 'x', c: DARK }); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; g.push(0, 0, 0, a).box(0.335, 0.05, 0.21, { z: 0.11, c: STEEL, ...M }).pop() } g.cyl(0.05, 0.05, 0.35, 8, { axis: 'x', ...N, em: 0.6 }) }

const tankBody = (g) => {
  g.side([[-3.05, 0.95], [-2.35, 1.42], [2.75, 1.42], [3.0, 1.1], [2.7, 0.5], [-2.4, 0.42]], 2.2, { bevel: 0.05, c: HULL, ...P })
  for (const s of [-1, 1]) {
    // бортовые экраны
    g.side([[-3.0, 1.18], [-2.75, 1.36], [2.85, 1.36], [3.0, 1.18], [2.95, 0.78], [2.2, 0.66], [-2.2, 0.66], [-2.95, 0.8]], 0.08, { x: s * 1.72, bevel: 0.015, c: HULL2, ...P }).box(0.72, 0.05, 5.7, { x: s * 1.38, y: 1.38, c: HULL, ...P })
    for (let i = 0; i < 5; i++) g.box(0.03, 0.42, 0.96, { x: s * 1.775, y: 1.0, z: -2.1 + i * 1.05, bevel: 0.01, c: i & 1 ? HULL : HULL2, ...P })
    g.box(0.02, 0.05, 4.6, { x: s * 1.795, y: 1.24, ...N, em: 1 })
    for (let i = 0; i < 6; i++) g.cyl(0.34, 0.34, 0.42, 14, { axis: 'x', x: s * 1.38, y: 0.42, z: -1.95 + i * 0.78, c: HULL2, ...P }).cyl(0.16, 0.16, 0.46, 10, { axis: 'x', x: s * 1.38, y: 0.42, z: -1.95 + i * 0.78, c: DARK, ...M })
    g.cyl(0.3, 0.3, 0.44, 12, { axis: 'x', x: s * 1.38, y: 0.72, z: -2.62, c: STEEL, ...M }).cyl(0.3, 0.3, 0.44, 12, { axis: 'x', x: s * 1.38, y: 0.72, z: 2.6, c: STEEL, ...M })
    g.box(0.3, 0.14, 0.1, { x: s * 0.86, y: 1.2, z: -2.78, rx: 0.6, c: DARK, ...M }).box(0.24, 0.08, 0.05, { x: s * 0.86, y: 1.22, z: -2.84, rx: 0.6, c: [1, 0.92, 0.75], em: 1 }).box(0.3, 0.08, 0.04, { x: s * 0.9, y: 1.22, z: 2.94, c: [1, 0.05, 0.03], em: 0.9 })
    g.box(0.5, 0.26, 0.9, { x: s * 1.38, y: 1.54, z: 2.1, bevel: 0.04, c: HULL2, ...P })
  }
  for (let i = 0; i < 7; i++) g.box(1.7, 0.05, 0.1, { y: 1.45, z: 1.55 + i * 0.17, c: DARK, ...M }); for (let i = 0; i < 9; i++) g.box(0.44, 0.26, 0.09, { x: -0.96 + (i % 5) * 0.48, y: 1.02 + ((i / 5) | 0) * 0.26, z: -2.83 + ((i / 5) | 0) * 0.33, rx: -0.95, bevel: 0.015, c: HULL2, ...P })
  g.cyl(1.05, 1.1, 0.1, 22, { y: 1.44, z: 0.2, c: DARK, ...M }).cyl(0.13, 0.13, 0.5, 10, { axis: 'z', x: 0.7, y: 1.2, z: 3.02, c: DARK, ...M }).cyl(0.13, 0.13, 0.5, 10, { axis: 'z', x: -0.7, y: 1.2, z: 3.02, c: DARK, ...M })
}
const tankTurret = (g) => { // начало: ось башни на высоте пушки
  g.side([[-1.45, -0.28], [-1.72, -0.05], [-1.3, 0.26], [0.95, 0.36], [1.75, 0.3], [1.85, -0.1], [1.4, -0.42], [-0.9, -0.46]], 1.5, { bevel: 0.08, c: HULL, ...P })
  for (const s of [-1, 1]) {
    g.push(s * 0.78, 0, 0).side([[-1.25, -0.24], [-1.45, -0.04], [-1.05, 0.2], [0.9, 0.28], [1.5, 0.22], [1.5, -0.1], [1.15, -0.38], [-0.75, -0.4]], 0.44, { bevel: 0.1, c: HULL2, ...P }).pop()
    for (let i = 0; i < 4; i++) g.push(s * 1.03, 0.06 + (i & 1) * 0.13, 0.2 + (i >> 1) * 0.2, 0.35, -s * 0.9).cyl(0.05, 0.05, 0.24, 8, { axis: 'z', c: DARK, ...M }).pop()
    g.box(0.02, 0.05, 1.5, { x: s * 1.02, y: -0.08, z: -0.1, ...N, em: 1 })
  }
  g.box(1.5, 0.3, 0.55, { y: 0.02, z: 1.95, bevel: 0.05, c: HULL2, ...P }); for (let i = -3; i <= 3; i++) g.box(0.04, 0.34, 0.56, { x: i * 0.21, y: 0.02, z: 1.97, c: DARK, ...M })
  g.cyl(0.36, 0.4, 0.16, 14, { x: 0.42, y: 0.4, z: 0.35, c: HULL2, ...P }).cyl(0.3, 0.3, 0.05, 14, { x: 0.42, y: 0.5, z: 0.35, c: DARK, ...M }).box(0.32, 0.26, 0.3, { x: -0.45, y: 0.46, z: -0.4, bevel: 0.03, c: HULL2, ...P }).box(0.24, 0.14, 0.02, { x: -0.45, y: 0.48, z: -0.56, c: [0.15, 0.7, 1], em: 0.9 })
  g.box(0.95, 0.02, 0.75, { x: 0, y: 0.375, z: 1.12, rx: 0.045, ...N, em: 0.4 }).tube([-0.62, 0.3, 1.5], [-0.74, 2.05, 1.85], 0.012, 5, { c: DARK }).ico(0.035, 0, { x: -0.74, y: 2.05, z: 1.85, ...N, em: 1 }).tube([0.62, 0.3, 1.5], [0.7, 1.6, 1.75], 0.01, 5, { c: DARK })
}
const tankGun = (g) => { // начало: цапфа
  g.box(0.62, 0.46, 0.5, { z: -1.45, bevel: 0.08, c: HULL2, ...P }).cyl(0.1, 0.12, 2.5, 14, { axis: 'z', z: -2.8, c: HULL, ...M }).cyl(0.155, 0.155, 0.5, 14, { axis: 'z', z: -2.75, c: HULL2, ...M }).cyl(0.13, 0.13, 0.06, 14, { axis: 'z', z: -2.2, ...N, em: 0.8 }).box(0.32, 0.22, 0.42, { z: -4.02, bevel: 0.04, c: DARK, ...M }).box(0.34, 0.1, 0.1, { z: -3.94, c: [0.005, 0.005, 0.005] }).box(0.34, 0.1, 0.1, { z: -4.12, c: [0.005, 0.005, 0.005] }).cyl(0.035, 0.035, 0.7, 8, { axis: 'z', x: 0.24, y: 0.12, z: -1.9, c: DARK, ...M })
}
const cleat = (g) => { g.box(0.5, 0.05, 0.15, { c: [0.1, 0.095, 0.088], metal: 0.4 }).box(0.42, 0.05, 0.06, { y: 0.04, c: [0.2, 0.19, 0.17], metal: 0.5 }) }

// Танки из готовых моделей (смотрят в -x). Делятся на корпус, башню и ствол, перекрашиваются под наши цвета.
const PAINT = { Main: [0.12, 0.135, 0.09], Main_Light: [0.2, 0.215, 0.15], Main_Dark: HULL2, Main_Details: DARK, Wheels: RUB }
// супертанк из аирдропа: чёрный с золотом и крупнее обычных
const SUPER_PAINT = { Main: [0.4, 0.25, 0.025], Main_Light: [0.5, 0.32, 0.03], Main_Dark: [0.018, 0.018, 0.024], Main_Details: [0.055, 0.05, 0.05], Wheels: [0.02, 0.02, 0.022] }
const loop = (pts) => { const segs = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return { a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) } }); return { segs, len: segs.reduce((s, q) => s + q.L, 0) } }
function tankModel(name, paint = PAINT, big = 1) {
  const m = model(name), [w, , l] = m.size
  // model() центрует по x и z: возвращаем исходные координаты
  const dx = m.at[0] + w / 2, dy = m.at[1], dz = m.at[2] + l / 2
  const S = new THREE.Matrix4().makeScale(0.37 * big, 0.45 * big, 0.43 * big).multiply(new THREE.Matrix4().makeRotationY(-PI / 2)).multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz))
  const part = (re) => m.parts.filter((p) => re.test(p.node))
  const box = (parts) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(v.fromArray(p.pos, i).applyMatrix4(S)); return b }
  const turret = part(/Turret/), gun = part(/Gun/), tb = box(turret), gb = box(gun)
  const pivot = [(gb.min.y + gb.max.y) / 2, Math.min(0.5, (tb.min.z + tb.max.z) / 2)]
  const T = new THREE.Matrix4().makeTranslation(0, -pivot[0], -pivot[1]).multiply(S), o = { paint: (mat) => paint[mat], metal: 0.2 }
  const tracks = part(/Track/).map((p) => {
    const b = box([p]), h = b.max.y - b.min.y, y0 = b.min.y + 0.02, y1 = b.max.y + 0.02, z0 = b.min.z - 0.02, z1 = b.max.z + 0.02
    return { x: (b.min.x + b.max.x) / 2, w: b.max.x - b.min.x + 0.04, ...loop([[z0 + h * 0.55, y0], [z1 - h * 0.55, y0], [z1, y0 + h * 0.6], [z1 - h * 0.3, y1], [z0 + h * 0.3, y1], [z0, y0 + h * 0.6]]) }
  })
  return {
    pivot, tracks,
    body: (g) => {
      g.raw(part(/body|Track/), S, o)
      for (const s of [-1, 1]) g.box(0.04, 0.06, 3.8 * big, { x: s * 1.9 * big, y: 1.12 * big, ...N, em: 1 })
    },
    turret: (g) => {
      g.raw(turret, T, o)
      const y = tb.max.y - pivot[0], z = (tb.min.z + tb.max.z) / 2 - pivot[1]
      g.box(0.7, 0.04, 0.5, { y: y - 0.02, z: z + 0.3, ...N, em: 0.5 }).tube([-0.5, y - 0.3, z + 0.9], [-0.62, y + 1.3, z + 1.2], 0.012, 5, { c: DARK }).ico(0.04, 0, { x: -0.62, y: y + 1.3, z: z + 1.2, ...N, em: 1 })
    },
    gun: (g) => { g.raw(gun, T, o); g.cyl(0.17, 0.17, 0.1, 12, { axis: 'z', z: (gb.min.z - pivot[1]) * 0.55, ...N, em: 0.8 }) },
  }
}

// Две машины вместо багги на сильных устройствах: колёса у них свои, пулемёт прежний на стойке
const CAR_PAINT = [[/khaki|paint|seat/, [0.13, 0.15, 0.08]], [/rubber/, RUB], [/black|untransp|frame/, DARK], [/clear metal/, STEEL], [/glass|mirror|GLASS/i, GLASS], [/white|yellow|head/, [1, 0.9, 0.7]], [/red|orange/, [0.8, 0.08, 0.03]], [/leather/, SEAT]]
const paintCar = (mat) => CAR_PAINT.find(([re]) => re.test(mat))?.[1] || HULL2
function carModel(name, k, turn = 0) {
  const m = model(name), [w, , l] = m.size
  const S = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeTranslation(m.at[0] + w / 2, m.at[1], m.at[2] + l / 2))
  const isWheel = (p) => /wheel/i.test(p.node) && !/steer_/i.test(p.node)
  const body = m.parts.filter((p) => !isWheel(p)), wheels = m.parts.filter(isWheel)
  const box = (parts) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(v.fromArray(p.pos, i).applyMatrix4(S)); return b }
  // центры четырёх колёс по именам частей
  const names = [...new Set(wheels.map((p) => p.node))], hubs = names.map((n) => ({ n, c: box(wheels.filter((p) => p.node === n)).getCenter(new THREE.Vector3()) }))
  const one = box(wheels.filter((p) => p.node === names[0])), r = (one.max.y - one.min.y) / 2, h0 = hubs[0]
  // середина между осями встаёт в начало координат
  const mx = hubs.reduce((s, h) => s + h.c.x, 0) / 4, mz = hubs.reduce((s, h) => s + h.c.z, 0) / 4
  const T = new THREE.Matrix4().makeTranslation(-mx, 0, -mz).multiply(S)
  const W = new THREE.Matrix4().makeTranslation(-h0.c.x, -h0.c.y, -h0.c.z).multiply(S)
  const o = { paint: paintCar, metal: 0.2, em: { 'soviet military vehicle glow yellow': 0.8, 'GAZ 67 white light': 0.8 } }
  return {
    r, hubs: hubs.map((h) => ({ x: h.c.x - mx, y: h.c.y, z: h.c.z - mz })),
    body: (g) => {
      g.raw(body, T, o)
      g.tube([0, 0.7, 0.55], [0, 1.85, 0.55], 0.06, 8, { c: DARK, ...M })
      const b = box(body)
      for (const s of [-1, 1]) g.box(0.03, 0.05, 1.6, { x: s * Math.min(1.02, b.max.x - mx), y: 0.82, ...N, em: 1 })
    },
    wheel: (g) => g.raw(wheels.filter((p) => p.node === h0.n), W, o),
  }
}
// биплан: нос смотрит в -x
function planeModel() {
  const m = model('biplane'), [w, , l] = m.size, k = 0.52
  const S = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeRotationY(-PI / 2)).multiply(new THREE.Matrix4().makeTranslation(m.at[0] + w / 2, m.at[1], m.at[2] + l / 2))
  const box = (parts) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(v.fromArray(p.pos, i).applyMatrix4(S)); return b }
  const isProp = (p) => p.node === 'Prop', body = m.parts.filter((p) => !isProp(p)), blades = m.parts.filter(isProp)
  const all = box(body), hub = box(blades).getCenter(new THREE.Vector3()), cz = (all.min.z + all.max.z) / 2
  const T = new THREE.Matrix4().makeTranslation(0, -all.min.y, -cz).multiply(S)
  const P0 = new THREE.Matrix4().makeTranslation(-hub.x, -hub.y, -hub.z).multiply(S)
  // зелёный верх, светлый низ; приглушаем под остальную палитру
  const o = { paint: (mat, c) => (c[2] > c[1] * 0.8 && c[1] > 0.3 ? [0.22, 0.27, 0.3] : [c[0] * 0.6 + 0.02, c[1] * 0.45 + 0.02, c[2] * 0.6 + 0.015]), metal: 0.2 }
  return {
    hub: [0, hub.y - all.min.y, hub.z - cz],
    body: (g) => { g.raw(body, T, o); for (const s of [-1, 1]) g.box(1.2, 0.03, 0.2, { x: s * 3.4, y: all.max.y - all.min.y - 0.72, z: -0.6, ...N, em: 0.9 }) },
    prop: (g) => g.raw(blades, P0, { paint: () => DARK, metal: 0.5 }),
  }
}

const heliBody = (g) => {
  g.side([[-3.35, 0.95], [-3.1, 0.6], [-2.2, 0.42], [1.4, 0.42], [2.3, 0.85], [2.3, 1.75], [1.5, 2.12], [-0.9, 2.12], [-1.7, 1.9], [-2.7, 1.35]], 1.35, { bevel: 0.2, c: HULL, ...P })
  // кабина
  g.side([[-3.05, 1.12], [-1.72, 0.98], [-1.15, 1.05], [-1.0, 1.92], [-1.68, 1.96], [-2.55, 1.45]], 1.2, { bevel: 0.12, c: GLASS, metal: 1 })
  for (const s of [-1, 1]) g.tube([s * 0.6, 1.1, -1.1], [s * 0.56, 1.95, -1.05], 0.03, 6, { c: DARK }).tube([s * 0.62, 1.1, -2.05], [s * 0.52, 1.78, -2.05], 0.028, 6, { c: DARK })
  g.tube([0, 1.1, -3.12], [0, 2.02, -1.6], 0.028, 6, { c: DARK })
  // хвост
  g.side([[2.1, 1.05], [2.1, 1.72], [6.2, 1.85], [6.2, 1.5]], 0.42, { bevel: 0.1, c: HULL, ...P }).side([[5.5, 1.75], [6.1, 3.05], [6.6, 3.05], [6.45, 1.55]], 0.1, { bevel: 0.03, c: HULL2, ...P }).box(2.1, 0.06, 0.5, { y: 1.75, z: 5.4, bevel: 0.02, c: HULL2, ...P }); for (const s of [-1, 1]) g.box(0.05, 0.5, 0.42, { x: s * 1.05, y: 1.82, z: 5.45, c: HULL2, ...P }).box(0.02, 0.05, 2.9, { x: s * 0.24, y: 1.62, z: 3.9, rx: -0.03, ...N, em: 1 })
  g.box(0.02, 0.8, 0.05, { x: 0.075, y: 2.4, z: 6.05, rx: 0.42, ...N, em: 1 }).box(0.02, 0.8, 0.05, { x: -0.075, y: 2.4, z: 6.05, rx: 0.42, ...N, em: 1 })
  // двигатели и втулка
  for (const s of [-1, 1]) { g.cyl(0.24, 0.28, 1.7, 12, { axis: 'z', x: s * 0.44, y: 2.18, z: 0.55, c: HULL2, ...P }).cyl(0.2, 0.2, 0.06, 12, { axis: 'z', x: s * 0.44, y: 2.18, z: -0.3, c: [0.004, 0.004, 0.004] }).cyl(0.17, 0.2, 0.2, 12, { axis: 'z', x: s * 0.44, y: 2.18, z: 1.45, c: [1, 0.35, 0.08], em: 0.35 })
    // крылья с подвеской
    g.box(1.1, 0.09, 0.62, { x: s * 1.1, y: 1.05, z: -0.35, rz: -s * 0.1, bevel: 0.03, c: HULL2, ...P }).cyl(0.2, 0.2, 1.15, 12, { axis: 'z', x: s * 1.4, y: 0.82, z: -0.45, c: DARK, ...M }).cyl(0.14, 0.2, 0.12, 12, { axis: 'z', x: s * 1.4, y: 0.82, z: -1.08, c: HULL2, ...M }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; g.cyl(0.045, 0.045, 0.02, 7, { axis: 'z', x: s * 1.4 + Math.cos(a) * 0.09, y: 0.82 + Math.sin(a) * 0.09, z: -1.15, c: [1, 0.25, 0.08], em: 0.4 }) }
    g.box(0.16, 0.2, 0.7, { x: s * 0.95, y: 0.66, z: -0.55, bevel: 0.03, c: DARK, ...M }).cyl(0.03, 0.03, 0.75, 8, { axis: 'z', x: s * 0.95, y: 0.6, z: -1.2, c: STEEL, ...M })
    // полозья
    g.tube([s * 1.0, 0.08, -1.9], [s * 1.0, 0.08, 1.5], 0.05, 7, { c: DARK, ...M }).tube([s * 1.0, 0.08, -1.9], [s * 0.98, 0.24, -2.25], 0.05, 7, { c: DARK, ...M }).tube([s * 0.5, 0.5, -1.1], [s * 1.0, 0.08, -1.2], 0.04, 6, { c: STEEL, ...M }).tube([s * 0.5, 0.5, 0.9], [s * 1.0, 0.08, 1.0], 0.04, 6, { c: STEEL, ...M })
    g.box(0.02, 0.06, 2.3, { x: s * 0.79, y: 0.78, z: 0.35, ...N, em: 1 }).box(0.03, 0.75, 1.0, { x: s * 0.785, y: 1.35, z: 0.2, bevel: 0.01, c: HULL2, ...P }).box(0.012, 0.32, 0.6, { x: s * 0.805, y: 1.52, z: 0.2, c: GLASS, metal: 1 }) }
  g.cyl(0.1, 0.16, 0.6, 10, { y: 2.45, z: 0.1, c: STEEL, ...M }).cyl(0.26, 0.26, 0.12, 12, { y: 2.72, z: 0.1, c: DARK, ...M }).ico(0.16, 1, { y: 0.52, z: -2.75, c: DARK, metal: 0.6 }).cyl(0.07, 0.07, 0.06, 10, { axis: 'z', y: 0.5, z: -2.9, c: [1, 0.15, 0.05], em: 1 }).box(0.14, 0.05, 0.1, { y: 0.4, z: -1.6, c: [1, 0.95, 0.8], em: 1 }).ico(0.05, 0, { y: 3.1, z: 6.35, c: [1, 0.06, 0.03], em: 1 })
}
const rotor = (g) => { g.cyl(0.2, 0.24, 0.14, 10, { c: DARK, ...M }); for (let i = 0; i < 4; i++) g.push(0, 0.03, 0, 0, (i * PI) / 2).box(0.07, 0.06, 0.7, { z: -0.45, c: STEEL, ...M }).box(0.32, 0.03, 4.3, { x: 0.03, z: -2.85, rz: 0.09, c: DARK, ...P }).box(0.33, 0.034, 0.2, { x: 0.03, z: -4.92, rz: 0.09, ...N, em: 1 }).pop() }
const tailRotor = (g) => { g.cyl(0.07, 0.07, 0.16, 8, { axis: 'x', c: STEEL, ...M }); for (let i = 0; i < 4; i++) g.push(0, 0, 0, (i * PI) / 2).box(0.02, 0.78, 0.13, { y: 0.42, c: DARK, ...P }).pop() }

// колесо произвольного размера: шина, обод, спицы
const tyre = (r, w, spokes = 5) => (g) => { g.cyl(r, r, w, 16, { axis: 'x', c: RUB }); for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; g.push(0, Math.sin(a) * r, Math.cos(a) * r, -a).box(w * 1.04, r * 0.16, r * 0.11, { c: [0.03, 0.028, 0.027] }).pop() } g.cyl(r * 0.6, r * 0.6, w * 1.06, 10, { axis: 'x', c: STEEL, ...M }).cyl(r * 0.45, r * 0.45, w * 1.09, 10, { axis: 'x', c: DARK }); for (let i = 0; i < spokes; i++) g.push(0, 0, 0, (i / spokes) * PI * 2).box(w * 1.12, r * 0.12, r * 0.5, { z: r * 0.27, c: STEEL, ...M }).pop(); g.cyl(r * 0.13, r * 0.13, w * 1.16, 8, { axis: 'x', ...N, em: 0.6 }) }
const motoBody = (g) => {
  g.side([[-0.42, 0.62], [-0.3, 1.0], [0.05, 1.02], [0.28, 0.86], [0.2, 0.62]], 0.34, { bevel: 0.09, c: HULL, ...P }).box(0.3, 0.12, 0.72, { y: 0.86, z: 0.48, bevel: 0.05, c: SEAT }).side([[0.55, 0.78], [1.12, 0.92], [1.14, 1.04], [0.6, 0.9]], 0.24, { bevel: 0.05, c: HULL2, ...P })
  g.box(0.26, 0.3, 0.5, { y: 0.48, z: 0.02, bevel: 0.06, c: STEEL, ...M }); for (let i = 0; i < 4; i++) g.box(0.32, 0.025, 0.36, { y: 0.4 + i * 0.07, z: 0.02, c: DARK, ...M })
  for (const s of [-1, 1]) {
    g.tube([s * 0.13, 0.36, -0.75], [s * 0.11, 1.08, -0.46], 0.035, 8, { c: STEEL, ...M }).tube([s * 0.11, 0.42, 0.75], [s * 0.1, 0.58, 0.14], 0.04, 7, { c: DARK, ...M }).tube([s * 0.12, 0.42, 0.75], [s * 0.1, 0.84, 0.5], 0.03, 7, { c: [0.7, 0.32, 0.04], ...P })
    g.tube([s * 0.04, 1.14, -0.46], [s * 0.4, 1.12, -0.34], 0.022, 7, { c: DARK, ...M }).cyl(0.034, 0.034, 0.12, 8, { axis: 'x', x: s * 0.42, y: 1.12, z: -0.34, c: [0.03, 0.03, 0.03] })
    g.box(0.02, 0.06, 0.5, { x: s * 0.175, y: 0.87, z: -0.12, ...N, em: 1 })
  }
  g.tube([0.17, 0.38, 0.2], [0.2, 0.5, 1.12], 0.055, 8, { c: STEEL, ...M }).box(0.22, 0.18, 0.14, { y: 1.04, z: -0.55, bevel: 0.05, c: HULL2, ...P }).box(0.16, 0.09, 0.02, { y: 1.05, z: -0.63, c: [1, 0.92, 0.75], em: 1 }).box(0.1, 0.05, 0.03, { y: 0.99, z: 1.15, c: [1, 0.05, 0.03], em: 1 })
  g.box(0.22, 0.04, 0.36, { y: 0.76, z: -0.75, rx: 0.1, c: HULL2, ...P }).box(0.2, 0.04, 0.34, { y: 0.78, z: 0.82, rx: -0.25, c: HULL2, ...P })
}
const quadBody = (g) => {
  g.box(0.7, 0.26, 1.7, { y: 0.55, bevel: 0.08, c: DARK, ...M }).side([[-0.62, 0.66], [-0.45, 1.0], [0.0, 1.04], [0.15, 0.86], [0.9, 0.9], [0.95, 0.68]], 0.62, { bevel: 0.1, c: HULL, ...P }).box(0.38, 0.12, 0.72, { y: 0.96, z: 0.42, bevel: 0.05, c: SEAT })
  for (const s of [-1, 1]) {
    for (const z of [-0.72, 0.72]) g.push(s * 0.6, 0, z).box(0.36, 0.06, 0.52, { y: 0.84, bevel: 0.02, c: HULL, ...P }).box(0.36, 0.05, 0.3, { y: 0.75, z: -0.37, rx: 0.6, c: HULL2, ...P }).box(0.36, 0.05, 0.3, { y: 0.75, z: 0.37, rx: -0.6, c: HULL2, ...P }).box(0.02, 0.05, 0.4, { x: s * 0.19, y: 0.84, ...N, em: 1 }).pop()
    for (const z of [-0.72, 0.72]) g.tube([s * 0.3, 0.5, z], [s * 0.6, 0.38, z], 0.035, 6, { c: STEEL, ...M })
    g.tube([s * 0.04, 1.2, -0.42], [s * 0.42, 1.2, -0.32], 0.024, 7, { c: DARK, ...M }).cyl(0.036, 0.036, 0.13, 8, { axis: 'x', x: s * 0.44, y: 1.2, z: -0.32, c: [0.03, 0.03, 0.03] })
    g.box(0.14, 0.09, 0.03, { x: s * 0.2, y: 0.82, z: -1.06, c: [1, 0.92, 0.75], em: 1 }).box(0.12, 0.06, 0.03, { x: s * 0.22, y: 0.82, z: 1.02, c: [1, 0.05, 0.03], em: 1 })
  }
  g.tube([0, 0.9, -0.46], [0, 1.2, -0.42], 0.035, 7, { c: DARK, ...M }).box(0.22, 0.08, 0.06, { y: 1.17, z: -0.47, rx: -0.5, c: [0.2, 0.8, 1], em: 0.6 })
  for (const z of [-0.98, 1.0]) { g.tube([-0.36, 0.9, z], [0.36, 0.9, z], 0.025, 6, { c: STEEL, ...M }); for (const x of [-0.3, 0, 0.3]) g.tube([x, 0.9, z], [x, 0.9, z * 0.68], 0.018, 5, { c: STEEL, ...M }) }
  g.tube([0.3, 0.56, 0.7], [0.36, 0.66, 1.12], 0.055, 8, { c: STEEL, ...M })
}
const apcBody = (g) => {
  g.side([[-3.2, 1.05], [-2.45, 1.95], [2.75, 2.0], [3.15, 1.6], [3.0, 0.75], [-2.35, 0.62]], 2.5, { bevel: 0.1, c: HULL, ...P })
  for (const s of [-1, 1]) {
    g.side([[-2.55, 1.0], [-2.2, 1.45], [2.95, 1.45], [2.95, 1.05]], 0.16, { x: s * 1.3, bevel: 0.03, c: HULL2, ...P }).box(0.02, 0.06, 4.6, { x: s * 1.265, y: 1.72, z: 0.1, ...N, em: 1 })
    for (const z of [-1.3, 0.1, 1.5]) g.box(0.04, 0.16, 0.42, { x: s * 1.26, y: 1.62, z, c: [0.02, 0.05, 0.08], metal: 1 })
    g.box(0.04, 0.95, 0.75, { x: s * 1.265, y: 1.35, z: 0.75, bevel: 0.01, c: HULL2, ...P }).box(0.32, 0.14, 0.1, { x: s * 0.9, y: 1.28, z: -3.02, rx: 0.5, c: [1, 0.92, 0.75], em: 0.9 }).box(0.3, 0.09, 0.04, { x: s * 0.95, y: 1.5, z: 3.17, c: [1, 0.05, 0.03], em: 0.9 })
    g.tube([s * 1.0, 1.98, 2.3], [s * 1.08, 3.0, 2.7], 0.012, 4, { c: DARK })
  }
  g.box(1.5, 0.3, 0.06, { y: 1.68, z: -2.7, rx: -0.72, c: [0.02, 0.05, 0.08], metal: 1 }).box(0.9, 0.95, 0.06, { y: 1.25, z: 3.12, c: HULL2, ...P }).cyl(0.82, 0.9, 0.14, 18, { y: 2.06, z: -0.3, c: DARK, ...M })
  for (const x of [-0.6, 0.6]) g.box(0.7, 0.08, 0.7, { x, y: 2.04, z: 1.5, bevel: 0.03, c: HULL2, ...P })
}
const apcTurret = (g) => { // начало: ось башни на высоте пушки
  g.side([[-0.9, -0.3], [-0.95, 0.02], [-0.55, 0.26], [0.7, 0.28], [0.9, -0.05], [0.75, -0.34]], 1.3, { bevel: 0.12, c: HULL, ...P })
  for (const s of [-1, 1]) g.box(0.02, 0.06, 0.95, { x: s * 0.66, y: -0.05, ...N, em: 1 })
  g.box(0.3, 0.22, 0.36, { x: -0.3, y: 0.36, z: 0.1, bevel: 0.03, c: HULL2, ...P }).box(0.22, 0.11, 0.02, { x: -0.3, y: 0.38, z: -0.09, c: [0.15, 0.7, 1], em: 0.9 }).cyl(0.3, 0.3, 0.05, 14, { x: 0.3, y: 0.3, z: 0.25, c: DARK, ...M })
}
const apcGun = (g) => { g.box(0.36, 0.28, 0.5, { z: -0.75, bevel: 0.05, c: HULL2, ...P }).cyl(0.075, 0.085, 1.5, 10, { axis: 'z', z: -1.65, c: DARK, ...M }).cyl(0.1, 0.1, 0.24, 10, { axis: 'z', z: -2.35, c: HULL2, ...M }).cyl(0.11, 0.11, 0.05, 10, { axis: 'z', z: -1.2, ...N, em: 0.8 }).cyl(0.035, 0.035, 0.9, 7, { axis: 'z', x: 0.28, z: -1.15, c: DARK, ...M }) }
const planeBody = (g) => {
  g.side([[-2.9, 0.85], [-2.75, 1.5], [-1.5, 1.68], [1.2, 1.62], [3.2, 1.45], [3.2, 1.18], [0.8, 0.72], [-2.2, 0.66]], 0.92, { bevel: 0.24, c: HULL, ...P })
  g.side([[-1.35, 1.6], [-0.85, 2.04], [0.0, 2.05], [0.7, 1.6]], 0.56, { bevel: 0.14, c: GLASS, metal: 1 })
  g.cyl(0.44, 0.48, 0.34, 16, { axis: 'z', y: 1.1, z: -2.86, c: HULL2, ...M }).cyl(0.45, 0.45, 0.05, 16, { axis: 'z', y: 1.1, z: -3.03, ...N, em: 0.9 })
  for (const s of [-1, 1]) {
    // крылья со стреловидностью
    g.box(3.7, 0.12, 1.15, { x: s * 2.15, y: 1.0, z: -0.25, ry: -s * 0.1, rz: s * 0.04, bevel: 0.04, c: HULL, ...P }).box(0.9, 0.125, 1.0, { x: s * 3.55, y: 1.06, z: -0.11, ry: -s * 0.1, rz: s * 0.04, ...N, em: 0.45 }).box(0.14, 0.34, 0.9, { x: s * 4.02, y: 1.16, z: -0.02, rz: -s * 0.1, bevel: 0.03, c: HULL2, ...P }).ico(0.05, 0, { x: s * 4.05, y: 1.34, z: -0.3, ...N, em: 1 })
    g.cyl(0.05, 0.05, 0.9, 8, { axis: 'z', x: s * 1.9, y: 1.02, z: -1.05, c: DARK, ...M }).cyl(0.14, 0.14, 0.9, 10, { axis: 'z', x: s * 1.3, y: 0.8, z: -0.3, c: DARK, ...M }).cyl(0.06, 0.14, 0.2, 10, { axis: 'z', x: s * 1.3, y: 0.8, z: -0.85, c: [1, 0.25, 0.08], em: 0.4 })
    g.box(1.5, 0.08, 0.66, { x: s * 0.95, y: 1.4, z: 2.9, ry: -s * 0.16, bevel: 0.03, c: HULL2, ...P })
    g.tube([s * 0.4, 0.85, -0.9], [s * 0.95, 0.3, -1.0], 0.05, 7, { c: STEEL, ...M }).cyl(0.3, 0.3, 0.18, 12, { axis: 'x', x: s * 0.98, y: 0.3, z: -1.0, c: RUB }).cyl(0.12, 0.12, 0.2, 8, { axis: 'x', x: s * 0.98, y: 0.3, z: -1.0, c: STEEL, ...M })
    g.box(0.02, 0.07, 3.4, { x: s * 0.47, y: 1.2, z: 0.2, ...N, em: 1 })
  }
  g.side([[2.3, 1.5], [3.0, 2.65], [3.45, 2.65], [3.3, 1.4]], 0.1, { bevel: 0.03, c: HULL2, ...P }).box(0.11, 0.28, 0.3, { y: 2.45, z: 3.15, ...N, em: 0.8 })
  g.tube([0, 0.9, 2.5], [0, 0.35, 2.75], 0.04, 6, { c: STEEL, ...M }).cyl(0.16, 0.16, 0.1, 10, { axis: 'x', y: 0.26, z: 2.78, c: RUB })
}
const prop = (g) => { g.cone(0.22, 0.45, 10, { z: -0.2, rx: -PI / 2, c: STEEL, ...M }); for (let i = 0; i < 3; i++) g.push(0, 0, 0, 0, 0, (i * PI * 2) / 3).box(0.2, 1.35, 0.04, { y: 0.72, ry: 0.35, c: DARK, ...P }).box(0.21, 0.2, 0.045, { y: 1.32, ry: 0.35, ...N, em: 0.9 }).pop() }
const nestBase = (g) => {
  const c = [0.42, 0.34, 0.22]
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) { const a = -2.1 + (i + (row & 1) * 0.5) * 0.49; if (a > 2.1) continue; g.add(new THREE.SphereGeometry(0.3, 7, 5), { x: Math.sin(a) * 1.3, y: 0.13 + row * 0.22, z: -Math.cos(a) * 1.3, ry: -a, sx: 1.05, sy: 0.5, sz: 0.68, c: c.map((v) => v * (0.9 + ((i * 7 + row) % 4) * 0.06)) }) }
  g.box(0.5, 0.3, 0.36, { x: 0.8, y: 0.15, z: 0.35, bevel: 0.03, c: [0.17, 0.19, 0.14] }).box(0.52, 0.04, 0.1, { x: 0.8, y: 0.3, z: 0.35, c: [1, 0.86, 0.35], em: 0.8 })
  for (let i = 0; i < 3; i++) { const a = i * 2.09; g.tube([0, 0.72, 0], [Math.sin(a) * 0.45, 0.02, Math.cos(a) * 0.45], 0.035, 6, { c: DARK, ...M }) }
  g.cyl(0.06, 0.08, 0.4, 8, { y: 0.86, c: STEEL, ...M }).box(0.44, 0.5, 0.4, { y: 0.25, z: 1.0, bevel: 0.03, c: [0.36, 0.26, 0.15] })
}
const boatBody = (g) => { g.model(model('boat'), { h: 1.3, y: -0.35, grad: 0.3, yaw: Math.PI }); g.box(0.5, 0.9, 0.5, { y: 0.55, z: -0.9, c: [0.12, 0.13, 0.15], metal: 0.4 }); g.box(1.5, 0.08, 0.08, { y: 0.75, z: 1.9, c: [1, 1, 1], em: 1.6, team: 1 }) }
const nestGun = (g) => { // начало: цапфа
  g.box(0.2, 0.2, 0.66, { z: -0.05, bevel: 0.025, c: HULL2, ...M }).cyl(0.06, 0.06, 0.6, 10, { axis: 'z', z: -0.66, c: DARK, ...M }).cyl(0.032, 0.032, 0.5, 8, { axis: 'z', z: -1.1, c: STEEL, ...M }).cyl(0.05, 0.05, 0.12, 8, { axis: 'z', z: -1.34, c: DARK, ...M })
  for (const s of [-1, 1]) g.box(0.5, 0.56, 0.03, { x: s * 0.36, y: 0.06, z: -0.4, ry: -s * 0.28, c: HULL, ...P }).box(0.02, 0.05, 0.02, { x: s * 0.36, y: 0.3, z: -0.42, ...N, em: 1 }).box(0.36, 0.05, 0.03, { x: s * 0.36, y: 0.26, z: -0.42, ry: -s * 0.28, ...N, em: 1 }).tube([s * 0.08, -0.04, 0.3], [s * 0.1, -0.06, 0.46], 0.022, 6, { c: DARK })
  g.box(0.22, 0.2, 0.28, { x: -0.22, y: -0.04, z: 0.05, bevel: 0.02, c: [0.17, 0.19, 0.14] })
}

const m4 = new THREE.Matrix4(), mB = new THREE.Matrix4(), mP = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qq = new THREE.Quaternion(), v3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), mS = new THREE.Matrix4()
const TR = compose
function compose(x, y, z, rx, ry, rz, out = mP) { return out.compose(v3.set(x, y, z), qq.setFromEuler(e.set(rx, ry, rz, 'YXZ')), ONE) }
// контур гусеницы: точка и угол по пройденному пути
const PATH = [[-2.45, 0.05], [2.35, 0.05], [2.92, 0.62], [2.62, 1.04], [-2.62, 1.04], [-2.95, 0.66]], SEGS = PATH.map((a, i) => { const b = PATH[(i + 1) % PATH.length]; return { a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) } }), LEN = SEGS.reduce((s, q) => s + q.L, 0), CL = 44

const trainBody = (name, h) => (g) => { const [x, , z] = model(name).size; g.model(model(name), { h, grad: 0.25, yaw: x > z ? -PI / 2 : PI }) }

export class Rides {
  constructor(scene, vehs, q) {
    this.list = vehs.list; const mat = material()
    const n = (k) => this.list.filter((v) => v.kind === k).length, B = n('buggy'), T = n('tank'), H = n('heli'), O = n('moto'), Q = n('quad'), A = n('apc'), F = n('plane'), E = n('nest'), Bt = n('boat')
    const add = (fn, c) => {
      if (!c) return null
      const g = mk(fn); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4))
      const m = new THREE.InstancedMesh(g, mat, c); m.frustumCulled = false; m.layers.enable(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); m.n = 0; return m
    }
    this.M = { bt: add(boatBody, Bt), bm: add(nestGun, Bt), bb: add(buggyBody, B), bg: add(buggyGun, B), wh: add(wheel, B * 4), tb: add(tankBody, T), tt: add(tankTurret, T), tg: add(tankGun, T), tc: q.level ? add(cleat, T * CL * 2) : null, hb: add(heliBody, H), hr: add(rotor, H), ht: add(tailRotor, H),
      ob: add(motoBody, O), ow: add(tyre(0.36, 0.17, 6), O * 2), qb: add(quadBody, Q), qw: add(tyre(0.37, 0.3), Q * 4), ab: add(apcBody, A), at: add(apcTurret, A), ag: add(apcGun, A), aw: add(tyre(0.56, 0.44, 6), A * 8), pb: add(planeBody, F), pp: add(prop, F), nb: add(nestBase, E), ng: add(nestGun, E) }
    // на сильных устройствах танки из готовых моделей, по очереди три вида; четвёртый: супертанк
    this.tanks = Geo.lite ? null : ['tank1', 'tank2', 'tank3', 'tank4'].map((name, i) => {
      const t = i < 3 ? tankModel(name) : tankModel(name, SUPER_PAINT, 1.22), c = i < 3 ? this.list.filter((v) => v.kind === 'tank' && !v.d.super).filter((_, k) => k % 3 === i).length : 1
      const set = { pivot: t.pivot, tracks: t.tracks, tb: add(t.body, c), tt: add(t.turret, c), tg: add(t.gun, c) }
      this.M['b' + i] = set.tb; this.M['t' + i] = set.tt; this.M['g' + i] = set.tg
      return set
    })
    this.list.filter((v) => v.kind === 'tank').forEach((v, k) => { v.variant = v.d.super ? 3 : k % 3 })
    this.cars = Geo.lite ? null : [['jeep', 0.0125, 0], ['offroad', 0.0066, PI]].map(([name, k, turn], i) => {
      const t = carModel(name, k, turn), c = this.list.filter((v) => v.kind === 'buggy').filter((_, n) => n % 2 === i).length
      const set = { r: t.r, hubs: t.hubs, bb: add(t.body, c), wh: add(t.wheel, c * 4) }
      this.M['c' + i] = set.bb; this.M['w' + i] = set.wh
      return set
    })
    this.list.filter((v) => v.kind === 'buggy').forEach((v, k) => { v.variant = k % 2 })
    // поезд: по мешу на вид вагона
    this.cars3 = {}
    for (const [name, , h] of TRAIN) if (!this.cars3[name]) this.cars3[name] = this.M['x' + name] = add(trainBody(name, h), TRAIN.filter((c) => c[0] === name).length)
    this.air = null
    if (!Geo.lite) { const t = planeModel(); this.air = { hub: t.hub, pb: add(t.body, F), pp: add(t.prop, F) }; this.M.ap = this.air.pb; this.M.aq = this.air.pp }
    // размытый диск винта
    const dg = new THREE.CircleGeometry(5.05, 36); dg.rotateX(-PI / 2)
    this.disc = this.list.filter((v) => v.kind === 'heli').map((v) => {
      const m = new THREE.Mesh(dg, material({ noColor: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, premul: true, uniforms: { uK: { value: 0 }, uA: { value: 0 }, uT: { value: TEAM[v.team] } },
        vs: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fs: `varying vec3 vL; uniform float uK, uA; uniform vec3 uT, uHor; uniform float uExpo; void main(){ float r = length(vL.xz) / 5.05; if (r > 1. || r < .06) discard; float a = atan(vL.z, vL.x); float s = .5 + .5 * sin(a * 4. + uA * .37 + r * 2.); s = pow(s, 3.); float k = uK * (.1 + .22 * s) * smoothstep(1., .96, r); float rim = smoothstep(.93, .97, r) * smoothstep(1., .985, r); vec3 c = uHor * .12 * k + uT * uT * rim * uK * (.25 + .8 * s); 
          #ifdef LDR
          c *= uExpo;
          #endif
          gl_FragColor = vec4(c, k); }` }))
      m.frustumCulled = false; scene.add(m); return { m, v }
    })
    for (const v of this.list) v.gfx = { spin: 0, tail: 0, gun: 0, rec: 0, y: 0 }
  }
  put(m, mat, team, dead) { if (!m) return; m.setMatrixAt(m.n, mat); const c = m.geometry.attributes.iCol, s = dead ? 0.22 : 1; c.setXYZW(m.n, s, s, s, dead ? 2 : team); m.n++ }
  update(dt, cam, far) {
    for (const k in this.M) if (this.M[k]) this.M[k].n = 0
    const R = this.train
    if (R && R.on) for (const [name, back] of TRAIN) this.put(this.cars3[name], TR(TRACK_X, TRACK_Y + 0.22, R.z + back, 0, 0, 0), 3)
    const all = this.wrecks && this.wrecks.length ? this.list.concat(this.wrecks.map((w) => Object.assign(w.v, { w }))) : this.list
    for (const v of all) {
      const g = v.gfx, wr = v.w; g.rec = damp(g.rec, 0, 6, dt)
      if (v.kind === 'heli') g.spin += dt * v.rotor * (wr ? 0 : 27)
      if ((!v.alive && !wr) || (v.x - cam.x) ** 2 + (v.z - cam.z) ** 2 > far * far) continue
      const sway = v.kind === 'tank' ? g.rec * 0.035 : 0
      let up = 0
      if (v.d.ground) { const rr = wrap(v.roll), pp = wrap(v.pitch), q = clamp((Math.max(Math.abs(rr), Math.abs(pp)) - 0.6) / 0.6, 0, 1); if (q) up = q * (Math.abs(Math.sin(rr)) * v.d.hx * 0.8 + (2 - Math.cos(rr) - Math.cos(pp)) * v.d.hy) }
      TR(v.x, v.y + up - (wr ? Math.max(0, wr.t - 8) * 0.8 : 0) + Math.sin((v.wh || 0) * 0.55) * 0.75, v.z, v.pitch + (v.wh || 0) * 0.55 + Math.cos(v.ty) * sway, v.yaw, v.roll + Math.sin(v.ty) * sway, mB)
      const T = v.team < 0 ? 3 : v.team, M = this.M, lift = wr ? wr.h : 0, tw = wr ? wr.sp * Math.min(1.2, wr.t) * (lift > 0 || wr.t > 0.3 ? 1 : 0) : 0, D = !!wr
      if (v.kind === 'buggy') {
        const C = this.cars?.[v.variant || 0]
        this.put(C ? C.bb : M.bb, mB, T, D); this.put(M.bg, m4.multiplyMatrices(mB, TR(0, 1.95 + lift, 0.55 + g.rec * 0.06, v.tp, v.ty, tw)), T, D)
        let i = 0
        if (C) for (const h of C.hubs) this.put(C.wh, m4.multiplyMatrices(mB, TR(h.x, h.y + Math.sin(v.wheel * 1.7 + i++) * 0.012 * Math.min(1, Math.abs(v.sp) / 6), h.z, -v.wheel / C.r, h.z < 0 ? -v.steer * 0.5 : 0, 0)), T)
        else for (const z of [-1.3, 1.25]) for (const s of [-1, 1]) { const w = z < 0 ? -v.steer * 0.5 : 0; this.put(M.wh, m4.multiplyMatrices(mB, TR(s * 0.98, 0.42 + Math.sin(v.wheel * 1.7 + i++) * 0.012 * Math.min(1, Math.abs(v.sp) / 6), z, -v.wheel / 0.42, w, 0)), T) }
      } else if (v.kind === 'tank') {
        const K = this.tanks?.[v.variant || 0], [py, pz] = K ? K.pivot : [1.98, 0.2]
        this.put(K ? K.tb : M.tb, mB, T, D); m4.multiplyMatrices(mB, TR(tw * 0.3, py + lift, pz, tw * 0.12, v.ty + tw * 0.4, tw * 0.15)); this.put(K ? K.tt : M.tt, m4, T, D); m4.multiply(TR(0, K ? 0 : 0.05, g.rec * 0.42, v.tp, 0, 0)); this.put(K ? K.tg : M.tg, m4, T, D)
        if (M.tc && K) { // живые гусеницы: звенья бегут поверх модели, при развороте стороны крутятся навстречу
          g.tw = (g.tw || 0) - v.steer * dt * 1.5
          for (const R2 of K.tracks) {
            const sh = v.wheel + Math.sign(R2.x) * g.tw, n = CL; mS.makeScale(R2.w / 0.5, 1, 1)
            for (let i = 0; i < n; i++) { let d = (((i / n) * R2.len + sh) % R2.len + R2.len) % R2.len, k = 0; while (d > R2.segs[k].L) { d -= R2.segs[k].L; k = (k + 1) % R2.segs.length } const q = R2.segs[k], u = d / q.L; m4.multiplyMatrices(mB, TR(R2.x, q.a[1] + (q.b[1] - q.a[1]) * u, q.a[0] + (q.b[0] - q.a[0]) * u, Math.atan2(-(q.b[1] - q.a[1]), q.b[0] - q.a[0]) + PI, 0, 0)).multiply(mS); this.put(M.tc, m4, T, D) }
          }
        }
        if (M.tc && !K) for (const s of [-1, 1]) {
          const sh = v.wheel + s * (g.tw || 0); g.tw = (g.tw || 0) + (s > 0 ? -v.steer * dt * 1.5 : 0)
          for (let i = 0; i < CL; i++) { let d = (((i / CL) * LEN + sh) % LEN + LEN) % LEN, k = 0; while (d > SEGS[k].L) { d -= SEGS[k].L; k = (k + 1) % SEGS.length } const q = SEGS[k], u = d / q.L; this.put(M.tc, m4.multiplyMatrices(mB, TR(s * 1.38, q.a[1] + (q.b[1] - q.a[1]) * u, q.a[0] + (q.b[0] - q.a[0]) * u, Math.atan2(-(q.b[1] - q.a[1]), q.b[0] - q.a[0]) + PI, 0, 0)), T) }
        }
      } else if (v.kind === 'moto') {
        this.put(M.ob, mB, T, D); for (const z of [-0.75, 0.75]) this.put(M.ow, m4.multiplyMatrices(mB, TR(0, 0.36 + lift, z, -v.wheel / 0.36, z < 0 ? -v.steer * 0.35 : 0, 0)), T, D)
      } else if (v.kind === 'quad') {
        this.put(M.qb, mB, T, D); for (const z of [-0.72, 0.72]) for (const s of [-1, 1]) this.put(M.qw, m4.multiplyMatrices(mB, TR(s * 0.62, 0.37 + lift, z, -v.wheel / 0.37, z < 0 ? -v.steer * 0.45 : 0, 0)), T, D)
      } else if (v.kind === 'apc') {
        this.put(M.ab, mB, T, D); for (const z of [-2.3, -1.05, 0.75, 2.05]) for (const s of [-1, 1]) this.put(M.aw, m4.multiplyMatrices(mB, TR(s * 1.36, 0.56, z, -v.wheel / 0.56, z < 0 ? -v.steer * (z < -2 ? 0.4 : 0.22) : 0, 0)), T, D)
        m4.multiplyMatrices(mB, TR(tw * 0.3, 2.45 + lift, -0.3, tw * 0.12, v.ty + tw * 0.4, tw * 0.15)); this.put(M.at, m4, T, D); m4.multiply(TR(0, 0.05, g.rec * 0.14, v.tp, 0, 0)); this.put(M.ag, m4, T, D)
      } else if (v.kind === 'plane') {
        g.spin += dt * v.rotor * (wr ? 0 : 12 + Math.min(30, v.sp))
        const A = this.air, [hx, hy, hz] = A ? A.hub : [0, 1.1, -3.05]
        this.put(A ? A.pb : M.pb, mB, T, D); this.put(A ? A.pp : M.pp, m4.multiplyMatrices(mB, TR(hx, hy, hz, 0, 0, g.spin)), T, D)
      } else if (v.kind === 'boat') {
        this.put(M.bt, mB, T, D); this.put(M.bm, m4.multiplyMatrices(mB, TR(0, 1.05, -0.9, v.tp, v.ty, 0)), T, D)
      } else if (v.kind === 'nest') {
        this.put(M.nb, mB, T, D); this.put(M.ng, m4.multiplyMatrices(mB, TR(0, 1.08 + lift, g.rec * 0.05, v.tp, v.ty, tw)), T, D)
      } else {
        this.put(M.hb, mB, T, D); this.put(M.hr, m4.multiplyMatrices(mB, TR(0, 2.84, 0.1, 0, g.spin, 0)), T); this.put(M.ht, m4.multiplyMatrices(mB, TR(0.2, 2.45, 6.15, g.spin * 1.7, 0, 0)), T)
      }
    }
    for (const k in this.M) { const m = this.M[k]; if (!m) continue; m.count = m.n; m.visible = m.n > 0; if (m.n) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iCol.needsUpdate = true } }
    for (const { m, v } of this.disc) { m.visible = v.alive && v.rotor > 0.25; if (m.visible) { TR(v.x, v.y, v.z, v.pitch, v.yaw, v.roll, mB); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.multiplyMatrices(mB, TR(0, 2.88, 0.1, 0, 0, 0)); m.material.uniforms.uK.value = Math.min(1, (v.rotor - 0.25) * 1.6); m.material.uniforms.uA.value = v.gfx.spin } }
  }
}
