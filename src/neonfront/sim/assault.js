// Штурм: нападающие (команда 0) берут участки по очереди. Защитники не кончаются,
// у нападающих силы тают с каждой потерей и пополняются за каждый взятый участок.
export const SECTORS = [[0, 1], [2], [3, 4]]
const START = 110, BONUS = 70, OVERTIME = 40 // силы даны на отряд из 12 бойцов

export function initAssault(S) {
  const k = S.opt.perTeam / 12
  S.sector = 0; S.ot = 0; S.bonus = Math.round(BONUS * k)
  S.max = [Math.round(START * k), Math.round(START * k)]
  S.tickets = [...S.max]
  for (const f of S.flags) { f.owner = 1; f.p = -1; f.n = [0, 0]; f.contested = false }
}

export const sectorOf = (i) => SECTORS.findIndex((s) => s.includes(i))
export const activeFlags = (S) => SECTORS[Math.min(S.sector, SECTORS.length - 1)].map((i) => S.flags[i])
export const isActive = (S, f) => (S.mode === 'range' || S.mode === 'royale' ? false : S.mode === 'waves' ? f.i === 2 : S.mode !== 'assault' || sectorOf(f.i) === S.sector)

// где сторона может высаживаться (пусто значит только база)
export function spawnFlags(S, team) {
  if (team === 0) return S.sector > 0 ? activePrev(S) : []
  const held = activeFlags(S).filter((f) => f.owner === 1 && !f.contested)
  const back = (SECTORS[S.sector + 1] || []).map((i) => S.flags[i])
  return [...held, ...back]
}
const activePrev = (S) => SECTORS[S.sector - 1].map((i) => S.flags[i])

// после захватов: участок взят целиком, кончились силы
export function stepAssault(S, dt) {
  if (activeFlags(S).every((f) => f.owner === 0)) {
    for (const f of activeFlags(S)) { f.p = 1; f.n = [0, 0]; f.contested = false }
    S.sector++; S.ot = 0
    if (S.sector >= SECTORS.length) return 0
    S.tickets[0] += S.bonus
    S.ev('sector', { i: S.sector, bonus: S.bonus, flags: activeFlags(S) })
    S.ai.planT = 0
  }
  if (S.tickets[0] > 0) { S.ot = 0; return -1 }
  // последний шанс: бой идёт, пока нападающие держатся на точке
  const push = activeFlags(S).some((f) => S.actors.some((a) => a.alive && a.team === 0 && a.mode !== 'drop' && (a.x - f.x) ** 2 + (a.z - f.z) ** 2 < f.r * f.r))
  if (!S.ot) S.ev('lastChance', {})
  S.ot += dt
  return push && S.ot < OVERTIME ? -1 : 1
}
