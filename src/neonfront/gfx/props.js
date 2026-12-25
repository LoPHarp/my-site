// Модели домов, деревьев, укрытий. Одна геометрия на вид предмета, рисуется пачкой.
import * as THREE from 'three'
import { Geo, hex } from './geo.js'
import { material } from './shaders.js'
import { makeRng } from '../core/math.js'
import { model } from './models.js'
import { LANDMARKS } from '../sim/map.js'

const W = '#ffffff', PI = Math.PI
// Окраска стен по стилю дома
export const STYLE = [
  { wall: hex('#bfa67f'), wood: hex('#7a5232'), roof: hex('#a4482e') },
  { wall: hex('#b5654a'), wood: hex('#5f4630'), roof: hex('#4d5663') },
  { wall: hex('#7a9c94'), wood: hex('#6d4c33'), roof: hex('#8d3f2f') },
  { wall: hex('#8d949c'), wood: hex('#59606a'), roof: hex('#5a5f66') },
  { wall: hex('#9d9485'), wood: hex('#7c746a'), roof: hex('#8c8478') },
]
const T = 0.32

export function buildProps() {
  const G = {}
  const mk = (n, fn) => { const g = new Geo(); fn(g); G[n] = g.build() }
  const wallPart = (g, x, y, w, h) => {
    g.box(w, h, T, { x, y, c: [1, 1, 1], grad: 0.34, g0: -h / 2, gh: h })
    // обвалившаяся штукатурка: кирпич
    const r = makeRng(((x * 13 + y * 7 + w * 31 + h * 17) * 100) | 0)
    for (let i = 0; i < w * h * 0.75; i++) { const bw = 0.2 + r() * 0.35, bh = 0.09, s = r() < 0.5 ? 1 : -1; if (bw > w * 0.8) continue; g.box(bw, bh, 0.02, { x: x + (r() - 0.5) * (w - bw), y: y - h / 2 + bh + r() * r() * (h - bh * 2), z: s * (T / 2 + 0.006), c: [0.62, 0.36, 0.27] }) }
  }
  mk('wall', (g) => { wallPart(g, 0, 1.6, 4, 3.2); g.box(4, 0.16, T + 0.08, { y: 0.08, c: [0.5, 0.48, 0.45] }).box(4, 0.12, T + 0.1, { y: 3.14, c: [0.7, 0.66, 0.6] }) })
  mk('window', (g) => {
    wallPart(g, 0, 0.5, 4, 1); wallPart(g, 0, 2.8, 4, 0.8); wallPart(g, -1.5, 1.7, 1, 1.4); wallPart(g, 1.5, 1.7, 1, 1.4)
    g.box(4, 0.16, T + 0.08, { y: 0.08, c: [0.5, 0.48, 0.45] }).box(4, 0.12, T + 0.1, { y: 3.14, c: [0.7, 0.66, 0.6] })
    const f = [0.42, 0.33, 0.26]
    g.box(2.2, 0.12, T + 0.18, { y: 0.98, c: f }).box(2.16, 0.1, T + 0.1, { y: 2.42, c: f }).box(0.09, 1.4, T + 0.08, { x: -1.02, y: 1.7, c: f }).box(0.09, 1.4, T + 0.08, { x: 1.02, y: 1.7, c: f })
    g.box(0.6, 1.4, 0.05, { x: -1.36, y: 1.7, z: T / 2 + 0.05, ry: -0.2, c: [0.25, 0.42, 0.4] }).box(0.6, 1.4, 0.05, { x: 1.36, y: 1.7, z: T / 2 + 0.05, ry: 0.2, c: [0.25, 0.42, 0.4] })
  })
  mk('door', (g) => {
    wallPart(g, -1.5, 1.3, 1, 2.6); wallPart(g, 1.5, 1.3, 1, 2.6); wallPart(g, 0, 2.9, 4, 0.6)
    const f = [0.42, 0.33, 0.26]
    g.box(0.12, 2.6, T + 0.12, { x: -1.02, y: 1.3, c: f }).box(0.12, 2.6, T + 0.12, { x: 1.02, y: 1.3, c: f }).box(2.2, 0.14, T + 0.12, { y: 2.62, c: f }).box(4, 0.12, T + 0.1, { y: 3.14, c: [0.7, 0.66, 0.6] })
    g.box(0.5, 0.05, 0.1, { y: 2.85, z: -T / 2 - 0.05, c: [1, 0.72, 0.35], em: 0.5 })
  })
  mk('gate', (g) => { g.box(4, 0.5, 0.36, { y: 2.95, c: [0.55, 0.57, 0.6], metal: 0.4 }); for (let i = -4; i <= 4; i++) g.box(0.24, 0.3, 0.4, { x: i * 0.45, y: 2.95, rz: 0.5, c: i & 1 ? [0.75, 0.55, 0.1] : [0.06, 0.06, 0.07] }) })
  mk('half', (g) => {
    const s = new THREE.Shape([[-2, 0], [2, 0], [2, 0.7], [1.5, 0.62], [1.2, 0.95], [0.6, 0.78], [0.1, 1.05], [-0.3, 1.6], [-0.8, 1.5], [-1.1, 1.95], [-1.6, 1.7], [-2, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)))
    const e = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); e.translate(0, 0, -T / 2); g.add(e, { c: [0.92, 0.88, 0.82], grad: 0.35, g0: 0, gh: 2 })
    for (const [x, y] of [[-1.5, 1.4], [-0.6, 1.1], [0.4, 0.6], [1.3, 0.4], [-1, 0.5]]) for (const s2 of [1, -1]) g.box(0.32, 0.1, 0.02, { x, y, z: s2 * (T / 2 + 0.006), c: [0.62, 0.36, 0.27] })
    g.ico(0.22, 0, { x: 0.9, y: 0.1, z: 0.4, c: [0.6, 0.55, 0.5] }).ico(0.16, 0, { x: -0.7, y: 0.08, z: -0.45, c: [0.62, 0.38, 0.3] }).ico(0.13, 0, { x: 0.2, y: 0.08, z: 0.5, c: [0.6, 0.55, 0.5] })
  })
  mk('mwall', (g) => {
    g.box(4, 3.2, 0.1, { y: 1.6, c: [0.8, 0.83, 0.86], grad: 0.4, g0: -1.6, gh: 3.2, metal: 0.25 })
    for (let i = 0; i < 10; i++) for (const s of [1, -1]) g.box(0.13, 3.1, 0.05, { x: -1.8 + i * 0.4, y: 1.6, z: s * 0.07, c: [0.62, 0.65, 0.69], grad: 0.5, g0: -1.5, gh: 3, metal: 0.3 })
    g.box(4, 0.14, 0.24, { y: 0.07, c: [0.3, 0.3, 0.32] }).box(4, 0.1, 0.22, { y: 3.12, c: [0.36, 0.37, 0.4] })
    for (const [x, y, w] of [[-0.9, 0.5, 0.5], [1.2, 1.1, 0.35], [0.3, 2.4, 0.3]]) g.box(w, 0.4, 0.13, { x, y, c: [0.42, 0.22, 0.12] })
  })
  mk('rail', (g) => { for (const x of [-1.95, -0.65, 0.65, 1.95]) g.box(0.07, 1, 0.07, { x, y: 0.5, c: [0.45, 0.47, 0.5], metal: 0.4 }); g.box(4, 0.07, 0.09, { y: 1, c: [0.75, 0.6, 0.14], metal: 0.2 }).box(4, 0.05, 0.05, { y: 0.55, c: [0.45, 0.47, 0.5], metal: 0.4 }).box(4, 0.3, 0.03, { y: 0.16, c: [0.35, 0.37, 0.4], metal: 0.3 }) })
  mk('post', (g) => { g.box(0.44, 3.2, 0.44, { y: 1.6, c: [0.72, 0.68, 0.62], grad: 0.35, g0: -1.6, gh: 3.2 }) })
  mk('floor', (g) => { for (let i = 0; i < 8; i++) g.box(0.485, 0.1, 4, { x: -1.75 + i * 0.5, y: -0.05, c: [0.42 + (i % 3) * 0.05, 0.28 + (i % 3) * 0.035, 0.17] }); g.box(4, 0.13, 4, { y: -0.17, c: [0.3, 0.21, 0.14] }) })
  mk('roof', (g) => { g.box(4, 0.24, 4, { y: -0.12, c: [0.95, 0.95, 0.95] }); g.box(4.0, 0.03, 0.2, { y: 0.015, z: 0.8, c: [0.7, 0.7, 0.7] }).box(0.9, 0.05, 0.7, { x: 0.9, y: 0.02, z: -0.9, c: [0.55, 0.55, 0.57] }) })
  mk('stairs', (g) => { for (let i = 0; i < 12; i++) g.box(1.5, 0.08, 0.36, { y: 0.22 + i * 0.268, z: -1.85 + i * 0.335, c: [0.5, 0.34, 0.21] }); for (const s of [-1, 1]) g.box(0.08, 0.26, 5.12, { x: s * 0.74, y: 1.55, rx: -Math.atan(3.2 / 4), c: [0.34, 0.23, 0.15] }) })
  mk('gable', (g) => { // скат: от z=-2 (низ) до z=+2 (верх)
    const a = Math.atan(1.8 / 4), L = Math.hypot(4.5, 4.5 * 0.45)
    g.push(0, 0.82, -0.28, -a)
    g.box(4.1, 0.12, L, { y: 0.02, c: [0.36, 0.26, 0.2] })
    for (let r = 0; r < 9; r++) for (let i = 0; i < 7; i++) g.box(0.56, 0.07, L / 9 + 0.09, { x: -1.76 + i * 0.586, y: 0.11 + (i & 1) * 0.02, z: -L / 2 + (r + 0.5) * (L / 9), rx: 0.07, c: [0.95, 0.95, 0.95], vary: 0.28 })
    g.pop()
    for (const s of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(-2, 0), new THREE.Vector2(2, 0), new THREE.Vector2(2, 1.72)]); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); e.rotateY(-PI / 2); g.add(e, { x: s * 1.92 + 0.06, c: [0.62, 0.5, 0.4] }) }
  })
  mk('base', (g) => { g.box(4.2, 2, 4.2, { y: -0.98, c: [0.42, 0.4, 0.38] }).box(4.02, 0.04, 4.02, { y: 0.03, c: [0.5, 0.42, 0.34] }) })
  mk('rubble', (g) => { const r = makeRng(5); for (let i = 0; i < 26; i++) g.ico(0.18 + r() * 0.34, 0, { x: (r() - 0.5) * 2.8, y: r() * 0.35, z: (r() - 0.5) * 2.4, rx: r() * 3, ry: r() * 3, c: r() < 0.35 ? [0.6, 0.35, 0.27] : [0.6, 0.57, 0.52], sy: 0.7 }) })
  mk('crate', (g) => { g.box(1.02, 1.02, 1.02, { y: 0.55, c: [0.5, 0.36, 0.2], grad: 0.25 }); const c = [0.36, 0.25, 0.14]; for (const s of [-1, 1]) for (const t of [-1, 1]) { g.box(0.12, 1.1, 0.12, { x: s * 0.5, y: 0.55, z: t * 0.5, c }).box(1.1, 0.12, 0.12, { y: 0.55 + s * 0.49, z: t * 0.5, c }).box(0.12, 0.12, 1.1, { x: t * 0.5, y: 0.55 + s * 0.49, c }) } g.box(1.3, 0.1, 0.03, { y: 0.55, z: 0.53, rz: 0.78, c }).box(1.3, 0.1, 0.03, { y: 0.55, z: -0.53, rz: 0.78, c }).box(0.03, 0.1, 1.3, { y: 0.55, x: 0.53, rx: 0.78, c }).box(0.03, 0.1, 1.3, { y: 0.55, x: -0.53, rx: 0.78, c }) })
  mk('barrel', (g) => { g.cyl(0.3, 0.3, 1, 12, { y: 0.5, c: [0.62, 0.09, 0.05], metal: 0.35 }); for (const y of [0.04, 0.34, 0.66, 0.96]) g.cyl(0.325, 0.325, 0.05, 12, { y, c: [0.4, 0.06, 0.04], metal: 0.5 }); g.cyl(0.305, 0.305, 0.16, 12, { y: 0.5, c: [1, 0.55, 0.08], em: 0.32 }) })
  mk('sandbag', (g) => { const r = makeRng(9); for (let row = 0; row < 4; row++) for (let i = 0; i < 5; i++) for (const z of row < 2 ? [-0.17, 0.17] : [0]) { const x = -1.08 + i * 0.52 + (row & 1) * 0.16; if (x > 1.2) continue; g.add(new THREE.SphereGeometry(0.3, 7, 5), { x, y: 0.13 + row * 0.235, z, sx: 1, sy: 0.5, sz: 0.68, ry: (r() - 0.5) * 0.4, c: [0.42 + r() * 0.08, 0.34 + r() * 0.05, 0.22] }) } })
  mk('barrier', (g) => { g.side([[-0.28, 0], [0.28, 0], [0.28, 0.14], [0.12, 0.34], [0.09, 0.9], [-0.09, 0.9], [-0.12, 0.34], [-0.28, 0.14]], 2.6, { bevel: 0.02, c: [0.52, 0.51, 0.49], grad: 0.4, g0: 0, gh: 0.8 }); for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const s of [-1, 1]) g.box(0.26, 0.16, 0.02, { x, y: 0.68, z: s * 0.115, rz: 0.4, c: [0.8, 0.55, 0.1] }) })
  mk('container', (g) => {
    g.box(2.4, 2.56, 5.96, { y: 1.3, c: [0.85, 0.85, 0.85], grad: 0.3, g0: -1.2, gh: 2.4, metal: 0.2 })
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) g.box(0.06, 2.3, 0.2, { x: s * 1.22, y: 1.3, z: -2.7 + i * 0.415, c: [0.66, 0.66, 0.66], grad: 0.3, g0: -1.1, gh: 2.2, metal: 0.25 })
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(0.14, 2.6, 0.14, { x: s * 1.18, y: 1.3, z: t * 2.95, c: [0.4, 0.4, 0.4], metal: 0.4 })
    for (const x of [-0.75, -0.35, 0.35, 0.75]) g.cyl(0.025, 0.025, 2.3, 6, { x, y: 1.3, z: 3.02, c: [0.55, 0.55, 0.55], metal: 0.6 }); g.box(0.05, 2.4, 0.06, { y: 1.3, z: 2.99, c: [0.2, 0.2, 0.2] })
    g.box(0.03, 0.1, 3.2, { x: 1.27, y: 2.05, c: W, team: 0.0, em: 0 })
  })
  mk('hedgehog', (g) => { for (const [a, b] of [[0.7, 0], [0.7, 2.1], [0.7, 4.2]]) g.push(0, 0.55, 0, 0, b).box(0.13, 1.7, 0.13, { rx: a, c: [0.28, 0.2, 0.16], metal: 0.5 }).box(0.2, 1.7, 0.04, { rx: a, c: [0.34, 0.23, 0.17], metal: 0.5 }).pop() })
  mk('hay', (g) => { g.push(0, 0.72, 0, 0, 0, PI / 2); g.cyl(0.72, 0.72, 1.24, 14, { c: [0.72, 0.5, 0.17], vary: 0.3 }).cyl(0.735, 0.735, 0.06, 14, { y: 0.3, c: [0.5, 0.33, 0.1] }).cyl(0.735, 0.735, 0.06, 14, { y: -0.3, c: [0.5, 0.33, 0.1] }); for (const s of [-1, 1]) g.torus(0.42, 0.035, { axis: 'y', y: s * 0.62, c: [0.5, 0.33, 0.1] }).torus(0.2, 0.035, { axis: 'y', y: s * 0.62, c: [0.5, 0.33, 0.1] }); g.pop() })
  mk('fence', (g) => { for (let i = 0; i < 9; i++) g.box(0.2, 0.95 + (i % 3) * 0.05, 0.035, { x: -1.8 + i * 0.45, y: 0.5, rz: ((i * 7) % 5 - 2) * 0.018, c: [0.4, 0.3, 0.2], vary: 0.2 }); for (const y of [0.28, 0.76]) g.box(4, 0.08, 0.05, { y, z: 0.04, c: [0.3, 0.22, 0.14] }); for (const x of [-1.95, 1.95]) g.box(0.12, 1.15, 0.12, { x, y: 0.55, c: [0.3, 0.22, 0.14] }) })
  const rock = (g, s, det) => { const k = [0.42, 0.39, 0.36]; g.ico(s, det, { y: s * 0.55, sx: 1.12, sy: 0.92, c: k, jit: 0.42, vary: 0.22, grad: 0.4, g0: -s, gh: s * 1.6 }) }
  mk('rockS', (g) => { rock(g, 0.75, 1); g.ico(0.3, 0, { x: 0.8, y: 0.12, z: 0.3, c: [0.4, 0.37, 0.34], jit: 0.3 }) })
  mk('rockL', (g) => { rock(g, 1.75, 1); g.ico(0.95, 1, { x: 0.7, y: 1.6, z: 0.5, c: [0.45, 0.42, 0.38], jit: 0.4, vary: 0.2 }); g.ico(0.7, 0, { x: -1.6, y: 0.35, z: 0.8, c: [0.4, 0.37, 0.34], jit: 0.3 }) })
  // --- деревья ---
  const sw = (y) => Math.min(1, Math.max(0, (y - 1.5) / 9))
  mk('pine', (g) => {
    g.cyl(0.1, 0.24, 3, 6, { y: 1.4, c: [0.2, 0.13, 0.085] })
    const n = 6; for (let i = 0; i < n; i++) { const k = i / (n - 1), r = 1.95 * (1 - k * 0.78), y = 1.75 + i * 1.02; const c = new THREE.ConeGeometry(r, 1.75 - k * 0.45, 8, 1, true), p = c.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const w = 1 + ((j * 7 + i * 3) % 4) * 0.09 - 0.12; p.setX(j, p.getX(j) * w); p.setZ(j, p.getZ(j) * w); p.setY(j, p.getY(j) - ((j * 5 + i) % 3) * 0.13) } g.add(c, { y, ry: i * 1.1, c: [0.065 + k * 0.05, 0.125 + k * 0.08, 0.055 + k * 0.02], grad: 0.5, g0: -0.9, gh: 1.6, vary: 0.24, sway: sw }) }
  })
  mk('poplar', (g) => { g.cyl(0.08, 0.2, 2.6, 6, { y: 1.3, c: [0.33, 0.28, 0.21] }); for (const [y, r, s] of [[2.8, 0.95, 1.5], [4.6, 1.12, 1.75], [6.6, 0.9, 1.75], [8.2, 0.55, 1.5]]) g.ico(r, 1, { y, sy: s, x: Math.sin(y * 3) * 0.12, ry: y, c: [0.33, 0.29, 0.07], jit: 0.3, vary: 0.4, grad: 0.5, g0: -r, gh: r * 1.8, sway: sw }) })
  mk('oak', (g) => {
    g.cyl(0.18, 0.36, 2.6, 7, { y: 1.2, c: [0.24, 0.17, 0.115] }).cyl(0.07, 0.15, 1.9, 5, { x: 0.6, y: 2.8, rz: -0.75, c: [0.24, 0.17, 0.115] }).cyl(0.07, 0.15, 1.8, 5, { x: -0.5, y: 2.8, z: 0.3, rz: 0.7, rx: 0.4, c: [0.24, 0.17, 0.115] })
    for (const [x, y, z, r, k] of [[0, 4.6, 0, 1.75, 1], [1.45, 3.9, 0.3, 1.25, 0.86], [-1.3, 4, 0.7, 1.3, 0.92], [0.2, 4, -1.4, 1.2, 0.84], [0.3, 5.7, 0.4, 1.15, 1.14]]) g.ico(r, 1, { x, y, z, sy: 0.82, ry: x * 5, c: [0.34 * k, 0.2 * k, 0.05 * k], jit: 0.34, vary: 0.42, grad: 0.55, g0: -r, gh: r * 1.8, sway: sw })
  })
  mk('bush', (g) => { for (const [x, z, r] of [[0, 0, 0.62], [0.55, 0.2, 0.42], [-0.45, 0.35, 0.46], [0.1, -0.5, 0.4]]) g.ico(r, 1, { x, y: r * 0.6, z, sy: 0.85, c: [0.17, 0.19, 0.055], jit: 0.4, vary: 0.4, grad: 0.5, g0: -r, gh: r * 1.7, sway: 0.03 }) })
  mk('birch', (g) => {
    g.cyl(0.09, 0.19, 5.4, 7, { y: 2.6, c: [0.74, 0.72, 0.66], vary: 0.12 })
    const r = makeRng(31); for (let i = 0; i < 16; i++) { const a = r() * 6.28, y = 0.4 + r() * 4.2; g.box(0.14, 0.05 + r() * 0.08, 0.03, { x: Math.sin(a) * 0.165 * (1 - y * 0.07), y, z: Math.cos(a) * 0.165 * (1 - y * 0.07), ry: a, c: [0.06, 0.055, 0.05] }) }
    for (const [x, y, z, rr, k] of [[0, 5.9, 0, 1.15, 1], [0.7, 4.7, 0.2, 0.8, 0.85], [-0.6, 4.9, 0.4, 0.85, 0.9], [0.1, 4.6, -0.75, 0.75, 0.82], [0, 7, 0.1, 0.7, 1.15]]) g.ico(rr, 1, { x, y, z, sy: 1.18, ry: x * 4, c: [0.3 * k, 0.31 * k, 0.055 * k], jit: 0.4, vary: 0.45, grad: 0.55, g0: -rr, gh: rr * 2, sway: sw })
  })
  mk('deadtree', (g) => { const c = [0.11, 0.085, 0.068]; g.cyl(0.11, 0.3, 3.6, 6, { y: 1.7, c, vary: 0.3 }).cyl(0.02, 0.11, 2, 5, { x: 0.55, y: 3.5, rz: -0.8, c }).cyl(0.02, 0.09, 1.7, 5, { x: -0.5, y: 3.1, z: 0.2, rz: 0.95, rx: 0.3, c }).cyl(0.02, 0.08, 1.4, 5, { y: 4.1, z: -0.3, rx: -0.55, c }).cyl(0.01, 0.05, 0.9, 4, { x: 1.05, y: 4.1, rz: -0.2, c }); g.cone(0.13, 0.5, 5, { y: 3.65, c: [0.3, 0.2, 0.12] }) })
  mk('tuft', (g) => {
    const r = makeRng(17)
    for (let i = 0; i < 11; i++) { const a = r() * 6.28, d = r() * 0.55, h = 0.3 + r() * 0.45; g.cone(0.035, h, 3, { x: Math.cos(a) * d, y: h / 2 - 0.03, z: Math.sin(a) * d, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, c: [0.2 + r() * 0.12, 0.23, 0.05], sway: 0.05 }) }
    for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = 0.15 + r() * 0.5, h = 0.34 + r() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d; g.box(0.012, h, 0.012, { x, y: h / 2, z, c: [0.14, 0.18, 0.05] }); g.ico(0.05, 0, { x, y: h + 0.02, z, c: i % 2 ? [0.85, 0.82, 0.72] : [0.42, 0.22, 0.75], em: 0.12 }) }
  })
  mk('log', (g) => { const c = [0.22, 0.15, 0.095]; g.cyl(0.33, 0.36, 3.6, 10, { axis: 'x', y: 0.33, c, vary: 0.3 }); for (const s of [-1, 1]) g.cyl(0.27, 0.27, 0.03, 10, { axis: 'x', x: s * 1.81, y: 0.33, c: [0.55, 0.4, 0.22] }).cyl(0.12, 0.12, 0.035, 8, { axis: 'x', x: s * 1.815, y: 0.33, c: [0.4, 0.27, 0.15] }); g.cyl(0.07, 0.11, 0.7, 6, { x: 0.6, y: 0.75, rz: -0.5, c }); for (const [x, z] of [[-1, 0.2], [0.2, -0.22], [1.3, 0.18]]) g.ico(0.14, 0, { x, y: 0.6, z, sy: 0.4, c: [0.12, 0.2, 0.05], jit: 0.3 }) })
  mk('stump', (g) => { g.cyl(0.33, 0.44, 0.55, 9, { y: 0.26, c: [0.2, 0.14, 0.09], vary: 0.3 }).cyl(0.29, 0.29, 0.03, 9, { y: 0.55, c: [0.56, 0.42, 0.24] }).cyl(0.14, 0.14, 0.035, 8, { y: 0.555, c: [0.42, 0.29, 0.16] }); for (let i = 0; i < 4; i++) g.cyl(0.02, 0.11, 0.55, 5, { x: Math.cos(i * 1.6) * 0.38, y: 0.07, z: Math.sin(i * 1.6) * 0.38, rz: Math.cos(i * 1.6) * 1.2, rx: -Math.sin(i * 1.6) * 1.2, c: [0.18, 0.12, 0.08] }) })
  mk('barricade', (g) => {
    const wd = [0.36, 0.25, 0.14]
    for (const x of [-1.4, 0, 1.4]) g.box(0.14, 1.45, 0.14, { x, y: 0.7, c: wd, vary: 0.2 })
    for (let i = 0; i < 4; i++) g.box(3.1, 0.24, 0.07, { y: 0.22 + i * 0.31, z: (i % 2 ? 0.1 : 0.12), rz: ((i * 5) % 3 - 1) * 0.035, c: i % 2 ? wd : [0.46, 0.33, 0.19], vary: 0.25 })
    g.box(1.25, 0.95, 0.05, { x: -0.65, y: 0.7, z: -0.12, rz: 0.06, c: [0.26, 0.3, 0.34], metal: 0.45 }).box(1.1, 0.8, 0.05, { x: 0.75, y: 0.55, z: -0.14, rz: -0.1, c: [0.45, 0.19, 0.08], metal: 0.3 })
    for (let i = -3; i <= 3; i++) g.cone(0.07, 0.5, 4, { x: i * 0.42, y: 1.46, z: -0.02, rz: (i % 2) * 0.25, c: [0.3, 0.2, 0.11] })
    g.box(0.7, 0.09, 0.02, { x: -0.65, y: 0.95, z: -0.155, rz: 0.06, c: [1, 1, 1], team: 0, em: 0 })
  })
  mk('tyres', (g) => { for (const [x, y, z, k] of [[0, 0.14, 0, 0], [0.04, 0.42, -0.02, 1], [-0.02, 0.7, 0.03, 2]]) g.torus(0.34, 0.16, { axis: 'y', x, y, z, ts: 12, rs: 7, c: [0.045, 0.045, 0.05], ry: k }); g.torus(0.3, 0.13, { x: 0.55, y: 0.38, z: 0.2, ts: 12, rs: 6, rx: 0.3, ry: 0.5, c: [0.05, 0.05, 0.055] }) })
  mk('pipes', (g) => { for (const [y, z] of [[0.45, -0.72], [0.45, 0.72], [1.18, 0]]) { g.cyl(0.58, 0.58, 3.2, 14, { axis: 'x', y, z, c: [0.55, 0.53, 0.5], vary: 0.14 }); for (const s of [-1, 1]) g.cyl(0.44, 0.44, 0.03, 14, { axis: 'x', x: s * 1.605, y, z, c: [0.09, 0.085, 0.08] }).torus(0.54, 0.07, { axis: 'x', x: s * 1.56, y, z, ts: 14, rs: 5, c: [0.6, 0.58, 0.55] }) } })
  mk('truck', (g) => {
    const c = [0.17, 0.2, 0.13], d = [0.11, 0.13, 0.09]
    g.box(2.3, 1.5, 1.8, { y: 1.5, z: -2.15, bevel: 0.14, c, metal: 0.25, vary: 0.2 }).box(2, 0.55, 0.05, { y: 1.86, z: -3.06, c: [0.04, 0.06, 0.08], metal: 0.6 }).box(2.4, 0.3, 6.4, { y: 0.78, c: d, metal: 0.3 }).box(2.34, 0.35, 0.3, { y: 0.7, z: -3.2, c: [0.3, 0.3, 0.32], metal: 0.5 })
    for (const s of [-1, 1]) { g.box(0.1, 0.75, 4, { x: s * 1.2, y: 1.3, z: 1, c, vary: 0.3, metal: 0.25 }); for (const z of [-2.2, 0.6, 2.3]) g.cyl(0.55, 0.55, 0.42, 12, { axis: 'x', x: s * 1.12, y: 0.55, z, c: [0.045, 0.045, 0.05] }).cyl(0.24, 0.24, 0.44, 8, { axis: 'x', x: s * 1.13, y: 0.55, z, c: d, metal: 0.4 }) }
    g.box(2.4, 0.75, 0.1, { y: 1.3, z: 3, c, metal: 0.25 })
    for (const z of [-0.8, 0.5, 1.8]) g.torus(1.1, 0.05, { y: 1.62, z, sy: 0.75, ts: 14, rs: 4, c: d, metal: 0.5 })
    g.box(1.9, 0.06, 1.5, { y: 2.42, z: 1.1, rz: 0.08, c: [0.3, 0.28, 0.19], vary: 0.25 }).box(1.1, 0.8, 1.1, { x: -0.4, y: 1.4, z: 1.6, ry: 0.3, c: [0.4, 0.3, 0.17] }).box(0.04, 0.16, 1.2, { x: 1.17, y: 1.85, z: -2.15, c: [1, 1, 1], team: 0, em: 0 })
  })
  mk('bunker', (g) => {
    const c = [0.46, 0.45, 0.42], o = { c, vary: 0.12, grad: 0.35, g0: -1, gh: 2 }
    g.box(4.9, 1.1, 0.5, { y: 0.55, z: -1.7, ...o }).box(4.9, 0.48, 0.5, { y: 2.02, z: -1.7, ...o })
    for (const s of [-1, 1]) g.box(0.46, 2.26, 3.1, { x: s * 2.22, y: 1.13, z: 0.05, ...o }).box(1.2, 2.26, 0.4, { x: s * 1.85, y: 1.13, z: 1.8, ...o }).box(0.3, 0.75, 0.5, { x: s * 1.3, y: 1.44, z: -1.7, ...o })
    g.box(0.3, 0.75, 0.5, { y: 1.44, z: -1.7, ...o }).box(5.3, 0.36, 4.2, { y: 2.44, z: 0.05, bevel: 0.08, c: [0.38, 0.37, 0.35], vary: 0.14 })
    const r = makeRng(23); for (let i = 0; i < 18; i++) g.ico(0.3 + r() * 0.3, 0, { x: (r() - 0.5) * 4.6, y: 2.66, z: (r() - 0.5) * 3.4, sy: 0.45, c: r() < 0.6 ? [0.17, 0.2, 0.07] : [0.24, 0.17, 0.1], jit: 0.35, vary: 0.3 })
    g.box(1.6, 0.06, 0.06, { y: 1.02, z: -1.98, c: [1, 0.86, 0.35], em: 0.7 }).box(0.5, 0.05, 0.3, { y: 2.2, z: 0.2, c: [1, 0.72, 0.4], em: 0.8 })
  })
  mk('stonewall', (g) => { const r = makeRng(41); for (let row = 0; row < 3; row++) { let x = -2; while (x < 1.95) { const w = Math.min(2 - x, 0.45 + r() * 0.4); g.box(w - 0.04, 0.34, 0.44 + r() * 0.1, { x: x + w / 2, y: 0.18 + row * 0.35, rz: (r() - 0.5) * 0.06, bevel: 0.06, c: [0.45 + r() * 0.14, 0.42 + r() * 0.11, 0.37 + r() * 0.08] }); x += w } } g.box(4, 0.1, 0.62, { y: 1.1, bevel: 0.03, c: [0.55, 0.52, 0.47] }) })
  mk('stall', (g) => {
    const wd = [0.42, 0.29, 0.16]
    g.box(2.5, 0.1, 0.9, { y: 0.95, c: wd }).box(2.4, 0.8, 0.08, { y: 0.5, z: -0.4, c: [0.33, 0.23, 0.13], vary: 0.2 })
    for (const x of [-1.2, 1.2]) for (const z of [-0.4, 0.4]) g.box(0.09, 2.3, 0.09, { x, y: 1.15, z, c: wd })
    for (let i = 0; i < 6; i++) g.box(0.46, 0.05, 1.35, { x: -1.15 + i * 0.46, y: 2.36, z: -0.1, rx: -0.2, c: i % 2 ? [0.82, 0.78, 0.68] : [1, 1, 1], team: 0, em: 0 })
    const r = makeRng(47); for (let i = 0; i < 22; i++) g.ico(0.09 + r() * 0.04, 0, { x: (r() - 0.5) * 2.2, y: 1.08, z: (r() - 0.5) * 0.6, c: [[0.75, 0.12, 0.06], [0.9, 0.55, 0.08], [0.3, 0.5, 0.1]][(r() * 3) | 0] })
  })
  mk('well', (g) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; g.box(0.54, 0.9, 0.24, { x: Math.sin(a) * 0.74, y: 0.45, z: Math.cos(a) * 0.74, ry: a, bevel: 0.05, c: [0.5, 0.47, 0.42], vary: 0.3 }) } g.cyl(0.66, 0.66, 0.04, 12, { y: 0.55, c: [0.04, 0.09, 0.12], metal: 0.7 }); const wd = [0.36, 0.25, 0.14]; for (const s of [-1, 1]) g.box(0.11, 2, 0.11, { x: s * 0.78, y: 1.3, c: wd }); g.cyl(0.07, 0.07, 1.6, 8, { axis: 'x', y: 1.75, c: wd }); for (const s of [-1, 1]) g.box(2, 0.08, 0.85, { y: 2.45, z: s * 0.36, rx: s * 0.6, c: [0.5, 0.2, 0.12], vary: 0.2 }) })
  mk('cart', (g) => { const wd = [0.38, 0.26, 0.14]; g.box(1.5, 0.1, 2.6, { y: 0.72, c: wd }); for (const s of [-1, 1]) { g.box(0.08, 0.5, 2.6, { x: s * 0.75, y: 1, c: wd, vary: 0.25 }); for (const z of [-0.8, 0.8]) { g.torus(0.46, 0.06, { axis: 'x', x: s * 0.86, y: 0.48, z, ts: 14, rs: 5, c: [0.2, 0.14, 0.09] }); for (let i = 0; i < 4; i++) g.box(0.05, 0.86, 0.06, { x: s * 0.86, y: 0.48, z, rx: (i * PI) / 4, c: wd }) } g.box(0.07, 0.07, 1.4, { x: s * 0.45, y: 0.6, z: -1.9, rx: -0.14, c: wd }) } g.box(1.5, 0.5, 0.08, { y: 1, z: 1.3, c: wd }); for (const [x, z] of [[-0.3, -0.5], [0.3, 0.2], [-0.2, 0.7]]) g.ico(0.34, 0, { x, y: 1.02, z, sy: 0.7, c: [0.6, 0.48, 0.24], jit: 0.2 }) })
  // --- остовы и техника на карте ---
  mk('wreckCar', (g) => { const c = [0.16, 0.1, 0.075]; g.side([[-2.1, 0.35], [2.1, 0.35], [2.1, 0.85], [1.3, 0.95], [0.85, 1.42], [-0.5, 1.42], [-1, 0.98], [-2.05, 0.82]], 1.8, { bevel: 0.05, c, metal: 0.25, vary: 0.3 }); for (const [x, z] of [[-0.85, -1.35], [0.85, -1.35], [-0.85, 1.35], [0.85, 1.35]]) g.cyl(0.34, 0.34, 0.2, 10, { axis: 'x', x, y: 0.3, z, c: [0.05, 0.05, 0.05] }); g.box(1.6, 0.35, 0.04, { y: 1.18, z: -0.74, rx: -0.72, c: [0.02, 0.02, 0.025] }).box(1.4, 0.05, 1, { y: 1.05, z: -1.5, rx: 0.5, c, metal: 0.3 }) })
  mk('wreckTank', (g) => { const c = [0.15, 0.115, 0.09]; g.side([[-3, 0.55], [-2.6, 0.95], [2.7, 1.2], [2.9, 0.6], [2.4, 0.3], [-2.5, 0.3]], 2.1, { bevel: 0.05, c, metal: 0.3, vary: 0.25 }); for (const s of [-1, 1]) { g.side([[-2.7, 0.75], [2.6, 0.85], [2.9, 0.45], [2.3, 0], [-2.2, 0], [-3, 0.35]], 0.5, { x: s * 1.3, bevel: 0.03, c: [0.09, 0.075, 0.065], metal: 0.2 }) } g.push(0, 1.15, 0.2, 0.08, 0.5, 0.14); g.box(1.9, 0.65, 2.3, { y: 0.35, bevel: 0.16, c, metal: 0.3 }).cyl(0.09, 0.11, 3.1, 8, { axis: 'z', y: 0.35, z: -2.4, rx: -0.12, c, metal: 0.4 }); g.pop() })
  mk('silo', (g) => { g.cyl(2.5, 2.5, 9, 18, { y: 4.5, c: [0.36, 0.37, 0.39], metal: 0.45, grad: 0.4, g0: -4.5, gh: 9 }).add(new THREE.SphereGeometry(2.5, 18, 6, 0, PI * 2, 0, PI / 2), { y: 9, sy: 0.55, c: [0.3, 0.31, 0.33], metal: 0.45 }); for (let i = 1; i < 6; i++) g.cyl(2.56, 2.56, 0.1, 18, { y: i * 1.55, c: [0.42, 0.44, 0.47], metal: 0.5 }); g.box(0.5, 9.2, 0.08, { x: 0, y: 4.7, z: -2.56, c: [0.25, 0.26, 0.28] }).cyl(2.57, 2.57, 0.34, 18, { y: 7.05, c: [1, 1, 1], team: 0, em: 0 }) })
  mk('lamp', (g) => { g.cyl(0.05, 0.09, 4.7, 7, { y: 2.35, c: [0.16, 0.17, 0.19], metal: 0.5 }).box(0.08, 0.07, 1.1, { y: 4.68, z: -0.5, c: [0.16, 0.17, 0.19], metal: 0.5 }).box(0.24, 0.06, 0.5, { y: 4.66, z: -0.9, c: [0.16, 0.17, 0.19] }).box(0.18, 0.03, 0.42, { y: 4.62, z: -0.9, c: [1, 0.74, 0.4], em: 1 }) })
  mk('tent', (g) => { const c = [0.25, 0.27, 0.17]; for (const s of [-1, 1]) g.box(2.5, 0.06, 6, { x: s * 1.02, y: 1.85, rz: -s * 0.62, c, vary: 0.1 }).box(0.07, 1.35, 6, { x: s * 1.95, y: 0.62, rz: s * 0.08, c: [0.21, 0.23, 0.145] }); g.box(3.7, 1.8, 0.06, { y: 0.9, z: 2.95, c: [0.2, 0.22, 0.14] }).box(0.06, 0.06, 6.1, { y: 2.52, c: [0.1, 0.1, 0.1] }).box(3.1, 0.04, 0.05, { y: 1.75, z: -3.02, c: [1, 1, 1], em: 0 }); g.box(0.7, 0.6, 1.6, { x: -1, y: 0.3, z: 1, c: [0.2, 0.24, 0.18] }) })
  mk('turbine', (g) => { g.cyl(0.34, 0.72, 19, 12, { y: 9.5, c: [0.5, 0.51, 0.52], grad: 0.3, g0: -9, gh: 18 }).box(1, 1, 2.6, { y: 19.2, bevel: 0.22, c: [0.48, 0.49, 0.5] }).ico(0.1, 0, { y: 19.85, z: 0.6, c: [1, 0.1, 0.05], em: 1 }) })
  mk('blades', (g) => { g.cone(0.42, 0.9, 10, { z: -0.3, rx: -PI / 2, c: [0.7, 0.71, 0.73] }); for (let i = 0; i < 3; i++) g.push(0, 0, 0, 0, 0, (i * PI * 2) / 3).add(new THREE.BoxGeometry(0.75, 8.6, 0.1, 1, 4), { y: 4.5, ry: 0.25, c: [0.52, 0.53, 0.55] }).box(0.76, 0.9, 0.12, { y: 8.2, ry: 0.25, c: [0.8, 0.12, 0.08] }).pop() })
  mk('ammo', (g) => { g.box(1.2, 0.62, 0.72, { y: 0.31, bevel: 0.04, c: [0.17, 0.19, 0.14], metal: 0.2 }).box(1.24, 0.14, 0.76, { y: 0.69, bevel: 0.03, c: [0.13, 0.15, 0.11], metal: 0.2 }).box(1.26, 0.05, 0.3, { y: 0.4, c: [1, 0.86, 0.35], em: 0.9 }).box(0.28, 0.06, 0.78, { y: 0.4, c: [1, 0.86, 0.35], em: 0.9 }); for (const s of [-1, 1]) g.box(0.1, 0.2, 0.2, { x: s * 0.62, y: 0.42, c: [0.08, 0.08, 0.08] }) })
  mk('pad', (g) => { g.cyl(5, 5.2, 0.12, 28, { y: 0.02, c: [0.2, 0.2, 0.21] }).torus(4.3, 0.09, { axis: 'y', y: 0.09, ts: 40, rs: 4, c: W, team: 1, em: 0.8 }).box(0.35, 0.03, 2.6, { x: -0.85, y: 0.1, c: [0.85, 0.85, 0.85] }).box(0.35, 0.03, 2.6, { x: 0.85, y: 0.1, c: [0.85, 0.85, 0.85] }).box(1.4, 0.03, 0.35, { y: 0.1, c: [0.85, 0.85, 0.85] }) })
  mk('spire', (g) => { // неоновый шпиль в центре карты
    g.cyl(3.6, 4.4, 1.1, 8, { y: 0.45, c: [0.13, 0.13, 0.155], metal: 0.4 }).cyl(2.5, 3.1, 0.6, 8, { y: 1.25, c: [0.17, 0.17, 0.2], metal: 0.4 }).torus(3.25, 0.09, { axis: 'y', y: 1.06, ts: 8, rs: 4, ry: PI / 8, c: W, team: 1, em: 1 })
    for (let i = 0; i < 4; i++) g.push(0, 0, 0, 0, (i * PI) / 2 + PI / 4).side([[-1.6, 1.4], [-0.5, 1.4], [-0.32, 12], [-0.2, 26], [-0.42, 26.5], [-0.95, 13]], 0.42, { bevel: 0.03, c: [0.16, 0.16, 0.19], metal: 0.55 }).box(0.08, 22, 0.05, { y: 13.5, z: -0.83, rx: 0.036, c: W, team: 1, em: 1 }).pop()
    g.cyl(0.13, 0.13, 25, 8, { y: 13.6, c: W, team: 1, em: 1 })
    for (const y of [7, 14, 21]) g.torus(1.15 - y * 0.026, 0.1, { axis: 'y', y, ts: 8, rs: 4, ry: PI / 8, c: [0.12, 0.12, 0.15], metal: 0.6 })
    g.cone(0.4, 3.4, 4, { y: 28, c: [0.2, 0.2, 0.23], metal: 0.6 })
  })
  for (const [k, [w, h, l]] of Object.entries(LANDMARKS)) mk(k, (g) => g.model(model(k), { w, h, l, grad: 0.3 }))
  mk('track', (g) => {
    const steel = [0.32, 0.33, 0.37], wood = [0.2, 0.13, 0.08]
    for (let i = 0; i < 10; i++) g.box(2.6, 0.12, 0.36, { y: 0, z: -3.6 + i * 0.8, c: wood, vary: 0.2 })
    for (const s of [-1, 1]) g.box(0.1, 0.16, 8, { x: s * 0.75, y: 0.14, c: steel, metal: 0.7 })
    g.box(2.9, 0.5, 8, { y: -0.32, c: [0.27, 0.25, 0.23], vary: 0.1 }); g.box(0.6, 6, 0.6, { y: -3.5, c: [0.3, 0.28, 0.27], grad: 0.4 })
  })
  mk('canopy', (g) => {
    for (const x of [-3.2, 3.2]) for (const z of [-1.8, 1.8]) g.box(0.28, 3.3, 0.28, { x, y: 1.65, z, c: [0.5, 0.52, 0.56], metal: 0.4 })
    g.box(8, 0.34, 5.2, { y: 3.45, c: [0.72, 0.72, 0.7] }); g.box(8.05, 0.16, 5.25, { y: 3.66, c: [0.7, 0.16, 0.1] }); g.box(5, 0.05, 0.3, { y: 3.26, c: [1, 0.93, 0.75], em: 2 })
  })
  mk('pump', (g) => { g.box(0.8, 1.5, 0.55, { y: 0.75, c: [0.72, 0.17, 0.1], bevel: 0.06 }); g.box(0.6, 0.35, 0.58, { y: 1.15, c: [0.6, 0.9, 1], em: 0.45 }); g.box(0.95, 0.12, 0.75, { y: 0.06, c: [0.4, 0.4, 0.4] }) })
  mk('fueltank', (g) => {
    g.cyl(1.25, 1.25, 4.2, 16, { axis: 'z', y: 1.35, c: [0.75, 0.73, 0.68], metal: 0.3 }); for (const z of [-1.4, 1.4]) { g.cyl(1.29, 1.29, 0.22, 16, { axis: 'z', y: 1.35, z, c: [0.7, 0.16, 0.1] }); g.box(2, 0.5, 0.4, { y: 0.25, z, c: [0.3, 0.3, 0.32] }) }
  })
  mk('bridge', (g) => {
    const stone = [0.34, 0.32, 0.3], wood = [0.3, 0.21, 0.12]
    g.box(7, 0.4, 4.1, { y: -0.2, c: stone, vary: 0.08 })
    for (let i = 0; i < 6; i++) g.box(6.3, 0.05, 0.62, { y: 0.01, z: -1.7 + i * 0.68, c: wood, vary: 0.22 })
    for (const s of [-1, 1]) { g.box(0.18, 0.16, 4.1, { x: s * 3.4, y: 0.95, c: wood }); for (const z of [-1.8, 0, 1.8]) g.box(0.2, 1, 0.2, { x: s * 3.4, y: 0.5, z, c: wood }); g.box(0.75, 6, 0.8, { x: s * 2.6, y: -3.4, c: stone, grad: 0.4 }) }
  })
  mk('boat', (g) => g.model(model('boat'), { h: 1.3, grad: 0.3 }))
  if (!Geo.lite) swapModels(G)
  else for (const k in EXTRA) mk(k, (g) => g.model(model(EXTRA[k][0]), { h: EXTRA[k][1] }))
  return G
}

// на сильных устройствах вместо самодельных предметов берутся готовые модели
// fit: 'box' вписывает точно в габариты старой (под них сделаны столкновения), иначе по высоте
const SWAP = {
  pine: { tree: 1 }, birch: { tree: 1 }, poplar: { m: 'willow', tree: 1 }, oak: { tree: 1 }, deadtree: { tree: 1 },
  bush: { box: 1 }, rockS: { box: 1 }, rockL: { box: 1 }, stump: { box: 1 }, log: { box: 1, yaw: PI / 2 },
  hay: { box: 1 }, cart: { box: 1 }, well: {}, stall: { box: 1, yaw: PI / 2 }, tent: { box: 1 }, crate: { box: 1 }, barrel: { box: 1 },
  container: { box: 1, yaw: PI / 2, tint: 1 }, wreckCar: { box: 1 }, sandbag: { box: 1 }, lamp: { yaw: PI / 2, em: { Light: 1 } }, silo: { m: 'watertank', box: 1, h: 10 },
}
// мелочь для красоты, без столкновений
const EXTRA = { berries: ['berries', 1.1], plant: ['plant', 1.2], flowers: ['flowers', 0.6], rocks: ['rocks', 0.25], propane: ['propane', 1.3], campfire: ['fire', 0.7] }
const sway = (y) => Math.min(1, Math.max(0, (y - 1.5) / 9))

function swapModels(G) {
  for (const type in SWAP) {
    const o = SWAP[type], old = G[type]; old.computeBoundingBox()
    const b = old.boundingBox, g = new Geo(), h = b.max.y - b.min.y
    const opt = { h: o.h || h, y: b.min.y, yaw: o.yaw, em: o.em, grad: 0.3, sway: o.tree || type === 'bush' ? sway : null }
    if (o.box) Object.assign(opt, { w: b.max.x - b.min.x, l: b.max.z - b.min.z, x: (b.max.x + b.min.x) / 2, z: (b.max.z + b.min.z) / 2 })
    // контейнер красится в цвет партии, поэтому сама модель серая
    // кроны не шире старых: сквозь них ещё надо видеть бой
    if (o.tree) Object.assign(opt, { w: (b.max.x - b.min.x) * 1.1, l: (b.max.z - b.min.z) * 1.1, paint: (mat, c) => (/Green|Leaves/.test(mat) ? c.map((v) => v * 1.5) : c) })
    if (o.tint) opt.paint = (mat) => (mat === 'Red' ? [1, 1, 1] : [0.45, 0.45, 0.45])
    g.model(model(o.m || type), opt)
    G[type] = g.build(); old.dispose()
  }
  for (const k in EXTRA) { const g = new Geo(); g.model(model(EXTRA[k][0]), { h: EXTRA[k][1], grad: 0.3, em: { Fire: 1 }, sway: k === 'berries' || k === 'plant' ? (y) => y * 0.03 : null }); G[k] = g.build() }
}

const RINGS = { pine: 6.5, poplar: 8, oak: 5.5, birch: 6.5, deadtree: 4.5, tuft: 0.9, truck: 3.6, bunker: 3.4, turbine: 22, spire: 32, silo: 9, wall: 2.6, container: 3.4, rockL: 3.2 }
// Все неподвижные предметы карты: пачки по видам, отбор видимых
export class Statics {
  constructor(scene, world, q) {
    this.world = world; this.q = q
    const geos = this.geos = buildProps()
    this.mat = material() // им же рисуется всё подвижное, поэтому фактуру получают отдельные копии
    const mat = material({ defines: { TEX: 1 } }), brick = material({ defines: { TEX: 1, BRICK: 1 } })
    this.batches = {}
    const by = {}
    for (const p of world.panels) (by[p.type] ||= []).push(p)
    const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0)
    const make = (type, n, layer) => {
      const g = new THREE.BufferGeometry(); for (const k in geos[type].attributes) g.setAttribute(k, geos[type].attributes[k])
      const masonry = (by[type]?.[0]?.def.wall && type !== 'mwall') || ['stonewall', 'bunker', 'silo'].includes(type)
      const m = new THREE.InstancedMesh(g, masonry ? brick : mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4))
      m.frustumCulled = false; m.count = 0; m.layers.set(layer); scene.add(m); return m
    }
    for (const type in by) {
      const L = by[type], n = L.length, mats = new Float32Array(n * 16), cols = new Float32Array(n * 4)
      L.forEach((p, i) => {
        p.bi = i
        m4.compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(Y, p.yaw), new THREE.Vector3(p.scale, p.scale, p.scale)); m4.toArray(mats, i * 16)
        const st = STYLE[p.style] || STYLE[0]; let c = [1, 1, 1], tv = 0.86 + p.tint * 0.28
        if (p.def.wall || type === 'post') c = type === 'mwall' ? [0.42, 0.45, 0.48] : st.wall
        if (type === 'gable' || type === 'roof') c = st.roof
        if (type === 'container') c = [[0.42, 0.1, 0.06], [0.06, 0.2, 0.34], [0.12, 0.26, 0.15], [0.5, 0.34, 0.08]][(p.tint * 4) | 0]
        cols.set([c[0] * tv, c[1] * tv, c[2] * tv, 3], i * 4)
        if (type === 'pad') cols.set([1, 1, 1, p.z > 0 ? 0 : 1], i * 4)
        if (type === 'spire') cols.set([1, 0.75, 0.45, 3], i * 4)
      })
      const R = (RINGS[type] || 2.4) * 1.35
      const small = [...Object.keys(EXTRA), 'tuft', 'log', 'stump', 'tyres', 'barricade', 'stonewall', 'stall', 'well', 'cart', 'bush', 'fence', 'rail', 'crate', 'barrel', 'sandbag', 'rockS', 'ammo', 'hedgehog', 'stairs', 'floor', 'hay', 'barrier', 'lamp'].includes(type)
      this.batches[type] = { list: L, mats, cols, R, view: type === 'tuft' ? Math.min(75, q.view * 0.22) : Math.min(q.view, small ? q.view * 0.42 : 999), main: make(type, n, 0), sh: q.shNear && type !== 'pad' && type !== 'tuft' && !EXTRA[type] ? make(type, n, 1) : null, far: q.shFar && !EXTRA[type] && !['pad', 'tuft', 'log', 'stump', 'tyres', 'bush', 'fence', 'rail', 'floor', 'stairs', 'base'].includes(type) ? make(type, n, 2) : null }
    }
    this.blades = world.panels.filter((p) => p.type === 'turbine')
    this.bm = make.call(this, 'turbine', 1, 0); scene.remove(this.bm)
    const bg = geos.blades; bg.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(this.blades.length * 4).fill(1), 4)); for (let i = 0; i < this.blades.length; i++) bg.attributes.iCol.setW(i, 3)
    this.bladeMesh = new THREE.InstancedMesh(bg, this.mat, this.blades.length); this.bladeMesh.frustumCulled = false; scene.add(this.bladeMesh)
    this.falls = { list: [], stumps: [], mesh: {}, dirty: false }
    for (const type of ['pine', 'poplar', 'oak', 'birch', 'deadtree', 'stump']) { if (type !== 'stump' && !this.batches[type]) continue; const M = make(type, type === 'stump' ? 60 : 12, 0); M.visible = false; this.falls.mesh[type] = M }
    // крупные постройки оседают в пыли и остаются грудой обломков
    const big = world.panels.filter((p) => p.def.big)
    this.sinks = []; this.piles = []; this.sinkMesh = {}
    for (const type of new Set(big.map((p) => p.type))) { const M = make(type, big.filter((p) => p.type === type).length, 0); M.visible = false; this.sinkMesh[type] = M }
    this.pileMesh = geos.rubble && big.length ? make('rubble', big.length * 5, 0) : null
    if (this.pileMesh) this.pileMesh.visible = false
    this.pos = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.dirty = true; this.farDirty = true
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere()
  }
  fill(mesh, B, test) {
    const D = mesh.instanceMatrix.array, C = mesh.geometry.attributes.iCol, A = C.array; let n = 0
    for (let i = 0; i < B.list.length; i++) {
      const p = B.list[i]
      if (!p.alive || !test(p, B)) continue
      for (let k = 0; k < 16; k++) D[n * 16 + k] = B.mats[i * 16 + k]
      for (let k = 0; k < 4; k++) A[n * 4 + k] = B.cols[i * 4 + k]
      n++
    }
    mesh.count = n; mesh.visible = n > 0
    if (n) { mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true; C.clearUpdateRanges(); C.addUpdateRange(0, n * 4); C.needsUpdate = true }
  }
  // сбитое дерево не исчезает, а валится по направлению удара, потом уходит в землю
  fell(p, dx, dz) {
    const F = this.falls; if (!F.mesh[p.type]) return
    const l = Math.hypot(dx, dz), a = l > 0.05 ? 0 : Math.random() * 6.28
    if (F.list.length >= 24) F.list.shift()
    if (F.stumps.length >= 60) F.stumps.shift()
    F.list.push({ p, dx: l > 0.05 ? dx / l : Math.cos(a), dz: l > 0.05 ? dz / l : Math.sin(a), a: 0.04, w: 0.7, t: 0 }); F.stumps.push(p); F.dirty = true
  }
  crumble(p) {
    if (!this.sinkMesh[p.type]) return
    this.sinks.push({ p, t: 0, tx: (Math.random() - 0.5) * 0.3, tz: (Math.random() - 0.5) * 0.3 })
    const M = this.pileMesh, [, , , hx, , hz] = p.def.boxes[0]; if (!M || p.def.bridge) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), C = M.geometry.attributes.iCol
    for (let i = 0; i < 5; i++) {
      const k = this.piles.length; if (k >= M.instanceMatrix.count) break
      const lx = i ? (i % 2 ? 1 : -1) * hx * 0.5 : 0, lz = i ? (i > 2 ? 1 : -1) * hz * 0.5 : 0, c = Math.cos(p.yaw), sn = Math.sin(p.yaw), size = i ? 1 + Math.random() * 0.5 : Math.max(1.2, Math.min(hx, hz) / 1.3)
      m.compose(v.set(p.x + lx * c + lz * sn, p.y, p.z - lx * sn + lz * c), q.setFromAxisAngle(up, Math.random() * 6.28), s.set(size, size * (0.6 + Math.random() * 0.5), size))
      M.setMatrixAt(k, m); C.setXYZW(k, 0.62, 0.55, 0.47, 3); this.piles.push(p)
    }
    M.count = this.piles.length; M.visible = true; M.instanceMatrix.needsUpdate = true; C.needsUpdate = true
  }
  stepSinks(dt) {
    if (!this.sinks.length) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3(), n = {}
    for (let i = this.sinks.length - 1; i >= 0; i--) {
      const f = this.sinks[i], p = f.p; f.t += dt
      const k = Math.min(1, f.t / 2.4), M = this.sinkMesh[p.type], h = p.def.boxes[0][4] * 2, j = n[p.type] || 0
      if (f.t > 2.4) { this.sinks.splice(i, 1); continue }
      m.compose(v.set(p.x + Math.sin(f.t * 47) * 0.12 * (1 - k), p.y - k * k * h * 1.05, p.z + Math.cos(f.t * 53) * 0.12 * (1 - k)), q.setFromEuler(e.set(f.tx * k, p.yaw, f.tz * k, 'YXZ')), s.setScalar(p.scale))
      M.setMatrixAt(j, m); const C = M.geometry.attributes.iCol; C.setXYZW(j, 1, 1, 1, 3); C.needsUpdate = true; n[p.type] = j + 1
    }
    for (const type in this.sinkMesh) { const M = this.sinkMesh[type]; M.count = n[type] || 0; M.visible = M.count > 0; if (M.count) M.instanceMatrix.needsUpdate = true }
  }
  stepFalls(dt) {
    const F = this.falls; if (!F.list.length && !F.dirty) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), n = {}
    for (let i = F.list.length - 1; i >= 0; i--) {
      const f = F.list[i]; f.t += dt; f.w += 3.4 * Math.sin(f.a) * dt; f.a += f.w * dt
      if (f.a > 1.5) { f.a = 1.5; f.w = f.w > 0.6 ? -f.w * 0.22 : 0 }
      if (f.t > 22) F.list.splice(i, 1)
    }
    const put = (type, mtx, p) => { const M = F.mesh[type], k = n[type] || 0; if (k >= M.instanceMatrix.count) return; M.setMatrixAt(k, mtx); const C = M.geometry.attributes.iCol, c = this.batches[p.type].cols; C.setXYZW(k, c[p.bi * 4], c[p.bi * 4 + 1], c[p.bi * 4 + 2], 3); n[type] = k + 1 }
    for (const f of F.list) { const p = f.p; q.setFromAxisAngle(ax.set(f.dz, 0, -f.dx), f.a).multiply(Y.setFromAxisAngle(up, p.yaw)); m.compose(v.set(p.x, p.y + 0.2 * p.scale - Math.max(0, f.t - 17) * 0.35, p.z), q, s.setScalar(p.scale)); put(p.type, m, p) }
    for (const p of F.stumps) { m.compose(v.set(p.x, p.y, p.z), Y.setFromAxisAngle(up, p.yaw), s.setScalar(p.scale * 0.85)); put('stump', m, p) }
    for (const type in F.mesh) { const M = F.mesh[type]; M.count = n[type] || 0; M.visible = M.count > 0; if (M.count) { M.instanceMatrix.needsUpdate = true; M.geometry.attributes.iCol.needsUpdate = true } }
    F.dirty = false
  }
  setSpire(owner) { const B = this.batches.spire; B.cols.set(owner < 0 ? [1, 0.75, 0.45, 3] : [1, 1, 1, owner], 0); this.dirty = true }
  changed() { this.dirty = true; this.farDirty = true }
  update(cam, focus, t) {
    const step = Math.min(0.05, Math.max(0, t - (this.lt ?? t))); this.stepFalls(step); this.stepSinks(step); this.lt = t
    const d = cam.getWorldDirection(new THREE.Vector3())
    if (this.dirty || d.dot(this.dir) < 0.9985 || cam.position.distanceToSquared(this.pos) > 1.4) {
      this.dirty = false; this.dir.copy(d); this.pos.copy(cam.position)
      cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      const cx = cam.position.x, cz = cam.position.z, S = this.sp
      const test = (p, B) => { const r = B.R * p.scale + 1.5, q = (p.x - cx) ** 2 + (p.z - cz) ** 2; if (q > (B.view + r) ** 2) return false; S.center.set(p.x, p.y + r * 0.5, p.z); S.radius = r; return this.fr.intersectsSphere(S) }
      const st = (p, B) => (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 < (46 + B.R) ** 2
      for (const k in this.batches) { const B = this.batches[k]; this.fill(B.main, B, test); if (B.sh) this.fill(B.sh, B, st) }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    this.blades.forEach((p, i) => { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); m.compose(new THREE.Vector3(p.x - s * 1.7, p.y + 19.2, p.z - c * 1.7), q.setFromEuler(e.set(0, p.yaw, t * 0.9 + i, 'YXZ')), new THREE.Vector3(1, 1, 1)); this.bladeMesh.setMatrixAt(i, m) })
    this.bladeMesh.instanceMatrix.needsUpdate = true
  }
  fillFar() { this.farDirty = false; for (const k in this.batches) { const B = this.batches[k]; if (B.far) this.fill(B.far, B, () => true) } }
}
