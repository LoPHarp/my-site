// Тир: неподвижные и ходячие мишени на взлётной полосе, патроны не кончаются, по кнопке «действие» следующий ствол.
import { WEAPONS, PRIMARIES, SECONDARIES, MELEES, GRENADES, moded } from './weapons.js'

export const LINE = { x: -36, z: 214 } // рубеж стрельбы, смотрим на −z
const SPOTS = [
  { d: 10, dx: -3 }, { d: 25, dx: 3 }, { d: 40, dx: -2.5 }, { d: 65, dx: 1 },
  { d: 18, dx: 0, walk: 6 }, { d: 50, dx: 0, walk: 7 },
]

// поставить на землю без парашюта
export function place(S, a, x, z, yaw) {
  a.x = x; a.z = z; a.y = S.world.height(x, z); a.vx = a.vy = a.vz = 0; a.mode = 'foot'; a.ground = true; a.chute = 0; a.yaw = yaw; a.pitch = 0; a.prot = 0
}

function dummy(S, a) {
  const s = a.post
  S.spawn(a, null)
  place(S, a, LINE.x + s.dx, LINE.z - s.d, Math.PI)
  a.in.mx = s.walk ? (S.rng() < 0.5 ? 1 : -1) : 0
}

export function initRange(S) {
  S.max = [1, 1]; S.tickets = [1, 1]; S.rs = null; S.rsLog = []
  for (const f of S.flags) { f.owner = -1; f.p = 0 }
}

export function fillRange(S) {
  for (const v of S.veh.list) { v.alive = false; v.respawn = Infinity }
  for (const spot of SPOTS) { const a = S.addActor(1); a.dummy = true; a.post = spot; S.ai.init(a); dummy(S, a) }
}

export function stepRange(S, dt) {
  for (const a of S.actors) {
    if (!a.dummy) continue
    if (!a.alive) { a.respawn = Math.min(a.respawn, 2.2); if (a.respawn <= dt) dummy(S, a); continue }
    const s = a.post
    if (!s.walk) continue
    // при развороте на восток мишени их «вправо» смотрит на −x
    const off = a.x - (LINE.x + s.dx)
    if (off > s.walk) a.in.mx = 1; else if (off < -s.walk) a.in.mx = -1
    a.in.sneak = true
  }
  const p = S.player
  if (!p || !p.alive) return
  p.hp = 100
  for (const g of p.w) g.res = g.d.res
  for (const k of p.nades || []) p.nade[k] = GRENADES[k].n
}

// урон по мишеням: последнее попадание и сумма за три секунды
export function scoreHit(S, a, dmg, head) {
  const p = S.player, d = Math.hypot(a.x - p.x, a.z - p.z)
  if (S.rs && S.time - S.rs.t < 0.02 && S.rs.a === a) { S.rs.dmg += dmg; S.rs.head ||= head } else S.rs = { a, dmg, head, d, t: S.time, n: (S.rs?.n || 0) + 1 }
  S.rsLog.push([S.time, dmg])
}
export function recent(S) {
  while (S.rsLog.length && S.time - S.rsLog[0][0] > 3) S.rsLog.shift()
  return S.rsLog.reduce((s, q) => s + q[1], 0)
}

// следующий ствол того же рода в той же руке
export function nextGun(S, p, mods) {
  const cur = p.w[p.cur], list = [PRIMARIES, SECONDARIES, MELEES][cur.d.slot]
  if (!list) return null
  const id = list[(list.indexOf(cur.id) + 1) % list.length], d = moded(WEAPONS[id], mods?.[id])
  p.w[p.cur] = { id, d, mag: d.mag, res: d.res }
  p.swap = 0.35; p.reload = 0; p.spin = 0; p.charge = 0; p.burst = 0
  return d
}
