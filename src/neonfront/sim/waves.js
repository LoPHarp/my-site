// Выживание: горстка своих держит шпиль, враги идут волнами. Жизней у игрока три.
import { dropCrate } from './events.js'

export const HOLD = 2 // точка C
export const WAVES = 10
const BREAK = 9

export function initWaves(S) {
  S.wave = 0; S.lives = 3; S.waveT = BREAK; S.waveAge = 0; S.left = 0
  S.max = [1, 1]; S.tickets = [1, 1]
  for (const f of S.flags) { const hold = f.i === HOLD; f.owner = hold ? 0 : -1; f.p = hold ? 1 : 0; f.n = [0, 0]; f.contested = false }
}

// волна прыгает с парашютами двумя-тремя группами вокруг шпиля
function spawnWave(S) {
  const pool = S.actors.filter((a) => a.team === 1), f = S.flags[HOLD]
  const n = Math.min(pool.length, 4 + S.wave * 2), groups = 2 + (S.wave > 3 ? 1 : 0), q0 = S.rng() * Math.PI * 2
  S.wave++; S.waveAge = 0
  for (let i = 0; i < n; i++) {
    const a = pool[i], q = q0 + ((i % groups) / groups) * Math.PI * 2, r = S.rng.range(75, 100)
    S.spawn(a, null)
    a.x = f.x + Math.cos(q) * r + S.rng.range(-8, 8); a.z = f.z + Math.sin(q) * r + S.rng.range(-8, 8); a.y = S.world.height(a.x, a.z) + 45 + S.rng.range(0, 14)
    a.yaw = Math.atan2(a.x - f.x, a.z - f.z)
    a.hp = 100 + Math.max(0, S.wave - 5) * 10 // дальше враги крепче
  }
  S.left = n
  S.ev('wave', { n: S.wave })
}

// передышка: свои возвращаются, игроку лечение и патроны
function resupply(S) {
  const f = S.flags[HOLD]
  for (const a of S.actors) {
    if (a.team !== 0) continue
    if (!a.alive) { if (a.bot) S.spawn(a, f); continue }
    a.hp = Math.max(a.hp, 100)
    for (const g of a.w) g.res = Math.max(g.res, g.d.res)
    for (const k in a.nade) if (a.nade[k]) a.nade[k] += 1
  }
  if (S.wave % 3 === 0) dropCrate(S, S.wave % 6 === 3 ? 'arsenal' : 'tank')
  else if (S.wave === 5) dropCrate(S, 'tank')
}

// -1 бой идёт, 0 выстояли, 1 проиграли
export function stepWaves(S, dt) {
  const p = S.player, f = S.flags[HOLD]
  S.left = 0
  for (const a of S.actors) if (a.team === 1 && a.alive) S.left++
  if (S.waveT > 0) {
    if ((S.waveT -= dt) <= 0) spawnWave(S)
  } else {
    S.waveAge += dt
    // последние враги долго прячутся: подсветим их
    if (S.waveAge > 75 && S.left <= 3) for (const a of S.actors) if (a.team === 1 && a.alive) a.spotted = 1
    if (!S.left) {
      S.ev('waveClear', { n: S.wave })
      if (p && S.wave >= WAVES) return 0
      S.waveT = BREAK; resupply(S)
    }
  }
  if (p && (f.owner === 1 || (!p.alive && S.lives <= 0))) return 1
  // в меню боя некому проигрывать: потеряли шпиль, начинаем сначала
  if (!p && f.owner === 1) { initWaves(S); for (const a of S.actors) { if (a.veh) S.veh.leave(a, true); if (a.team === 1) a.alive = false; else S.spawn(a, f) } }
  return -1
}
