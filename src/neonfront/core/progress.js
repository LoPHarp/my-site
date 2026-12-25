// Прокачка: очки за бой складываются в опыт, уровни открывают оружие и раскраски.
export const UNLOCK = {
  hornet: 2, shovel: 2, falcon: 3, sheriff: 3, storm: 3, drake: 4, hail: 4, needle: 5, viper: 5, twins: 6, nova: 6,
  cyclone: 7, harpoon: 7, arc: 8, salamander: 8, ion: 9, titan: 10,
}
export const SKIN_UNLOCK = { 2: 2, 3: 3, 4: 4, 5: 5, 9: 6, 8: 7, 10: 8, 7: 9, 6: 10 } // золото в конце
export const WIN_XP = 800

// на уровень L нужно всего 500·L·(L−1) опыта: второй через бой, десятый через полсотни
export const xpFor = (l) => 500 * l * (l - 1)
export const levelOf = (xp) => { let l = 1; while (xp >= xpFor(l + 1)) l++; return l }

// cfg.unlockAll: прокачка выключена в настройках, всё открыто
export const lockedAt = (cfg, id) => { const l = UNLOCK[id] || 0; return !cfg.unlockAll && l > levelOf(cfg.xp || 0) ? l : 0 }
export const skinLockedAt = (cfg, n) => { const l = SKIN_UNLOCK[n] || 0; return !cfg.unlockAll && l > levelOf(cfg.xp || 0) ? l : 0 }
// что открылось между двумя уровнями
export const openedBetween = (a, b) => Object.keys(UNLOCK).filter((k) => UNLOCK[k] > a && UNLOCK[k] <= b)

// выбранное раньше могло оказаться закрытым: меняем на то, что есть с первого уровня
export function sanitize(cfg, def) {
  const L = cfg.load
  for (const k of ['p', 'p2', 's', 'm']) if (lockedAt(cfg, L[k])) L[k] = def[k]
  if (skinLockedAt(cfg, cfg.skin)) cfg.skin = 0
  cfg.wskin = Object.fromEntries(Object.entries(cfg.wskin || {}).filter(([, n]) => !skinLockedAt(cfg, n)))
}
