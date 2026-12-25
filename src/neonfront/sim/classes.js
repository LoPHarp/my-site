// Классы бойцов. cd: перезарядка умения в секундах, weight: как часто такой класс у ботов.
export const CLASSES = {
  assault: { cd: 30, weight: 26 },
  runner: { cd: 22, weight: 10 },
  medic: { cd: 24, weight: 14 },
  pyro: { cd: 20, weight: 9 },
  scout: { cd: 32, weight: 8 },
  bomber: { cd: 28, weight: 6 },
  engineer: { cd: 30, weight: 10 },
  shield: { cd: 0, weight: 9 },
  blade: { cd: 5, weight: 8, speed: 1.12 },
}
export const CLASS_IDS = Object.keys(CLASSES)
export const SHIELD_HP = 700
export function randomClass(r) {
  let n = r() * CLASS_IDS.reduce((s, k) => s + CLASSES[k].weight, 0)
  for (const k of CLASS_IDS) if ((n -= CLASSES[k].weight) < 0) return k
  return 'assault'
}
