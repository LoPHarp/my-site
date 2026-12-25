// Карта: рельеф, дороги, поля, посёлки. Симметрична относительно центра (поворот на 180°), поэтому честная для обеих команд.
import { fbm, noise2, smooth, sat, lerp, makeRng, clamp } from '../core/math.js'
import { HALF, CELL, GN, RAMP, WATER } from './world.js'
import { carve, riverDist, findBridges, bankUp } from './river.js'
import { TRACK_X, TRACK_Y, END } from './train.js'

const PI = Math.PI
export const FLAGS = [
  { id: 'A', x: -72, z: 108, r: 14 },
  { id: 'B', x: 92, z: 60, r: 14 },
  { id: 'C', x: 0, z: 0, r: 15 },
  { id: 'D', x: -92, z: -60, r: 14 },
  { id: 'E', x: 72, z: -108, r: 14 },
]
export const BASES = [{ x: 8, z: 206 }, { x: -8, z: -206 }]

// Панели и предметы: прочность, материал и коробки [x, y, z, полуразмеры]
const T = 0.16
// приметные постройки точек: ширина, высота, длина и доля габарита, занятая столкновением
export const LANDMARKS = { mill: [7.8, 11, 6.2, 0.4], house: [4.2, 6.2, 6.4, 0.45], house2: [5.3, 6.5, 6, 0.45], block: [8.2, 10, 7.7, 0.45], hangar: [9.6, 5.5, 5.4, 0.45], depot: [6.6, 8, 3.8, 0.45], tower: [9.5, 7.6, 7, 0.28], port: [8.8, 5, 11, 0.4] }
// прочность крупных построек: рушатся только от взрывов
const LHP = { mill: 900, house: 650, house2: 750, block: 1500, hangar: 900, depot: 800, tower: 700, port: 900 }
export const PT = {
  ...Object.fromEntries(Object.entries(LANDMARKS).map(([k, [w, h, l, f]]) => [k, { hp: LHP[k], big: 1, mat: 'stone', boxes: [[0, h / 2, 0, w * f, h / 2, l * f]] }])),
  boat: { hp: 1e9, mat: 'wood', boxes: [] },
  track: { hp: 1e9, mat: 'metal', boxes: [] },
  canopy: { hp: 1e9, mat: 'metal', boxes: [[-3.2, 1.6, -1.8, 0.14, 1.6, 0.14], [3.2, 1.6, -1.8, 0.14, 1.6, 0.14], [-3.2, 1.6, 1.8, 0.14, 1.6, 0.14], [3.2, 1.6, 1.8, 0.14, 1.6, 0.14], [0, 3.4, 0, 4, 0.2, 2.6]] },
  pump: { hp: 45, mat: 'metal', boom: 1, boxes: [[0, 0.75, 0, 0.4, 0.75, 0.3]] },
  fueltank: { hp: 140, mat: 'metal', boom: 2, boxes: [[0, 1.2, 0, 1.3, 1.2, 2.2]] },
  bridge: { hp: 1100, big: 1, bridge: 1, mat: 'stone', boxes: [[0, -0.2, 0, 3.5, 0.2, 2.05]] },
  wall: { hp: 150, mat: 'stone', wall: 1, boxes: [[0, 1.6, 0, 2, 1.6, T]] },
  window: { hp: 120, mat: 'stone', wall: 1, boxes: [[0, 0.5, 0, 2, 0.5, T], [0, 2.8, 0, 2, 0.4, T], [-1.5, 1.7, 0, 0.5, 0.7, T], [1.5, 1.7, 0, 0.5, 0.7, T]] },
  door: { hp: 120, mat: 'stone', wall: 1, boxes: [[-1.5, 1.3, 0, 0.5, 1.3, T], [1.5, 1.3, 0, 0.5, 1.3, T], [0, 2.9, 0, 2, 0.3, T]] },
  gate: { hp: 200, mat: 'metal', boxes: [[0, 2.95, 0, 2, 0.25, T]] },
  half: { hp: 90, mat: 'stone', wall: 1, boxes: [[-1.1, 0.75, 0, 0.9, 0.75, T], [0.9, 0.4, 0, 1.1, 0.4, T]] },
  mwall: { hp: 170, mat: 'metal', wall: 1, boxes: [[0, 1.6, 0, 2, 1.6, 0.1]] },
  rail: { hp: 60, mat: 'metal', boxes: [[0, 0.5, 0, 2, 0.5, 0.06]] },
  post: { hp: 1e9, mat: 'stone', boxes: [[0, 1.6, 0, 0.2, 1.6, 0.2]] },
  floor: { hp: 1e9, mat: 'wood', boxes: [[0, -0.12, 0, 2, 0.12, 2]] },
  roof: { hp: 1e9, mat: 'stone', boxes: [[0, -0.12, 0, 2, 0.12, 2]] },
  stairs: { hp: 1e9, mat: 'wood', ramp: 1, boxes: [[0, 1.6, 0, 0.75, 1.6, 2]] },
  gable: { hp: 1e9, mat: 'wood', ramp: 1, boxes: [[0, 0.9, 0, 2, 0.9, 2]] },
  base: { hp: 1e9, mat: 'stone', boxes: [[0, -0.9, 0, 2.05, 1, 2.05]] },
  rubble: { hp: 1e9, mat: 'stone', boxes: [[0, 0.3, 0, 1.4, 0.3, 1.2]] },
  crate: { hp: 60, mat: 'wood', boxes: [[0, 0.55, 0, 0.55, 0.55, 0.55]] },
  barrel: { hp: 22, mat: 'metal', boom: 1, boxes: [[0, 0.5, 0, 0.3, 0.5, 0.3]] },
  sandbag: { hp: 320, mat: 'dirt', boxes: [[0, 0.5, 0, 1.3, 0.5, 0.36]] },
  barrier: { hp: 520, mat: 'stone', boxes: [[0, 0.45, 0, 1.3, 0.45, 0.26]] },
  container: { hp: 1e9, mat: 'metal', boxes: [[0, 1.3, 0, 1.22, 1.3, 3]] },
  hedgehog: { hp: 1e9, mat: 'metal', boxes: [[0, 0.55, 0, 0.55, 0.55, 0.55]] },
  hay: { hp: 110, mat: 'hay', boxes: [[0, 0.72, 0, 0.62, 0.72, 0.75]] },
  fence: { hp: 18, mat: 'wood', see: 1, boxes: [[0, 0.5, 0, 2, 0.5, 0.07]] },
  rockS: { hp: 1e9, mat: 'stone', boxes: [[0, 0.4, 0, 0.7, 0.55, 0.6]] },
  rockL: { hp: 1e9, mat: 'stone', boxes: [[0, 1, 0, 1.7, 1.3, 1.3], [0.3, 1.2, 0.2, 1.1, 1.5, 1.6]] },
  pine: { hp: 130, mat: 'wood', tree: 1, boxes: [[0, 2.2, 0, 0.22, 2.4, 0.22]] },
  poplar: { hp: 130, mat: 'wood', tree: 1, boxes: [[0, 2.2, 0, 0.2, 2.4, 0.2]] },
  oak: { hp: 170, mat: 'wood', tree: 1, boxes: [[0, 1.6, 0, 0.3, 1.8, 0.3]] },
  wreckCar: { hp: 1e9, mat: 'metal', boxes: [[0, 0.55, 0, 0.95, 0.55, 2.1], [0, 1.2, 0.2, 0.8, 0.3, 1]] },
  wreckTank: { hp: 1e9, mat: 'metal', boxes: [[0, 0.7, 0, 1.6, 0.7, 3], [0, 1.7, 0.3, 1, 0.4, 1.3]] },
  silo: { hp: 1e9, mat: 'metal', boxes: [[0, 5, 0, 2.5, 5, 1.05], [0, 5, 0, 1.05, 5, 2.5], [0, 5, 0, 1.85, 5, 1.85]] },
  lamp: { hp: 1e9, mat: 'metal', see: 1, boxes: [[0, 2.4, 0, 0.1, 2.4, 0.1]] },
  tent: { hp: 1e9, mat: 'wood', boxes: [[-1.7, 0.9, 0, 0.12, 0.9, 3], [1.7, 0.9, 0, 0.12, 0.9, 3], [0, 0.9, 2.9, 1.7, 0.9, 0.1]] },
  turbine: { hp: 1e9, mat: 'metal', boxes: [[0, 9, 0, 0.7, 10, 0.7]] },
  ammo: { hp: 1e9, mat: 'metal', boxes: [[0, 0.4, 0, 0.6, 0.4, 0.4]] },
  spire: { hp: 1e9, mat: 'metal', boxes: [[0, 0.5, 0, 3.2, 0.6, 3.2], [0, 14, 0, 0.9, 13, 0.9]] },
  bush: { hp: 1e9, mat: 'hay', boxes: [] },
  tuft: { hp: 1e9, mat: 'hay', boxes: [] },
  berries: { hp: 1e9, mat: 'hay', boxes: [] }, plant: { hp: 1e9, mat: 'hay', boxes: [] }, flowers: { hp: 1e9, mat: 'hay', boxes: [] }, rocks: { hp: 1e9, mat: 'stone', boxes: [] },
  propane: { hp: 1e9, mat: 'metal', boxes: [] }, campfire: { hp: 1e9, mat: 'wood', boxes: [] },
  log: { hp: 200, mat: 'wood', boxes: [[0, 0.34, 0, 1.8, 0.34, 0.34]] },
  stump: { hp: 90, mat: 'wood', boxes: [[0, 0.28, 0, 0.36, 0.28, 0.36]] },
  barricade: { hp: 240, mat: 'wood', boxes: [[0, 0.66, 0, 1.5, 0.66, 0.24]] },
  tyres: { hp: 90, mat: 'dirt', boxes: [[0, 0.46, 0, 0.52, 0.46, 0.52]] },
  pipes: { hp: 1e9, mat: 'stone', boxes: [[0, 0.45, 0, 1.6, 0.45, 1.35], [0, 1.2, 0, 1.6, 0.4, 0.62]] },
  truck: { hp: 1e9, mat: 'metal', boxes: [[0, 1.15, -2.15, 1.15, 1.15, 0.95], [0, 1, 1, 1.25, 1, 2.1]] },
  bunker: { hp: 1e9, mat: 'stone', boxes: [[0, 0.55, -1.7, 2.45, 0.55, 0.25], [0, 2.02, -1.7, 2.45, 0.24, 0.25], [-2.22, 1.13, 0.05, 0.23, 1.13, 1.55], [2.22, 1.13, 0.05, 0.23, 1.13, 1.55], [-1.85, 1.13, 1.8, 0.6, 1.13, 0.2], [1.85, 1.13, 1.8, 0.6, 1.13, 0.2], [0, 2.44, 0.05, 2.65, 0.18, 2.1]] },
  stonewall: { hp: 420, mat: 'stone', boxes: [[0, 0.55, 0, 2, 0.55, 0.28]] },
  birch: { hp: 110, mat: 'wood', tree: 1, boxes: [[0, 2.2, 0, 0.17, 2.3, 0.17]] },
  deadtree: { hp: 110, mat: 'wood', tree: 1, boxes: [[0, 1.8, 0, 0.24, 1.9, 0.24]] },
  stall: { hp: 80, mat: 'wood', boxes: [[0, 0.5, 0, 1.25, 0.5, 0.45]] },
  well: { hp: 1e9, mat: 'stone', boxes: [[0, 0.5, 0, 0.85, 0.5, 0.85]] },
  cart: { hp: 150, mat: 'wood', boxes: [[0, 0.75, 0, 0.8, 0.45, 1.45]] },
  pad: { hp: 1e9, mat: 'stone', boxes: [] },
}

const ROADS = [
  [[8, 232], [8, 206], [-6, 176], [-40, 140], [-72, 108], [-62, 72], [-34, 34], [0, 0]],
  [[8, 206], [34, 170], [76, 128], [94, 92], [92, 60], [66, 30], [30, 10], [0, 0]],
  [[-72, 108], [-108, 66], [-114, 34], [-112, -10], [-92, -60]],
]
const WHEAT = [ // x, z, поворот, полуширина, полудлина
  [4, 66, 0.25, 34, 19], [28, 122, -0.35, 30, 18], [-124, 112, 0.15, 22, 28], [146, 74, 0.1, 24, 30], [-24, 160, 0.4, 20, 12],
]
// воронки: x, z, радиус, глубина
const CRATERS = [
  [-30, 58, 7.5, 2.1], [26, 44, 9, 2.6], [-56, 38, 5.5, 1.5], [54, 92, 6.5, 1.8], [-100, 42, 8, 2.4], [46, 14, 6, 1.7], [-20, 128, 7, 2],
  [62, 150, 8, 2.2], [120, 28, 10, 2.8], [-150, 78, 9, 2.6], [-12, 40, 5.5, 1.3], [-44, 12, 6.5, 1.8], [128, 96, 7, 2],
]
const TRENCHES = [[[-46, 32], [-22, 50], [4, 54]], [[38, 78], [60, 98], [66, 112]], [[-132, 36], [-104, 24]]]
// холмы: x, z, радиус, высота
const HILLS = [
  [-104, 156, 28, 5.5], [116, 134, 26, 5], [-150, 34, 24, 4.6], [-82, 32, 19, 3.6], [50, 62, 15, 2.8], [146, 160, 32, 8], [-156, 172, 30, 7],
  [48, 168, 20, 4], [150, 30, 24, 5], [-40, 84, 14, 2.4],
]
// хутора: x, z, поворот, стиль, разрушенность
const FARMS = [[-78, 166, 0.5, 1, 0.1], [142, 116, -0.9, 0, 0.2], [44, 96, 0.35, 4, 0.55], [-84, 18, 1.9, 2, 0.45], [-150, 126, 2.6, 1, 0.15], [56, 36, -0.4, 4, 0.6]]
const BUNKERS = [[-24, 76, 0.25], [70, 26, -0.6], [-128, -12, 1.2], [34, 134, 0.1]]
const BARRICADES = [[-38, 70, 0.4], [14, 56, -0.15], [42, 36, -0.8], [-50, 22, 1.0], [-14, 66, 0.1], [62, 80, -1.0], [-86, 73, 0.7], [114, 46, -1.35], [-10, 150, 0.2], [-129, 46, 1.45], [20, 74, 0.5]]
// где стоит техника: вокруг ничего не растёт и не строится
const SPOTS = [['buggy', 0, 188, 0.2], ['buggy', 18, 189, -0.2], ['tank', -8, 196, 0.1], ['heli', 32, 200, 0.2], ['buggy', -60, 120, 5.5], ['tank', 76, 64, 0],
  ['moto', -8, 186, 0.1], ['moto', 25, 188, -0.3], ['quad', -15, 189, 0.3], ['apc', -18, 198, 0.15], ['plane', -36, 212, 0], ['quad', -84, 91, 5.6], ['moto', 66, 68, 0.6]]
// пулемётные гнёзда: ничьи, садится кто угодно. Задаются для одной половины
const NESTS = [[-62, 94, 0.3], [74, 39, -0.5], [6, -20, 0.7], [-14, 174, 0]]
const WHEEL_SPOTS = SPOTS.map(([, x, z]) => [x, z, 6]).concat(NESTS.map(([x, z]) => [x, z, 4]))

const mirror = (list) => list.concat(list.map((p) => p.map(([x, z]) => [-x, -z])))

export function buildMap(world, opt = {}) {
  const seed = opt.seed || 7
  const rng = makeRng(seed)
  const roads = mirror(ROADS)
  const wheat = WHEAT.concat(WHEAT.map(([x, z, r, a, b]) => [-x, -z, r, a, b]))
  const segs = []
  for (const r of roads) for (let i = 0; i < r.length - 1; i++) segs.push([...r[i], ...r[i + 1]])
  const roadDist = (x, z) => {
    let b = 1e9
    for (const [ax, az, bx, bz] of segs) {
      const dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
      const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2
      if (d < b) b = d
    }
    return Math.sqrt(b)
  }

  // --- рельеф ---
  const raw = (x, z) => {
    const n = (a, b) => fbm(a / 95, b / 95, 4, seed)
    let h = (n(x, z) + n(-x, -z)) * 11 + 1.5
    // пруды
    for (const s of [1, -1]) { const d = Math.hypot(x - s * -162, z - s * 18); h = lerp(-3.6, h, smooth(16, 46, d)) }
    const e = Math.max(Math.abs(x), Math.abs(z)) + noise2(x / 40, z / 40, 5) * 10
    h += Math.max(0, e - 214) ** 1.5 * 0.16
    return h
  }
  const flats = [
    ...FLAGS.map((f) => ({ x: f.x, z: f.z, r0: f.id === 'C' ? 26 : 34, r1: f.id === 'C' ? 52 : 58, y: f.id === 'C' ? 3.2 : 0 })),
    ...BASES.map((b) => ({ x: b.x, z: b.z, r0: 34, r1: 52, y: 0 })),
  ]
  for (const f of flats) {
    if (!f.y) { let s = 0, c = 0; for (let a = 0; a < 6.28; a += 0.5) for (const r of [0, 14, 28]) { s += raw(f.x + Math.cos(a) * r, clamp(f.z + Math.sin(a) * r, -205, 205)); c++ } f.y = Math.max(1, s / c) }
  }
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF
    let h = raw(x, z)
    for (const f of flats) h = lerp(f.y, h, smooth(f.r0, f.r1, Math.hypot(x - f.x, z - f.z)))
    world.h[j * GN + i] = h
  }
  // дороги слегка выравнивают землю
  const copy = world.h.slice()
  for (let j = 2; j < GN - 2; j++) for (let i = 2; i < GN - 2; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, d = roadDist(x, z)
    if (d < 9) {
      let s = 0
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) s += copy[(j + b) * GN + i + a]
      world.h[j * GN + i] = lerp(s / 25, copy[j * GN + i], smooth(3, 9, d))
    }
  }

  // --- воронки, траншеи и холмы: задаются для одной половины и зеркалятся ---
  // взлётная полоса у базы: ровная, без деревьев
  const strip = (x, z) => sat((11 - Math.abs(Math.abs(x + (z < 0 ? -36 : 36)))) / 5) * sat((Math.abs(z) - 134) / 14) * sat((226 - Math.abs(z)) / 8)
  const calm = (x, z) => { // 0 возле флагов, баз и дорог: там рельеф не трогаем
    let k = smooth(4.5, 11, roadDist(x, z)) * (1 - strip(x, z))
    for (const f of flats) k *= smooth(f.r0 * 0.8, f.r0 * 1.15, Math.hypot(x - f.x, z - f.z))
    return k
  }
  const reserved = [...WHEEL_SPOTS, ...FARMS.map(([x, z]) => [x, z, 15])]
  const free = (x, z, r) => reserved.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar + r)
  const craters = CRATERS.slice()
  for (let i = 0, k = 0; k < 30 && i < 600; i++) {
    const x = rng.range(-190, 190), z = rng.range(8, 190), r = rng.range(4.2, 6.5)
    if (calm(x, z) < 0.95 || !free(x, z, r) || craters.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + r + 3)) continue
    craters.push([x, z, r, rng.range(0.8, 1.4)]); k++
  }
  world.craters = craters.concat(craters.map(([x, z, r, d]) => [-x, -z, r, d]))
  const trenches = TRENCHES.concat(TRENCHES.map((l) => l.map(([x, z]) => [-x, -z])))
  const hills = HILLS.concat(HILLS.map(([x, z, r, h]) => [-x, -z, r, h]))
  // земляные трамплины: пологий разгон и крутой сход. Ставятся там, где ровно и пусто
  const kicks = []
  const open = (x, z, yaw) => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw), hAt = (d) => world.height(x + fx * d, z + fz * d); if (hAt(0) - hAt(-20) > 0.5 || hAt(14) - hAt(0) > 0.5) return false; for (const d of [-12, -6, 0, 6, 14, 22]) { const px = x + fx * d, pz = z + fz * d; if (calm(px, pz) < 0.9 || !free(px, pz, 2) || craters.some(([cx, cz, r]) => Math.hypot(px - cx, pz - cz) < r + 3)) return false } return !kicks.some(([kx, kz]) => Math.hypot(kx - x, kz - z) < 34) }
  const kr = makeRng(seed + 5)
  for (const [x0, z0] of [[20, 138], [-45, 100]]) { // первые два недалеко от базы, чтобы их сразу было видно
    for (let t = 0; t < 500; t++) { const d = Math.sqrt(t) * 2.2, a = t * 2.4, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d, yaw = (t % 5 - 2) * 0.3; if (open(x, z, yaw)) { kicks.push([x, z, yaw]); break } }
  }
  for (let t = 0; kicks.length < 8 && t < 900; t++) { const x = kr.range(-185, 185), z = kr.range(10, 185), yaw = kr.range(-3.14, 3.14); if (open(x, z, yaw)) kicks.push([x, z, yaw]) }
  world.kicks = kicks.concat(kicks.map(([x, z, yaw]) => [-x, -z, yaw + PI]))
  const scar = new Float32Array(GN * GN)
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, id = j * GN + i, k = calm(x, z), base = world.h[id]
    let up = (noise2(x / 13, z / 13, 21) + noise2(-x / 13, -z / 13, 21)) * 0.34 // мелкие неровности
    for (const [hx, hz, r, h] of hills) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1) up += h * 0.5 * (1 + Math.cos(d * PI)) * (0.85 + 0.15 * noise2(x / 7, z / 7, 33)) }
    let down = 0, rim = 0
    for (const [cx, cz, r, d] of world.craters) {
      const q = Math.hypot(x - cx, z - cz) / r
      if (q >= 1.5) continue
      if (q < 1) { down = Math.max(down, d * (1 - q * q)); scar[id] = Math.max(scar[id], 1 - smooth(0.6, 1, q)) }
      rim = Math.max(rim, d * 0.24 * sat(1 - Math.abs(q - 1.05) / 0.45))
    }
    for (const l of trenches) for (let s = 0; s < l.length - 1; s++) {
      const [ax, az] = l[s], [bx, bz] = l[s + 1], dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t)
      if (d < 5.5) { down = Math.max(down, 1.55 * (1 - smooth(1.8, 4.6, d))); scar[id] = Math.max(scar[id], 1 - smooth(2.6, 4.8, d)) }
      rim = Math.max(rim, 0.4 * sat(1 - Math.abs(d - 4.8) / 1.6))
    }
    scar[id] *= k
    for (const [kx, kz, yaw] of world.kicks) {
      const dx = x - kx, dz = z - kz; if (dx * dx + dz * dz > 100) continue
      const u = -dx * Math.sin(yaw) - dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))
      const hk = 2.3 * (u < -7.5 || u > 1.8 ? 0 : u <= 0 ? ((u + 7.5) / 7.5) ** 1.25 : 1 - u / 1.8) * sat((4.2 - side) / 1.4)
      if (hk > 0) { up += hk; scar[id] = Math.max(scar[id], sat(hk) * 0.85) }
    }
    let h = base + (up + rim - down) * k
    if (down && base > WATER + 0.4) h = Math.max(h, WATER + 0.35) // воронки не должны превращаться в лужи без воды
    world.h[id] = h
  }
  // полоса лежит на высоте базы
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, s = strip(x, z)
    if (s > 0) world.h[j * GN + i] = lerp(world.h[j * GN + i], flats[z > 0 ? 5 : 6].y, smooth(0, 1, s))
  }

  // река режет всё остальное
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) world.h[j * GN + i] = carve(i * CELL - HALF, j * CELL - HALF, world.h[j * GN + i])
  world.bridges = findBridges(world, roads)
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) world.h[j * GN + i] = bankUp(i * CELL - HALF, j * CELL - HALF, world.h[j * GN + i], world.bridges)

  // насыпь под железную дорогу: ровная полоса у восточного края, реку поезд переезжает по мосту
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, d = Math.abs(x - TRACK_X)
    if (d < 11 && riverDist(x, z) > 7.5) world.h[j * GN + i] = lerp(TRACK_Y - 0.1, world.h[j * GN + i], smooth(3.5, 11, d))
  }

  // --- маски покрытия: дорога, пшеница, утоптанная земля ---
  const splat = new Uint8Array(GN * GN * 4)
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, k = (j * GN + i) * 4
    const rd = roadDist(x, z) + noise2(x / 5, z / 5, 9) * 0.8
    let dirt = 0
    for (const f of flats) dirt = Math.max(dirt, 1 - smooth(f.r0 * 0.45, f.r0 * 0.95, Math.hypot(x - f.x, z - f.z) + noise2(x / 9, z / 9, 3) * 7))
    let w = 0
    for (const [wx, wz, r, a, b] of wheat) {
      const c = Math.cos(r), s = Math.sin(r), dx = x - wx, dz = z - wz, lx = dx * c - dz * s, lz = dx * s + dz * c
      w = Math.max(w, sat((a - Math.abs(lx)) / 2.5) * sat((b - Math.abs(lz)) / 2.5))
    }
    dirt = Math.max(dirt, scar[j * GN + i])
    const st = strip(x, z)
    w *= smooth(4, 6.5, rd) * (1 - sat(dirt * 2)) * (1 - st) * smooth(10, 13, riverDist(x, z))
    splat[k] = 255 * Math.max(1 - smooth(2.2, 4.6, rd), sat(st * 2 - 0.8)); splat[k + 1] = 255 * w; splat[k + 2] = 255 * dirt; splat[k + 3] = 255
  }
  world.splat = splat
  const sample = (ch) => (x, z) => splat[(clamp(Math.round((z + HALF) / CELL), 0, GN - 1) * GN + clamp(Math.round((x + HALF) / CELL), 0, GN - 1)) * 4 + ch] / 255
  world.roadAt = sample(0); world.wheatAt = sample(1); world.dirtAt = sample(2)

  // --- панели ---
  const panels = [], buildings = []
  world.panels = panels; world.buildings = buildings; world.lamps = []
  const put = (type, x, y, z, yaw = 0, o = {}) => {
    const t = PT[type], sc = o.scale || 1
    const p = { id: panels.length, type, x, y, z, yaw, hp: t.hp, max: t.hp, mat: t.mat, alive: true, cols: [], bld: o.bld || null, tint: o.tint ?? rng(), scale: sc, style: o.style || 0, def: t }
    panels.push(p)
    const c = Math.cos(yaw), s = Math.sin(yaw)
    for (const [bx, by, bz, hx, hy, hz] of t.boxes) {
      p.cols.push(world.addBox({ x: x + (bx * c + bz * s) * sc, y: y + by * sc, z: z + (-bx * s + bz * c) * sc, hx: hx * sc, hy: hy * sc, hz: hz * sc, yaw, kind: t.ramp ? RAMP : 0, mat: t.mat, panel: p, see: t.see }))
    }
    if (type === 'lamp') world.lamps.push({ x: x - s * 0.9, y: y + 4.6, z: z - c * 0.9 })
    return p
  }
  const gy = (x, z) => world.height(x, z)
  const drop = (type, x, z, yaw = 0, o) => riverDist(x, z) < 8 || Math.abs(x - TRACK_X) < 5 ? null : put(type, x, gy(x, z) + ((o && o.dy) || 0), z, yaw, o)

  // Дом из клеток 4×4 м
  const H0 = 3.2
  function house(bx, bz, yaw, o) {
    const { w = 2, d = 2, floors = 1, style = 0, roof = 'gable', ruin = 0, open = 0, wall = 'wall' } = o
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const X = (lx, lz) => bx + lx * c + lz * s, Z = (lx, lz) => bz - lx * s + lz * c
    let y0 = -1e9
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) y0 = Math.max(y0, gy(X(a * w * 2, b * d * 2), Z(a * w * 2, b * d * 2)))
    y0 += 0.12
    const bld = { id: buildings.length, x: bx, y: y0, z: bz, r: Math.hypot(w, d) * 2.4, walls: 0, lost: 0, panels: [], down: false, h: floors * 3.2, w: w * 4, d: d * 4, yaw }
    buildings.push(bld)
    const add = (type, lx, ly, lz, ry = 0) => { const p = put(type, X(lx, lz), y0 + ly, Z(lx, lz), yaw + ry, { bld, style, tint: rng() }); p.lx = lx; p.lz = lz; p.fl = Math.round(ly / H0); bld.panels.push(p); if (p.def.wall) bld.walls++; return p }
    const H = 3.2, hx = w * 2, hz = d * 2
    const stair = floors > 1 || o.roofAccess
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) add('base', i * 4 - hx + 2, 0, j * 4 - hz + 2)
    for (let f = 0; f < floors; f++) {
      const broken = ruin * (f + 1) / floors
      for (const [px, pz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) if (f === 0 || rng() > broken) add('post', px, f * H, pz)
      const side = (lx, lz, ry, idx, n, front) => {
        let t = rng() < 0.55 ? 'window' : wall
        if (f === 0 && front && idx === (n >> 1)) t = open ? 'gate' : 'door'
        else if (open && f === 0 && front) t = 'gate'
        else if (rng() < broken) t = rng() < 0.45 ? null : 'half'
        if (wall === 'mwall' && t === 'window' && f === 0) t = 'mwall'
        if (o.low && f > 0) t = 'rail'
        if (t) add(t, lx, f * H, lz, ry)
      }
      for (let i = 0; i < w; i++) { side(i * 4 - hx + 2, -hz, 0, i, w, 1); side(i * 4 - hx + 2, hz, PI, i, w, floors > 1 || open || w > 2 || d > 2) }
      for (let j = 0; j < d; j++) { side(-hx, j * 4 - hz + 2, PI / 2, j, d, 0); side(hx, j * 4 - hz + 2, -PI / 2, j, d, 0) }
      // перекрытие с дырой под лестницу
      const top = f === floors - 1, si = f % 2 ? 0 : w - 1
      const need = stair && (!top || (o.roofAccess && roof === 'flat'))
      if (need) add('stairs', si * 4 - hx + 2 + (f % 2 ? -1 : 1) * 1.05, f * H, (f % 2 ? -1 : 1) * (hz - 2), f % 2 ? 0 : PI)
      if (!top || roof === 'flat') for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
        if (need && i === si && j === (f % 2 ? 0 : d - 1)) continue
        if (o.hollow && !top) continue
        if (top && rng() < ruin * 0.5) continue
        add(top ? 'roof' : 'floor', i * 4 - hx + 2, (f + 1) * H, j * 4 - hz + 2)
      }
    }
    if (roof === 'gable') for (let i = 0; i < w; i++) {
      // скаты встречаются по оси Z, глубина дома кратна двум клеткам
      for (let j = 0; j < d; j += 2) { add('gable', i * 4 - hx + 2, floors * H, -hz + 2, 0); add('gable', i * 4 - hx + 2, floors * H, hz - 2, PI) }
    }
    if (roof === 'flat' && o.roofAccess) {
      for (let i = 0; i < w; i++) { add('rail', i * 4 - hx + 2, floors * H, -hz); add('rail', i * 4 - hx + 2, floors * H, hz) }
      for (let j = 0; j < d; j++) { add('rail', -hx, floors * H, j * 4 - hz + 2, PI / 2); add('rail', hx, floors * H, j * 4 - hz + 2, PI / 2) }
    }
    return bld
  }

  // Каждый объект ставится дважды: у нас и зеркально у противника
  const both = (fn) => { fn(1); fn(-1) }
  both((m) => {
    const a = m > 0 ? 0 : PI
    const D = (type, x, z, yaw = 0, o) => drop(type, m * x, m * z, yaw + a, o)
    const Hs = (x, z, yaw, o) => house(m * x, m * z, yaw + a, o)
    // Точки A и E: посёлок
    const vx = -72, vz = 108
    Hs(vx - 21, vz - 9, 0.25, { w: 3, d: 2, floors: 2, style: 0, ruin: 0.12 })
    Hs(vx + 20, vz - 14, -0.35, { w: 2, d: 2, floors: 1, style: 1 })
    Hs(vx + 4, vz + 25, 3.0, { w: 3, d: 2, floors: 2, style: 2, ruin: 0.3 })
    Hs(vx + 27, vz + 13, -1.3, { w: 2, d: 2, floors: 2, style: 0, ruin: 0.1 })
    Hs(vx - 24, vz + 18, 1.2, { w: 2, d: 2, floors: 1, style: 1, ruin: 0.55, roof: 'flat' })
    Hs(vx - 2, vz - 29, 0.05, { w: 2, d: 2, floors: 1, style: 2 })
    for (const [x, z, y] of [[6, 5, 0.9], [-7, 6, -0.6], [-5, -8, 0.5], [9, -5, 2.2]]) D('sandbag', vx + x, vz + z, y)
    D('wreckCar', vx + 11, vz + 6, 0.8); D('wreckCar', vx - 13, vz + 3, 2.4)
    D('barrel', vx + 14, vz - 3); D('barrel', vx + 14.8, vz - 2.4); D('barrel', vx - 10, vz + 14); D('barrel', vx + 1, vz - 21)
    D('crate', vx - 11, vz - 4, 0.3); D('crate', vx - 11.4, vz - 2.7, 0.1); D('crate', vx - 11.2, vz - 3.3, 0.5, { dy: 1.1 }); D('crate', vx + 5, vz + 15, 0.4)
    for (let i = 0; i < 4; i++) D('fence', vx - 34 + i * 4.05, vz - 24, 0); for (let i = 0; i < 4; i++) D('fence', vx + 36, vz - 10 + i * 4.05, PI / 2)
    D('lamp', vx + 7.5, vz - 11, 2.4); D('lamp', vx - 9.5, vz + 10, -0.8); D('lamp', vx + 15, vz + 17, 0.4)
    D('oak', vx - 9, vz - 15); D('oak', vx + 13, vz + 27); D('poplar', vx + 33, vz - 1); D('poplar', vx + 35, vz + 4); D('oak', vx - 33, vz + 5)
    // Точки B и D: завод
    const wx = 92, wz = 60
    Hs(wx + 22, wz - 4, PI / 2, { w: 4, d: 3, floors: 2, style: 3, roof: 'flat', open: 1, wall: 'mwall', hollow: 1, ruin: 0.18 })
    Hs(wx - 20, wz + 16, 0.1, { w: 2, d: 2, floors: 3, style: 3, roof: 'flat', roofAccess: 1, ruin: 0.12 })
    D('silo', wx + 2, wz + 25); D('silo', wx + 8.4, wz + 26.5); D('silo', wx + 14, wz + 24)
    for (const [x, z, y, dy] of [[-12, -12, 0.2, 0], [-12.4, -12, 0.15, 2.6], [-22, -6, 1.5, 0], [3, -19, 1.4, 0], [10, -21, 1.65, 0], [6.4, -20, 1.52, 2.6], [-6, 14, 1.2, 0]]) D('container', wx + x, wz + z, y, { dy })
    for (const [x, z, y] of [[7, 5, 0.9], [-7, 4, 2.4], [5, -8, 0.3], [-5, -7, -0.7]]) D('barrier', wx + x, wz + z, y)
    for (const [x, z] of [[11, 9], [11.8, 9.4], [11.3, 10.2], [-15, -4], [-2, 20], [15, -14], [15.8, -13.6]]) D('barrel', wx + x, wz + z)
    D('crate', wx - 9, wz + 9, 0.2); D('crate', wx - 7.7, wz + 9.3, 0.5); D('crate', wx + 26, wz - 1, 0.1); D('crate', wx + 21, wz - 8, 0.7); D('crate', wx + 22.2, wz - 8.2, 0.2)
    D('lamp', wx + 9, wz - 12, 0.6); D('lamp', wx - 10, wz + 1, 2); D('lamp', wx + 2, wz + 15, 3); D('wreckTank', wx - 3, wz - 24, 0.9)
    // Центр: шпиль на холме
    Hs(-17, 12, 0.7, { w: 2, d: 2, floors: 1, style: 4, roof: 'flat', ruin: 0.6 })
    Hs(20, 15, -0.75, { w: 2, d: 2, floors: 2, style: 4, roof: 'flat', ruin: 0.55, low: 1 })
    for (const [x, z, y] of [[8, 7, 0.8], [-1, 10.5, 0.05], [-9.5, 5, -1.1], [12, 1, 1.5]]) D('barrier', x, z, y)
    for (const [x, z, y] of [[4, 17, 0.2], [14, 9, 0.9], [-13, 2.4, 1.4]]) D('sandbag', x, z, y)
    D('hedgehog', 5, 24, 0.4); D('hedgehog', -8, 23, 1); D('hedgehog', 24, 4, 0.7); D('wreckTank', -26, 26, 0.5); D('wreckCar', 27, 24, 2)
    D('lamp', 6, 14.5, 0.2); D('lamp', 15, -4, 1.8); D('barrel', -14, 7); D('barrel', 17, 8)
    // База
    const bx = 8, bz = 206
    D('tent', bx - 18, bz + 6, 0.3); D('tent', bx - 25, bz - 2, 0.6); D('tent', bx + 27, bz + 10, -0.5); D('campfire', bx - 21, bz + 2, 0); D('propane', bx - 15, bz + 9, 1)
    D('container', bx + 39, bz - 5, 0.5); D('container', bx - 9, bz + 16, 1.57); D('container', bx + 6, bz + 17, 1.57)
    for (let i = -2; i <= 2; i++) if (i) D('barrier', bx + i * 7, bz - 24, 0)
    D('lamp', bx - 11, bz - 10, 2.6); D('lamp', bx + 14, bz - 14, 3.4); D('lamp', bx + 1, bz + 11, 0)
    D('ammo', bx - 6, bz + 5, 0.3)
    D('ammo', vx + 3.5, vz - 11, 0.4); D('ammo', wx - 9, wz - 5, 1.2); D('ammo', -6, 14, 0.4)
    // Дозорные вышки у полей
    Hs(-14, 96, 0.2, { w: 1, d: 2, floors: 3, style: 3, roof: 'flat', roofAccess: 1, low: 1 })
    Hs(132, 6, 1.1, { w: 2, d: 2, floors: 1, style: 1, ruin: 0.4 })
    Hs(-134, 62, 2, { w: 2, d: 2, floors: 1, style: 2, ruin: 0.2 })
    // Хутора, блиндажи и посты между точками
    for (const [fx, fz, yaw, style, ruin] of FARMS) {
      Hs(fx, fz, yaw, { w: 2, d: 2, floors: 1, style, ruin })
      const c = Math.cos(yaw), s = Math.sin(yaw), at = (type, lx, lz, ry = 0, o) => D(type, fx + lx * c + lz * s, fz - lx * s + lz * c, yaw + ry, o)
      at('stonewall', -7.5, -3, PI / 2); at('stonewall', -7.5, 1.2, PI / 2); at('stonewall', -4.5, 7.4); at('stonewall', 4.6, 7.4)
      at('crate', 5.6, -2.4, 0.3); at('barrel', 5.8, -1); at('cart', 7.5, 3.4, 0.5); at('stump', -6.2, 9.4)
    }
    for (const [x, z, yaw] of BUNKERS) {
      D('bunker', x, z, yaw)
      const c = Math.cos(yaw), s = Math.sin(yaw), at = (type, lx, lz, ry = 0) => D(type, x + lx * c + lz * s, z - lx * s + lz * c, yaw + ry)
      at('sandbag', -4.6, -1.4, 0.5); at('sandbag', 4.6, -1.4, -0.5); at('crate', 0.8, 3.6, 0.4)
    }
    // Баррикады: заслон, мешки, покрышки и ящики
    BARRICADES.forEach(([x, z, yaw], i) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), at = (type, lx, lz, ry = 0, o) => D(type, x + lx * c + lz * s, z - lx * s + lz * c, yaw + ry, o)
      at('barricade', 0, 0); at(i % 2 ? 'sandbag' : 'barricade', 3.1, 0.5, -0.25); at('tyres', -2.3, 0.1); at(i % 3 ? 'crate' : 'barrel', -2.2, 1.4, 0.4)
      if (i % 3 === 0) at('hedgehog', 0.6, -2.6, 0.7)
    })
    for (const [x, z, yaw] of [[-31, 49, 0.8], [2, 25, 1.57], [55, 93, -0.6], [-98, 30, 0.1]]) D('pipes', x, z, yaw)
    D('truck', -26, 64, 0.9); D('truck', 43, 31, -1.9); D('truck', 100, 104, 0.4)
    // Мелочь в посёлке и на заводе
    D('well', vx + 1, vz + 9, 0.3); D('stall', vx + 13, vz - 3, 0.4); D('stall', vx - 16, vz + 8, 3.6); D('cart', vx + 16, vz + 4, 1.9)
    for (const [x, z] of [[-9, 8], [-10.2, 8.6], [22, 12]]) D('tyres', wx + x, wz + z)
    D('pipes', wx - 25, wz - 1, 0.3); D('truck', wx + 14, wz + 6, 2.2)
    // Мешки по краю траншей
    for (const l of TRENCHES) for (let s = 0; s < l.length - 1; s++) {
      const [ax, az] = l[s], [bx, bz] = l[s + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L
      for (let t = 4; t < L - 2; t += 7.5) { const x = ax + ux * t + uz * 4.4, z = az + uz * t - ux * 4.4; if (roadDist(x, z) > 5) D('sandbag', x, z, Math.atan2(-uz, ux)) }
    }
    // Ветряки
    D('turbine', -178, 148, 0.5); D('turbine', 172, 142, 0.9); D('turbine', 60, 186, 0.7)
  })
  // у каждой точки своё лицо: постройки ставятся на свободные ровные места вокруг круга захвата
  const marks = []
  const spot = (f, rad) => {
    for (let r = f.r + rad + 1; r < 62; r += 2) for (let k = 0; k < 24; k++) {
      const a = (k / 24) * PI * 2 + f.z, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r
      if (Math.abs(x) > 215 || Math.abs(z) > 215 || roadDist(x, z) < rad + 2 || strip(x, z) > 0 || riverDist(x, z) < rad + 9 || Math.abs(x - TRACK_X) < rad + 4) continue
      const hs = [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]].map(([dx, dz]) => gy(x + dx, z + dz))
      if (Math.min(...hs) < WATER + 0.4 || Math.max(...hs) - Math.min(...hs) > 1.6) continue
      if (world.panels.some((p) => Math.hypot(p.x - x, p.z - z) < rad + 1.8) || buildings.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + rad)) continue
      if (WHEEL_SPOTS.some(([sx, sz, sr]) => [1, -1].some((m) => Math.hypot(x - m * sx, z - m * sz) < sr + rad)) || world.kicks.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < rad + 9)) continue
      return [x, z, Math.atan2(f.x - x, f.z - z), Math.min(...hs)]
    }
    return null
  }
  const place = (f, type) => {
    const [w, , l] = LANDMARKS[type], rad = Math.hypot(w, l) * 0.42, s = spot(f, rad)
    if (!s) return
    put(type, s[0], s[3], s[1], s[2]); marks.push([s[0], s[1], rad])
  }
  const [fa, fb, , fd, fe] = FLAGS
  // A: деревня с мельницей; B: завод; D: порт; E: укрепрайон с вышками и крытыми ходами
  for (const t of ['mill', 'house', 'house2']) place(fa, t)
  for (const t of ['hangar', 'depot', 'block']) place(fb, t)
  for (const t of ['port', 'house', 'depot']) place(fd, t)
  for (const t of ['tower', 'tower', 'hangar']) place(fe, t)
  for (let n = 0; n < 2; n++) {
    const s = spot(fe, 7)
    if (!s) break
    const [x, z, yaw, y] = s, c = Math.cos(yaw), sn = Math.sin(yaw), at = (type, lx, ly, lz, ry) => put(type, x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c, yaw + ry)
    for (const lz of [-4, 0, 4]) { at('mwall', -1.9, 0, lz, PI / 2); at('mwall', 1.9, 0, lz, PI / 2); at('roof', 0, 3.3, lz, 0) }
    marks.push([x, z, 7])
  }
  put('spire', 0, gy(0, 0), 0, 0)
  // пути: звенья по 8 м, над водой на опорах
  for (let z = -END + 10; z <= END - 10; z += 8) put('track', TRACK_X, TRACK_Y, z, 0)
  // заправка у дороги, такая же на другой половине: колонки и цистерна взрываются
  const gas = spot({ x: -140, z: 44, r: 0 }, 8)
  if (gas) {
    const [x, z, yaw] = gas, y = gy(x, z)
    // ровная площадка под навесом и колонками
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const wx = i * CELL - HALF, wz = j * CELL - HALF, d = Math.min(Math.hypot(wx - x, wz - z), Math.hypot(wx + x, wz + z))
      if (d < 13) world.h[j * GN + i] = lerp(y, world.h[j * GN + i], smooth(8, 13, d))
    }
    for (const m of [1, -1]) {
      const c = Math.cos(yaw + (m < 0 ? PI : 0)), sn = Math.sin(yaw + (m < 0 ? PI : 0)), at = (type, lx, lz) => put(type, m * x + lx * c + lz * sn, y, m * z - lx * sn + lz * c, yaw + (m < 0 ? PI : 0), { tint: 0.5 })
      put('canopy', m * x, y, m * z, yaw + (m < 0 ? PI : 0), { tint: 0.5 })
      at('pump', -1.6, 0); at('pump', 1.6, 0); at('fueltank', 6.6, -0.5); at('barrel', -5, 2); at('barrel', -5.6, 1.4)
    }
    marks.push([x, z, 9], [-x, -z, 9])
  }

  // мосты: настил из кусков по 4 м, каждый можно взорвать
  for (const b of world.bridges) {
    const n = Math.ceil(b.len / 4), ux = Math.sin(b.yaw), uz = Math.cos(b.yaw)
    for (let i = 0; i < n; i++) { const s = -b.len / 2 + 2 + i * ((b.len - 4) / Math.max(1, n - 1)); put('bridge', b.x + ux * s, b.y, b.z + uz * s, b.yaw) }
  }

  // Россыпь: сено на пшенице, лес, камни, кусты
  const clear = (x, z, r) => {
    if (roadDist(x, z) < r + 3 || strip(x, z) > 0 || riverDist(x, z) < 9 + r || Math.abs(x - TRACK_X) < 5 + r || !free(x, z, r) || world.kicks.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < 14 + r)) return false
    for (const f of FLAGS) if (Math.hypot(x - f.x, z - f.z) < 40) return false
    for (const b of BASES) if (Math.hypot(x - b.x, z - b.z) < 42) return false
    for (const b of buildings) if (Math.hypot(x - b.x, z - b.z) < b.r + r + 1) return false
    if (marks.some(([mx, mz, mr]) => Math.hypot(x - mx, z - mz) < mr + r)) return false
    return gy(x, z) > WATER + 0.3
  }
  const dens = opt.density ?? 1
  const scatter = (count, fn) => { for (let i = 0, k = 0; k < count && i < count * 14; i++) { const x = rng.range(-222, 222), z = rng.range(4, 222); if (fn(x, z)) k++ } }
  const pair = (type, x, z, yaw, o) => { drop(type, x, z, yaw, o); drop(type, -x, -z, yaw + PI, o) }
  scatter(26, (x, z) => { if (world.wheatAt(x, z) < 0.9 || !clear(x, z, 1)) return false; pair('hay', x, z, rng() * 6); return true })
  scatter(290 * dens, (x, z) => {
    const f = fbm(x / 60, z / 60, 2, 40) + smooth(120, 215, Math.max(Math.abs(x), z)) * 0.42
    if (f < 0.22 + rng() * 0.25 || world.wheatAt(x, z) > 0.05 || !clear(x, z, 1.5)) return false
    const t = noise2(x / 45, z / 45, 61) > 0.34 ? 'birch' : noise2(x / 70, z / 70, 60) > 0 ? 'pine' : rng() < 0.6 ? 'oak' : 'poplar'
    pair(t, x, z, rng() * 6, { scale: rng.range(0.85, 1.45) }); return true
  })
  scatter(64, (x, z) => { if (!clear(x, z, 2) || world.wheatAt(x, z) > 0.1) return false; pair(rng() < 0.55 ? 'rockL' : 'rockS', x, z, rng() * 6, { scale: rng.range(0.8, 1.4) }); return true })
  // кусты растут группами
  scatter(120 * dens, (x, z) => {
    if (!clear(x, z, 1) || world.wheatAt(x, z) > 0.1) return false
    pair('bush', x, z, rng() * 6, { scale: rng.range(0.7, 1.5) })
    for (let i = (rng() * 3) | 0; i > 0; i--) { const a = rng() * 6.28, bx = x + Math.cos(a) * rng.range(1.2, 2.6), bz = z + Math.sin(a) * rng.range(1.2, 2.6); if (clear(bx, bz, 0.5)) pair('bush', bx, bz, rng() * 6, { scale: rng.range(0.55, 1) }) }
    return true
  })
  scatter(520 * dens, (x, z) => { if (world.wheatAt(x, z) > 0.05 || world.dirtAt(x, z) > 0.4 || roadDist(x, z) < 4.5 || strip(x, z) > 0 || gy(x, z) < WATER + 0.1 || buildings.some((b) => Math.hypot(x - b.x, z - b.z) < b.r)) return false; pair('tuft', x, z, rng() * 6, { scale: rng.range(0.7, 1.35) }); return true })
  // зелень и мелочь под ногами: кучками
  const meadow = (type, n, group, size) => scatter(n * dens, (x, z) => {
    if (!clear(x, z, 1) || world.wheatAt(x, z) > 0.1 || roadDist(x, z) < 3) return false
    for (let i = 0; i < group; i++) { const bx = x + (rng() - 0.5) * 4, bz = z + (rng() - 0.5) * 4; if (i === 0 || clear(bx, bz, 0.4)) pair(type, bx, bz, rng() * 6, { scale: rng.range(0.7, size) }) }
    return true
  })
  meadow('berries', 22, 2, 1.3); meadow('flowers', 40, 4, 1.2); meadow('plant', 30, 3, 1.3); meadow('rocks', 30, 2, 1.8)
  scatter(22, (x, z) => { if (!clear(x, z, 2) || world.wheatAt(x, z) > 0.1) return false; pair('log', x, z, rng() * 6); return true })
  scatter(26, (x, z) => { if (!clear(x, z, 1) || world.wheatAt(x, z) > 0.1) return false; pair('stump', x, z, rng() * 6, { scale: rng.range(0.8, 1.2) }); return true })
  // мёртвые деревья вокруг воронок
  for (const [cx, cz, r] of craters) { if (rng() < 0.55) continue; const a = rng() * 6.28, x = cx + Math.cos(a) * (r + 2.5), z = cz + Math.sin(a) * (r + 2.5); if (z > 4 && clear(x, z, 1)) pair('deadtree', x, z, rng() * 6, { scale: rng.range(0.8, 1.25) }) }
  // тополя вдоль дорог
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
    const [ax, az] = r[i], [bx, bz] = r[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L
    for (let t = 6; t < L; t += 11) for (const s of [6.2, -6.2]) {
      const x = ax + ((bx - ax) * t) / L + nx * s, z = az + ((bz - az) * t) / L + nz * s
      let ok = rng() < 0.55 && roadDist(x, z) > 5
      for (const f of FLAGS) if (Math.hypot(x - f.x, z - f.z) < 40) ok = false
      for (const b of BASES) if (Math.hypot(x - b.x, z - b.z) < 40) ok = false
      for (const b of buildings) if (Math.hypot(x - b.x, z - b.z) < b.r + 2) ok = false
      if (ok) pair('poplar', x, z, rng() * 6, { scale: rng.range(0.9, 1.3) })
    }
  }
  world.vehicleSpots = []
  both((m) => {
    const t = m > 0 ? 0 : 1, a = m > 0 ? 0 : PI
    for (const [kind, x, z, yaw] of SPOTS) {
      world.vehicleSpots.push({ kind, team: t, x: m * x, z: m * z, yaw: yaw + a })
      if (kind === 'heli') drop('pad', m * x, m * z, a, { dy: 0.04 })
    }
    for (const [x, z, yaw] of NESTS) world.vehicleSpots.push({ kind: 'nest', team: t, x: m * x, z: m * z, yaw: yaw + a })
    // катера: на кольце у острова и на озёрах
    for (const [x, z, yaw] of [[2, 40, PI / 2], [-152, 23, -1.8]]) world.vehicleSpots.push({ kind: 'boat', team: t, x: m * x, z: m * z, yaw: yaw + a })
  })
  return { flags: FLAGS.map((f) => ({ ...f, y: gy(f.x, f.z) })), bases: BASES.map((b) => ({ ...b, y: gy(b.x, b.z) })), roads, wheat }
}
