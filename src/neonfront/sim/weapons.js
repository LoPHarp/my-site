// Арсенал. Урон при здоровье 100. spread/ads: разброс в градусах, rec: отдача [вверх, вбок] в градусах.
const B = { kind: 'bullet', vel: 420, grav: 6, head: 1.8, fall: [40, 110, 0.55], zoom: 1.35, move: 1, adsT: 0.2, pellets: 1, gearW: 1 }
const w = (o) => ({ ...B, ...o })
export const WEAPONS = {
  lynx: w({ slot: 0, cls: 'ar', dmg: 25, rpm: 680, mag: 30, res: 150, reload: 2.1, mode: 'auto', spread: 2.2, ads: 0.35, rec: [0.42, 0.2], zoom: 1.6 }),
  triad: w({ slot: 0, cls: 'ar', dmg: 29, rpm: 950, burst: 3, gap: 0.24, mag: 30, res: 150, reload: 2.2, mode: 'burst', spread: 2, ads: 0.22, rec: [0.34, 0.12], zoom: 2.2, vel: 500 }),
  taurus: w({ slot: 0, cls: 'ar', dmg: 34, rpm: 520, mag: 25, res: 125, reload: 2.5, mode: 'auto', spread: 2.8, ads: 0.4, rec: [0.62, 0.26], zoom: 1.6 }),
  wasp: w({ slot: 0, cls: 'smg', dmg: 19, rpm: 980, mag: 34, res: 204, reload: 1.7, mode: 'auto', spread: 2.1, ads: 0.8, rec: [0.3, 0.26], fall: [18, 55, 0.45], move: 1.08, adsT: 0.14 }),
  hornet: w({ slot: 0, cls: 'smg', dmg: 22, rpm: 780, mag: 45, res: 225, reload: 2, mode: 'auto', spread: 2, ads: 0.6, rec: [0.32, 0.18], fall: [22, 65, 0.5], move: 1.05, adsT: 0.15 }),
  hammer: w({ slot: 0, cls: 'sg', dmg: 14, pellets: 9, rpm: 72, mag: 6, res: 36, reload: 0.5, shells: 1, mode: 'semi', spread: 4.2, ads: 3, rec: [2.4, 0.5], fall: [9, 30, 0.2], head: 1.3, vel: 300, pump: 1 }),
  drake: w({ slot: 0, cls: 'sg', dmg: 10, pellets: 8, rpm: 250, mag: 12, res: 60, reload: 2.6, mode: 'auto', spread: 5, ads: 3.8, rec: [1.5, 0.6], fall: [8, 26, 0.2], head: 1.2, vel: 260, burn: 1, move: 0.96 }),
  silence: w({ slot: 0, cls: 'sr', dmg: 96, rpm: 46, mag: 5, res: 30, reload: 3, mode: 'semi', spread: 5.5, ads: 0.02, rec: [2.8, 0.5], fall: [200, 400, 0.8], head: 2.5, zoom: 6, vel: 760, grav: 7, scope: 1, bolt: 1, move: 0.92, adsT: 0.32, quiet: 1 }),
  falcon: w({ slot: 0, cls: 'sr', dmg: 48, rpm: 270, mag: 12, res: 72, reload: 2.4, mode: 'semi', spread: 3.6, ads: 0.08, rec: [1.1, 0.3], fall: [90, 220, 0.7], head: 2.2, zoom: 3.4, vel: 640, scope: 1, move: 0.95, adsT: 0.26 }),
  storm: w({ slot: 0, cls: 'mg', dmg: 26, rpm: 640, mag: 100, res: 300, reload: 4.6, mode: 'auto', spread: 3.4, ads: 0.6, rec: [0.4, 0.34], move: 0.86, adsT: 0.34 }),
  cyclone: w({ slot: 0, cls: 'mg', dmg: 16, rpm: 1500, mag: 220, res: 440, reload: 5.2, mode: 'auto', spin: 0.75, spread: 3, ads: 1.7, rec: [0.14, 0.16], move: 0.74, adsT: 0.3, zoom: 1.2, big: 1 }),
  comet: w({ slot: 0, cls: 'ex', kind: 'rocket', dmg: 130, splash: 7, rpm: 60, mag: 1, res: 8, reload: 2.7, mode: 'semi', spread: 1.6, ads: 0.2, rec: [2.2, 0.5], vel: 62, grav: 0.8, move: 0.9, big: 1 }),
  hail: w({ slot: 0, cls: 'ex', kind: 'lob', dmg: 88, splash: 5.2, rpm: 135, mag: 6, res: 24, reload: 3.4, mode: 'semi', spread: 1.8, ads: 0.6, rec: [1.8, 0.4], vel: 46, grav: 14, move: 0.92 }),
  needle: w({ slot: 0, cls: 'en', kind: 'rail', dmg: 105, rpm: 60, mag: 5, res: 30, reload: 2.4, mode: 'charge', charge: 0.55, spread: 1.4, ads: 0.02, rec: [2.6, 0.4], head: 1.8, zoom: 2.6, range: 260, move: 0.94 }),
  arc: w({ slot: 0, cls: 'en', kind: 'arc', dmg: 9, rpm: 900, mag: 90, res: 270, reload: 2.3, mode: 'auto', spread: 0, ads: 0, rec: [0.03, 0.06], range: 24, chain: 3, head: 1 }),
  nova: w({ slot: 0, cls: 'en', kind: 'plasma', dmg: 40, splash: 2.6, rpm: 320, mag: 24, res: 120, reload: 2.2, mode: 'auto', spread: 1.6, ads: 0.4, rec: [0.6, 0.3], vel: 78, grav: 0 }),
  salamander: w({ slot: 0, cls: 'ex', kind: 'flame', dmg: 8, rpm: 1000, mag: 130, res: 390, reload: 3, mode: 'auto', spread: 5, ads: 4, rec: [0.03, 0.05], range: 15, burn: 1, move: 0.9, big: 1 }),
  harpoon: w({ slot: 0, cls: 'ex', kind: 'stick', dmg: 98, splash: 4, rpm: 80, mag: 1, res: 24, reload: 1.5, mode: 'semi', spread: 2, ads: 0.08, rec: [0.8, 0.2], vel: 95, grav: 9, zoom: 2.2, quiet: 1 }),
  // открываются прокачкой
  viper: w({ slot: 0, cls: 'ar', dmg: 27, rpm: 790, mag: 36, res: 180, reload: 2, mode: 'auto', spread: 1.9, ads: 0.28, rec: [0.36, 0.16], zoom: 1.8, vel: 520 }),
  ion: w({ slot: 0, cls: 'en', kind: 'plasma', dmg: 34, splash: 1.8, rpm: 430, mag: 30, res: 150, reload: 2, mode: 'auto', spread: 1.2, ads: 0.2, rec: [0.4, 0.2], vel: 130, grav: 0, zoom: 1.8 }),
  titan: w({ slot: 0, cls: 'ar', dmg: 52, rpm: 340, mag: 20, res: 100, reload: 2.8, mode: 'auto', spread: 2.6, ads: 0.3, rec: [1.15, 0.3], head: 2, fall: [60, 160, 0.7], zoom: 2.2, move: 0.93, adsT: 0.26 }),
  spark: w({ slot: 1, cls: 'ps', dmg: 24, rpm: 420, mag: 15, res: 90, reload: 1.3, mode: 'semi', spread: 1.5, ads: 0.4, rec: [0.8, 0.25], fall: [22, 60, 0.5], move: 1.1, adsT: 0.12 }),
  sheriff: w({ slot: 1, cls: 'ps', dmg: 56, rpm: 160, mag: 6, res: 42, reload: 2.2, mode: 'semi', spread: 2, ads: 0.2, rec: [2.6, 0.5], fall: [30, 80, 0.6], head: 2, move: 1.08, adsT: 0.16, zoom: 1.5 }),
  twins: w({ slot: 1, cls: 'ps', dmg: 15, rpm: 1100, mag: 40, res: 200, reload: 2.2, mode: 'auto', spread: 3.6, ads: 2.4, rec: [0.28, 0.34], fall: [14, 40, 0.4], move: 1.08, dual: 1, zoom: 1.15 }),
  blade: w({ slot: 2, cls: 'me', kind: 'melee', dmg: 78, rpm: 95, range: 3.1, mag: 0, res: 0, reload: 0, mode: 'auto', spread: 0, ads: 0, rec: [0, 0], move: 1.16 }),
  shovel: w({ slot: 2, cls: 'me', kind: 'melee', dmg: 60, rpm: 120, range: 2.6, mag: 0, res: 0, reload: 0, mode: 'auto', spread: 0, ads: 0, rec: [0, 0], move: 1.14 }),
  // только у ловкача: два удара
  katana: w({ slot: 3, cls: 'me', kind: 'melee', dmg: 55, rpm: 150, range: 3, mag: 0, res: 0, reload: 0, mode: 'auto', spread: 0, ads: 0, rec: [0, 0], move: 1.16 }),
}
for (const k in WEAPONS) WEAPONS[k].id = k

// прицелы и глушитель: что на какой ствол ставится и что это меняет
export const canSight = (d) => d.slot < 2 && !d.scope && !d.dual && ['bullet', 'plasma', 'rail'].includes(d.kind)
export const canSilence = (d) => d.slot < 2 && d.kind === 'bullet' && !d.quiet && !d.dual && d.cls !== 'sg'
export function moded(d, m) {
  if (!m) return d
  const o = { ...d }
  if (m.s === 1 && canSight(d)) { o.sight = 1; o.ads = d.ads * 0.75; o.zoom = Math.max(d.zoom, 1.5) }
  if (m.s === 2 && canSight(d)) { o.sight = 2; o.ads = d.ads * 0.6; o.zoom = Math.max(d.zoom * 1.3, 3.2); o.adsT = d.adsT * 1.3 }
  if (m.q && canSilence(d)) { o.quiet = 1; o.silenced = 1; o.dmg = d.dmg * 0.9; o.fall = [d.fall[0] * 0.8, d.fall[1] * 0.8, d.fall[2]]; o.rec = [d.rec[0] * 0.85, d.rec[1] * 0.85] }
  return o
}
export const PRIMARIES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 0)
export const SECONDARIES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 1)
export const MELEES = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === 2)

export const GRENADES = {
  frag: { fuse: 2.6, n: 2, dmg: 125, splash: 7.5 },
  sticky: { fuse: 1.5, n: 2, dmg: 120, splash: 5.5, stick: 1 },
  fire: { fuse: 4, n: 2, impact: 1 },
  smoke: { fuse: 1.5, n: 2 },
  emp: { fuse: 1.3, n: 2, splash: 9 },
  hole: { fuse: 1.1, n: 1, splash: 9 },
}
// Оружие техники
export const VGUN = {
  mg: w({ id: 'mg', kind: 'bullet', dmg: 20, rpm: 620, spread: 0.7, ads: 0.7, vel: 460, fall: [70, 160, 0.6], vk: 0.5 }),
  sentry: w({ id: 'turret', kind: 'bullet', dmg: 17, rpm: 330, spread: 1.1, ads: 1.1, vel: 420, fall: [40, 90, 0.6], vk: 0.3 }),
  turret: w({ id: 'turret', kind: 'bullet', dmg: 12, rpm: 330, spread: 1.6, ads: 1.6, vel: 420, fall: [40, 90, 0.6], vk: 0.3 }),
  coax: w({ id: 'coax', kind: 'bullet', dmg: 17, rpm: 560, spread: 0.8, ads: 0.8, vel: 460, fall: [70, 160, 0.6], vk: 0.4 }),
  acannon: w({ id: 'acannon', kind: 'bullet', dmg: 34, rpm: 240, spread: 0.6, ads: 0.6, vel: 480, fall: [80, 180, 0.6], vk: 1.4 }),
  hmg: w({ id: 'hmg', kind: 'bullet', dmg: 22, rpm: 560, spread: 0.9, ads: 0.9, vel: 480, fall: [70, 170, 0.6], vk: 0.5 }),
  pgun: w({ id: 'pgun', kind: 'bullet', dmg: 20, rpm: 900, spread: 0.9, ads: 0.9, vel: 620, fall: [110, 240, 0.6], vk: 0.55 }),
  scannon: w({ id: 'scannon', kind: 'rocket', dmg: 340, splash: 16, rpm: 13, spread: 0.1, ads: 0.1, vel: 170, grav: 4 }),
  cannon: w({ id: 'cannon', kind: 'rocket', dmg: 190, splash: 7.5, rpm: 24, spread: 0.1, ads: 0.1, vel: 190, grav: 4 }),
  hgun: w({ id: 'hgun', kind: 'bullet', dmg: 18, rpm: 760, spread: 1, ads: 1, vel: 460, fall: [90, 200, 0.6], vk: 0.5 }),
  hrocket: w({ id: 'hrocket', kind: 'rocket', dmg: 64, splash: 4.4, rpm: 260, spread: 1, ads: 1, vel: 85, grav: 0.5 }),
}
