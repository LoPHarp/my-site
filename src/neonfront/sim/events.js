// События боя: аирдроп с супертанком или редким оружием, воздушная тревога, песчаная буря, вражеская колонна.
import { WEAPONS } from './weapons.js'
import { WATER } from './world.js'
import { activeFlags } from './assault.js'

const ORDER = ['tank', 'raid', 'arsenal', 'storm', 'arsenal', 'convoy', 'tank', 'raid', 'storm']
const RARE = ['nova', 'arc', 'hail', 'comet']
const FALL = 9 // м/с под куполом

export function initEvents(S) { S.evT = 50; S.evN = 0; S.crates = []; S.storm = null }

// где сейчас идёт бой
function front(S) {
  if (S.mode === 'royale') return { x: S.zone.x + (S.zone.nx - S.zone.x) * 0.5, z: S.zone.z + (S.zone.nz - S.zone.z) * 0.5 }
  const L = S.mode === 'assault' ? activeFlags(S) : [S.flags[2]]
  return { x: L.reduce((s, f) => s + f.x, 0) / L.length, z: L.reduce((s, f) => s + f.z, 0) / L.length }
}
// свободное сухое место неподалёку
function clearSpot(S, c, rad) {
  for (let i = 0; i < 80; i++) {
    const q = S.rng() * Math.PI * 2, r = S.rng.range(8, 20 + i * 0.6), x = c.x + Math.cos(q) * r, z = c.z + Math.sin(q) * r
    if (Math.abs(x) < 215 && Math.abs(z) < 215 && S.world.height(x, z) > WATER + 0.4 && !S.world.panels.some((p) => p.alive && p.cols.length && Math.hypot(p.x - x, p.z - z) < rad)) return { x, z }
  }
  return c
}

export function dropCrate(S, kind) {
  if (kind === 'tank' && S.veh.super.alive) kind = 'arsenal'
  const s = clearSpot(S, front(S), kind === 'tank' ? 8 : 4), y = S.world.height(s.x, s.z) + 75
  if (kind === 'tank') S.veh.drop(s.x, y, s.z, S.rng() * Math.PI * 2)
  else S.crates.push({ x: s.x, y, z: s.z, falling: true, t: 0 })
  S.ev('airdrop', { kind, x: s.x, z: s.z })
}

function raid(S) {
  const c = front(S)
  S.ev('raid', {})
  for (let i = 0; i < 4; i++) S.strikes.push({ kind: 'call', t: 3 + i * 2.6, x: c.x + S.rng.range(-35, 35), z: c.z + S.rng.range(-35, 35), team: i % 2 })
}

// колонна защитников идёт от их базы к участку: за подбитую машину нападающим дают силы
function convoy(S) {
  const cars = S.veh.list.filter((v) => (v.kind === 'apc' || v.kind === 'buggy') && v.spot.team === 1 && !v.driver).slice(0, 3)
  const p = S.player, free = S.actors.filter((a) => a.team === 1 && a.bot && a.mode !== 'veh').sort((a, b) => (a.alive ? 1 : 0) - (b.alive ? 1 : 0) || a.z - b.z)
  let n = 0
  for (const v of cars) {
    const a = free[n]
    if (!a || (p && p.alive && Math.hypot(p.x - v.spot.x, p.z - v.spot.z) < 30)) continue
    S.veh.reset(v); v.convoy = true
    S.spawn(a, null); a.mode = 'foot'; a.x = v.x; a.z = v.z; a.y = v.y; a.vy = 0; a.prot = 0
    S.veh.enter(a, v); n++
  }
  if (n) S.ev('convoy', { n })
}

export function stepEvents(S, dt) {
  for (let i = S.crates.length - 1; i >= 0; i--) {
    const c = S.crates[i]
    if (c.falling) {
      c.y -= FALL * dt
      const g = S.world.ground(c.x, c.z, c.y + 1)
      if (c.y <= g) { c.y = g; c.falling = false; S.ev('crateLand', { c }) }
      continue
    }
    const a = S.actors.find((o) => o.alive && o.mode === 'foot' && Math.abs(o.y - c.y) < 2 && Math.hypot(o.x - c.x, o.z - c.z) < 2.4)
    if (a) { loot(S, a); S.crates.splice(i, 1) } else if ((c.t += dt) > 70) S.crates.splice(i, 1)
  }
  claim(S)
  if (S.storm && (S.storm.t += dt) > S.storm.life) { S.storm = null; S.ev('stormEnd', {}) }
  if (S.mode === 'waves' || (S.evT -= dt) > 0) return
  S.evT = S.rng.range(60, 85)
  let kind = ORDER[S.evN++ % ORDER.length]
  if (kind === 'storm' && S.weather === 'rain') kind = 'raid' // пыль под дождём не поднимается
  if (kind === 'convoy' && S.mode === 'royale') kind = 'arsenal' // подкреплений тут нет
  if (kind === 'raid') raid(S)
  else if (kind === 'storm') { S.storm = { t: 0, life: 38 }; S.ev('storm', {}) }
  else if (kind === 'convoy') convoy(S)
  else dropCrate(S, kind)
}

// супертанк постоял ничейным: его занимает ближайший бот, игроку рядом уступают
function claim(S) {
  const v = S.veh.super
  if (!v.alive || v.falling || v.driver || v.idle < 18) return
  const p = S.player
  if (p && p.alive && Math.hypot(p.x - v.x, p.z - v.z) < 35) return
  let best = null, bd = 45
  for (const a of S.actors) if (a.bot && a.alive && a.mode === 'foot') { const d = Math.hypot(a.x - v.x, a.z - v.z); if (d < bd) { bd = d; best = a } }
  if (best) { best.x = v.x; best.z = v.z; best.y = v.y; S.veh.enter(best, v) }
}

// редкое оружие, гранаты и орбитальный луч впридачу
function loot(S, a) {
  const id = S.rng.pick(RARE), d = WEAPONS[id]
  if (a.cls !== 'blade') { a.w[0] = { id, d, mag: d.mag, res: d.res * 2 }; a.cur = 0; a.reload = 0; a.swap = 0.4 }
  for (const k of a.nades) a.nade[k] += 2
  a.hp = 100
  if (!a.bot) a.rewards.push('laser')
  S.ev('loot', { a, id })
}
