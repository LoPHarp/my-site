// Река: кольцо вокруг центрального острова и два рукава через старые озёра к краям карты. Симметрична, как вся карта.
import { smooth, lerp, noise2 } from '../core/math.js'
import { WATER } from './world.js'

export const RING = 40
export const BED = WATER - 1.2
const WEST = [[-39.4, 7], [-70, -6], [-100, 4], [-130, 14], [-162, 18], [-200, 27], [-262, 22]]
export const ARMS = [WEST, WEST.map(([x, z]) => [-x, -z])]

// расстояние до середины русла
export function riverDist(x, z) {
  let best = Math.abs(Math.hypot(x, z) - RING)
  for (const arm of ARMS) for (let i = 0; i < arm.length - 1; i++) {
    const [ax, az] = arm[i], dx = arm[i + 1][0] - ax, dz = arm[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}

// высота дна и берегов: от середины на 4 м ровное дно, дальше за 9 м подъём к прежней земле
export function carve(x, z, h) {
  const d = riverDist(x, z) + noise2(x / 11, z / 11, 17) * 1.2
  return d >= 13 ? h : Math.min(h, lerp(BED, h, smooth(4, 13, d)))
}

// мосты там, где дороги пересекают воду: середина и направление; под концы насыпается земля
export function findBridges(world, roads) {
  const out = []
  for (const road of roads) for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L
    let from = null
    for (let s = 0; s <= L; s += 0.5) {
      const wet = riverDist(ax + ux * s, az + uz * s) < 7
      if (wet && from === null) from = s
      if (from === null || (wet && s + 0.5 <= L)) continue
      const mid = (from + s) / 2, x = ax + ux * mid, z = az + uz * mid; from = null
      if (out.some((b) => Math.hypot(b.x - x, b.z - z) < 16)) continue
      const bank = (d) => world.height(x + ux * d, z + uz * d), y = Math.max(WATER + 2.2, (bank(-13) + bank(13)) / 2)
      out.push({ x, z, y, ux, uz, yaw: Math.atan2(ux, uz), len: 2 * DECK, w: 7 })
    }
  }
  return out
}
export const DECK = 12
// насыпь у концов моста, чтобы на настил можно было зайти и въехать
export function bankUp(x, z, h, bridges) {
  if (riverDist(x, z) < 6.5) return h
  for (const b of bridges) {
    const dx = x - b.x, dz = z - b.z, s = Math.abs(dx * b.ux + dz * b.uz), q = Math.abs(dx * b.uz - dz * b.ux)
    if (s < 7 || s > DECK + 10 || q > 9) continue
    h = lerp(h, b.y - 0.1, (1 - smooth(4.5, 9, q)) * (1 - smooth(DECK + 1, DECK + 10, s)))
  }
  return h
}
