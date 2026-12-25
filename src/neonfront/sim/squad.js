// Приказы отряду: трое ближайших бойцов идут за игроком, держат место или атакуют точку.
import { isActive } from './assault.js'

export const ORDERS = ['follow', 'hold', 'attack']
const R = { follow: 6, hold: 9, attack: 11 }

function free(a) { a.cmd = null; a.spot = null }

export function clearSquad(S) {
  if (S.squad) for (const a of S.squad.list) free(a)
  S.squad = null
}

function aim(S, sq, x, z) {
  sq.x = x; sq.z = z; sq.fx = x; sq.fz = z; sq.flow = S.world.flow(S.world.nav, x, z)
}

// следующий приказ по кругу; look: куда смотрит игрок. Возвращает название или null («действуйте сами»)
export function giveOrder(S, p, look) {
  const i = S.squad ? ORDERS.indexOf(S.squad.type) + 1 : 0
  if (i >= ORDERS.length) { clearSquad(S); return null }
  const sq = (S.squad ||= { list: [], t: 0 })
  sq.type = ORDERS[i]; sq.r = R[sq.type]
  let x = p.x, z = p.z
  if (sq.type === 'attack') {
    if (look && isFinite(look.x) && Math.hypot(look.x - p.x, look.z - p.z) > 10) { x = look.x; z = look.z } else {
      // смотреть некуда: ближайшая чужая точка из тех, что сейчас в игре
      const foe = S.flags.filter((f) => isActive(S, f) && f.owner !== p.team).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
      if (foe) { x = foe.x; z = foe.z }
    }
  }
  aim(S, sq, x, z)
  sq.t = 0
  return sq.type
}

// раз в полсекунды: выбывших заменяют ближайшие, за игроком пересчитывается путь
export function stepSquad(S, dt) {
  const sq = S.squad, p = S.player
  if (!sq || !p) return
  if (sq.type === 'follow' && p.alive) { sq.x = p.x; sq.z = p.z }
  if ((sq.t -= dt) > 0) return
  sq.t = 0.5
  const fit = (a) => a.alive && a.mode !== 'veh'
  for (const a of sq.list) if (!fit(a)) free(a)
  sq.list = sq.list.filter(fit)
  if (sq.list.length < 3) {
    const near = S.actors.filter((a) => a.bot && !a.dummy && a.team === p.team && (!a.cmd || a.cmd.royale) && fit(a)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
    for (const a of near.slice(0, 3 - sq.list.length)) { a.cmd = sq; a.spot = null; a.cover = null; sq.list.push(a) }
  }
  if (sq.type === 'follow' && Math.hypot(sq.x - sq.fx, sq.z - sq.fz) > 10) aim(S, sq, sq.x, sq.z)
}
