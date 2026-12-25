// Королевская битва: две стороны, жизнь одна, круг сжимается. Кто остался, тот и победил.
import { WATER } from './world.js'

// пауза перед сжатием, само сжатие, радиус после него
export const PHASES = [[35, 40, 150], [20, 35, 90], [18, 30, 48], [14, 25, 22], [10, 25, 6]]

export function initRoyale(S) {
  S.zone = { x: 0, z: 0, r: 330, nx: 0, nz: 0, nr: 150, phase: 0, t: PHASES[0][0], shrink: false, fx: 0, fz: 0, fr: 0, hurtT: 0, planT: 0, turn: 0 }
  aim(S, S.zone)
  const n = S.opt.perTeam
  S.max = [n, n]; S.tickets = [n, n]
  for (const f of S.flags) { f.owner = -1; f.p = 0; f.n = [0, 0]; f.contested = false }
}

// следующий круг лежит целиком внутри нынешнего, центр на суше
function aim(S, z) {
  z.nr = PHASES[z.phase][2]
  const room = Math.min(z.r - z.nr, z.phase ? 200 : 60)
  for (let i = 0; i < 30; i++) {
    const a = S.rng() * Math.PI * 2, d = S.rng() * room * 0.85
    z.nx = Math.max(-150, Math.min(150, z.x + Math.cos(a) * d)); z.nz = Math.max(-150, Math.min(150, z.z + Math.sin(a) * d))
    if (S.world.height(z.nx, z.nz) > WATER + 0.6) break
  }
}

// одному отделению за раз: идти внутрь следующего круга и искать ближайшего врага
function plan(S, z) {
  const squads = Math.max(1, Math.ceil(S.opt.perTeam / 4)), k = z.turn++ % (squads * 2), team = k % 2, squad = k >> 1
  const mine = S.actors.filter((a) => a.bot && a.alive && a.team === team && a.squad === squad)
  if (!mine.length) return
  const lead = mine[0], R = Math.max(6, Math.min(16, z.nr * 0.35))
  // пока круг большой, отделения расходятся по своим местам и дерутся только с теми, кто рядом
  const q = team * Math.PI + squad * 2.1 + z.phase
  let x = z.nx + Math.cos(q) * z.nr * 0.55, y = z.nz + Math.sin(q) * z.nr * 0.55, best = (70 + z.phase * 90) ** 2
  for (const o of S.actors) {
    if (!o.alive || o.team === team) continue
    const d = (o.x - lead.x) ** 2 + (o.z - lead.z) ** 2
    if (d < best) { best = d; x = o.x; y = o.z }
  }
  const dx = x - z.nx, dz = y - z.nz, l = Math.hypot(dx, dz), m = Math.max(0, z.nr * 0.8 - R * 0.5)
  if (l > m) { x = z.nx + (dx / l) * m; y = z.nz + (dz / l) * m }
  const cmd = { x, z: y, r: R, type: 'attack', royale: true, flow: S.world.flow(S.world.nav, x, y) }
  for (const a of mine) if (!S.squad?.list.includes(a)) { a.cmd = cmd; a.spot = null }
}

// -1 бой идёт, иначе победившая сторона
export function stepRoyale(S, dt) {
  const z = S.zone
  z.t -= dt
  if (z.shrink) {
    const k = Math.min(1, 1 - z.t / PHASES[z.phase][1])
    z.x = z.fx + (z.nx - z.fx) * k; z.z = z.fz + (z.nz - z.fz) * k; z.r = z.fr + (z.nr - z.fr) * k
    if (z.t <= 0) {
      z.shrink = false; z.phase++
      if (z.phase < PHASES.length) { z.t = PHASES[z.phase][0]; aim(S, z) } else z.t = Infinity
    }
  } else if (z.t <= 0) {
    z.shrink = true; z.t = PHASES[z.phase][1]; z.fx = z.x; z.fz = z.z; z.fr = z.r
    S.ev('zone', {})
  }
  if ((z.hurtT -= dt) <= 0) {
    z.hurtT = 1
    for (const a of S.actors) if (a.alive && Math.hypot(a.x - z.x, a.z - z.z) > z.r) S.hurt(a, 6 + z.phase * 4, null, 'zone')
  }
  if ((z.planT -= dt) <= 0) { z.planT = 0.9; plan(S, z) }
  const left = [0, 0]
  for (const a of S.actors) if (a.alive) left[a.team]++
  S.tickets = left
  if (left[0] && left[1]) return -1
  // в меню боя проигрывать некому: начинаем заново
  if (!S.player) { restartRoyale(S); return -1 }
  return left[0] ? 0 : left[1] ? 1 : S.player.team
}

// новый раунд: все снова прыгают с парашютами
export function restartRoyale(S) {
  initRoyale(S)
  let i = 0
  for (const a of S.actors) if (a.bot) { if (a.veh) S.veh.leave(a, true); a.cmd = null; a.cover = null; S.spawn(a, null, true, i++) }
}
