// План платы: где что стоит, как идут шины и как летит камера. Одна единица примерно как этаж дома.
export const BOARD = { w: 148, d: 102, r: 5 }
export const CORE = { half: 8 }
// На /portfolio/ симулятора маршрутизации нет: там свой город, без этого района.
const PORTFOLIO = typeof window !== 'undefined' && window.location.pathname.includes('/portfolio')

// Порядок такой же, как у проектов на сайте. Облёт по часовой стрелке, если смотреть сверху.
const ALL = [
  { id: 'parser', slug: 'telegram-parser', color: '#e09a4a', pos: [-36, 27], yaw: -45, half: 8 },
  { id: 'routing', slug: 'routing-simulator', color: '#2de2e6', pos: [-58, 36], yaw: -58, half: 8 },
  { id: 'sender', slug: 'telegram-sender', color: '#8f74ff', pos: [-56, 0], yaw: -90, half: 8 },
  { id: 'novostroy', slug: 'novostroy', color: '#ffcf92', pos: [-58, -36], yaw: -140, half: 8 },
  { id: 'workspace', slug: 'workspace-manager', color: '#ff4d8f', pos: [-36, -27], yaw: -135, half: 8 },
  { id: 'vault', slug: 'password-vault', color: '#37ff80', pos: [0, -37], yaw: 180, half: 8 },
  { id: 'nexus', slug: 'nexus-grid', color: '#1fd6f5', pos: [36, -27], yaw: 135, half: 8 },
  { id: 'esp', slug: 'esp32-wifi-audit', color: '#ff4a5e', pos: [58, -36], yaw: 122, half: 8 },
  { id: 'cipher', slug: 'ciphersort', color: '#2ee6d0', pos: [56, 0], yaw: 90, half: 8 },
  { id: 'neon', slug: 'neon-front', color: '#c6ff3d', pos: [58, 36], yaw: 58, half: 8 },
  { id: 'daemon', slug: 'websocket-daemon', color: '#4f82ff', pos: [36, 27], yaw: 45, half: 8 },
]
export const DISTRICTS = PORTFOLIO ? ALL.filter((d) => d.id !== 'routing') : ALL
export const SLOT = { id: 'slot', color: '#c6ff3d', pos: [0, 36], yaw: 0, half: 8 }
export const LIME = '#c6ff3d'

// Осевые линии шин от процессора к районам: только прямые и 45°, как на настоящих платах.
export const BUSES = {
  parser: [[-8, 5], [-14, 5], [-30.2, 21.2]],
  routing: [[-8, 3], [-16, 3], [-23, 10], [-44, 10], [-51, 17], [-51, 31]],
  sender: [[-8, 0], [-20, 0], [-25, 5], [-36, 5], [-41, 0], [-47.6, 0]],
  novostroy: [[-8, -3], [-22, -3], [-29, -10], [-44, -10], [-51, -17], [-51, -31]],
  vault: [[0, -8], [0, -13], [-4, -17], [-4, -22], [0, -26], [0, -28.6]],
  nexus: [[8, -5], [14, -5], [30.2, -21.2]],
  esp: [[8, -3], [22, -3], [29, -10], [44, -10], [51, -17], [51, -31]],
  cipher: [[8, 0], [20, 0], [25, 5], [36, 5], [41, 0], [47.6, 0]],
  neon: [[8, 3], [16, 3], [23, 10], [44, 10], [51, 17], [51, 31]],
  daemon: [[8, 5], [14, 5], [30.2, 21.2]],
  workspace: [[-8, -5], [-14, -5], [-30.2, -21.2]],
  slot: [[0, 8], [0, 27.6]],
}

export const rad = (d) => (d * Math.PI) / 180

// Точка района в координатах платы.
export function toWorld(d, [x, y, z]) {
  const a = rad(d.yaw), c = Math.cos(a), s = Math.sin(a)
  return [d.pos[0] + x * c + z * s, y, d.pos[1] - x * s + z * c]
}

// Кадры камеры в координатах района: откуда, куда, угол, сдвиг картинки (доля экрана), расстояние резкости.
const SHOTS = {
  routing: { pos: [-6.5, 12, 25], tgt: [0, 5.3, 0], fov: 40, tall: { pos: [-9, 17, 41], tgt: [0.6, 5, 0], fov: 49 } },
  parser: { pos: [7, 7.8, 26], tgt: [4, 4.4, 0], fov: 37, tall: { pos: [10, 10.5, 40], tgt: [3.2, 3.6, 0], fov: 46 } },
  sender: { pos: [-7.5, 9, 26.5], tgt: [0, 7, 0], fov: 39, tall: { pos: [-8, 9, 36], tgt: [0, 7, 0], fov: 46 } },
  novostroy: { pos: [13, 8.4, 25.5], tgt: [0.6, 7.6, 0], fov: 39, tall: { pos: [15, 9, 33], tgt: [0.4, 6.6, 0], fov: 46 } },
  vault: { pos: [-8.5, 6.8, 25], tgt: [2.8, 5.6, 0], fov: 38, tall: { pos: [-5, 8.5, 38], tgt: [2, 4.6, 0], fov: 46 } },
  nexus: { pos: [7, 7.8, 21], tgt: [0, 4.6, 0], fov: 38, tall: { pos: [9, 11, 34], tgt: [0.4, 4, 0], fov: 46 } },
  cipher: { pos: [-6.5, 8.6, 24.5], tgt: [0.2, 5.6, 0], fov: 39, tall: { pos: [-7, 10, 37], tgt: [0, 5.2, 0], fov: 46 } },
  daemon: { pos: [-8.5, 10.5, 22.5], tgt: [0.9, 4, 0], fov: 38, tall: { pos: [-9, 13, 32], tgt: [0, 3.4, 0], fov: 46 } },
  neon: { pos: [-5.5, 11, 21.5], tgt: [0.3, 4.3, -0.6], fov: 39, tall: { pos: [-7, 15, 33], tgt: [0, 5.2, 0], fov: 49 } },
  workspace: { pos: [-6, 8.6, 24], tgt: [0, 5.6, 0], fov: 39, tall: { pos: [-7, 10.5, 38], tgt: [0, 5.2, 0], fov: 47 } },
  esp: { pos: [7.5, 13, 22.5], tgt: [0.6, 4.9, 0], fov: 39, tall: { pos: [10, 14, 33], tgt: [0.4, 4, 0], fov: 46 } },
}

// Как проходим между районами: низко, между корпусами.
const VIA = [
  { pos: [-30, 13, 56], tgt: [-22, 2, 14] }, // спуск от общего вида к парсеру
  { pos: [-60, 5.2, 24], tgt: [-46, 4, 8] },
  { pos: [-73, 8, -22], tgt: [-58, 4.5, -18] },
  { pos: [-42, 10, -52], tgt: [-52, 4.5, -36] },
  { pos: [-22, 5.4, -48], tgt: [-14, 4.5, -34] },
  { pos: [22, 5.4, -48], tgt: [22, 5, -32] },
  { pos: [42, 10, -52], tgt: [52, 4.5, -36] },
  { pos: [73, 8, -22], tgt: [58, 4.5, -18] },
  { pos: [73, 8, 22], tgt: [58, 4.5, 18] },
  { pos: [42, 10, 52], tgt: [52, 4.5, 36] },
  { pos: [22, 12, 52], tgt: [12, 3, 26] },
]

// С симулятором дорога из парсера в рассыльщик идёт через передний левый угол.
if (!PORTFOLIO) VIA.splice(1, 1, { pos: [-42, 7, 54], tgt: [-50, 4, 34] }, { pos: [-75, 8, 20], tgt: [-58, 4.5, 16] })

const HERO = { pos: [63, 81, 127], tgt: [14, 0, -1], fov: 40, tall: { pos: [-60, 78, 78], tgt: [4, 0, 2], fov: 53 } }
// Последний кадр задан относительно свободного места.
const END = { pos: [-10, 21, 30], tgt: [0.5, 3, -3], fov: 40, tall: { pos: [-5, 26, 38], tgt: [1.6, 2, -12], fov: 46 } }
const aimSlot = (s) => ({ ...s, pos: toWorld(SLOT, s.pos), tgt: toWorld(SLOT, s.tgt) })
const FINAL = { ...aimSlot(END), tall: aimSlot(END.tall) }
export const INTRO = { pos: [9.5, 7.6, 15.5], tgt: [0.4, 2.1, 0], fov: 36 }

// Узлы полёта: u — номер экрана (0 общий вид, дальше районы по порядку, последний — свободное место), между ними промежуточные точки.
export function flight(tall) {
  const pick = (s) => ({ ...s, ...(tall ? s.tall : {}) })
  const keys = [{ u: 0, ...pick(HERO) }]
  DISTRICTS.forEach((d, i) => {
    keys.push({ u: i + 0.5, ...VIA[i], fov: tall ? 56 : 50, via: true })
    const s = pick(SHOTS[d.id])
    keys.push({ u: i + 1, pos: toWorld(d, s.pos), tgt: toWorld(d, s.tgt), fov: s.fov })
  })
  keys.push({ u: DISTRICTS.length + 0.5, ...VIA[VIA.length - 1], fov: tall ? 56 : 50, via: true })
  keys.push({ u: DISTRICTS.length + 1, ...pick(FINAL) })
  return keys
}

// Плавная кривая через узлы с неравными промежутками.
export function sample(keys, u, prop, out) {
  let i = 0
  while (i < keys.length - 2 && u > keys[i + 1].u) i++
  const a = keys[i], b = keys[i + 1], p = keys[i - 1], n = keys[i + 2]
  const h = b.u - a.u, t = Math.min(1, Math.max(0, (u - a.u) / h))
  const t2 = t * t, t3 = t2 * t
  const val = (k, c) => (c === null ? k[prop] : k[prop][c])
  const one = (c) => {
    const va = val(a, c), vb = val(b, c)
    const ma = p ? ((vb - val(p, c)) / (b.u - p.u)) * h : (vb - va)
    const mb = n ? ((val(n, c) - va) / (n.u - a.u)) * h : (vb - va)
    return (2 * t3 - 3 * t2 + 1) * va + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * vb + (t3 - t2) * mb
  }
  if (!Array.isArray(a[prop])) return one(null)
  out[0] = one(0); out[1] = one(1); out[2] = one(2)
  return out
}
