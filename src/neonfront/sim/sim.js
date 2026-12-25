// Ядро боя: бойцы, стрельба, гранаты, разрушения, точки, билеты. Без three и DOM.
import { initRoyale, stepRoyale } from './royale.js'
import { initTrain, stepTrain } from './train.js'
import { clamp, lerp, damp, sat, makeRng, wrap, TAU, smooth } from '../core/math.js'
import { initRange, fillRange, stepRange, scoreHit } from './range.js'
import { World, HALF, WATER, STEP } from './world.js'
import { buildMap } from './map.js'
import { WEAPONS, GRENADES, SECONDARIES, MELEES, moded } from './weapons.js'
import { Vehicles } from './vehicles.js'
import { Ai } from './ai.js'
import { CLASSES, SHIELD_HP, randomClass } from './classes.js'

// на сколько метров глаза уходят вбок при наклоне и сколько места впереди и позади нужно лежачему
const LEAN = 0.75, PRONE = 0.85
import { Abilities } from './abilities.js'
import { initEvents, stepEvents } from './events.js'
import { initWaves, stepWaves, HOLD } from './waves.js'
import { initAssault, stepAssault, spawnFlags, isActive } from './assault.js'

export const G = 21
export const REWARDS = { 3: 'artillery', 5: 'drone', 7: 'air' }
const D2R = Math.PI / 180
const NAMES = ['Kesha_404', 'Комбайнёр', 'xX_Кефир_Xx', 'Souvlaki', 'NullPtr', 'БабаЗина', 'GG_Vasyl', 'Meow_tse', 'Пельмень', 'root', 'Halloumi', 'Сержант Котик', 'segfault', 'Varenyk', 'ping_999', 'Дядя Толя', 'Zeus_jr', 'Кабачок', 'NoScopeNina', 'Лимончик', 'Tzatziki', 'mr_borsch', 'Шнурок', 'devnull', 'Kapitoshka', 'Тихий Ужас', 'Ouzo', 'lag_king', 'Борщ-13', 'Panda_Pro', 'Чайник', 'Aphrodite', 'sudo_su', 'Гречка', 'Mavka', 'Ёжик', 'Kolobok', 'Neo_n', 'Котлета', 'Xaris', 'Сова', 'pivo.exe']

let uid = 1
export class Sim {
  constructor(opt = {}) {
    this.opt = { perTeam: 12, difficulty: 1, tickets: 150, seed: 7, density: 1, mode: 'conquest', ...opt }
    this.mode = this.opt.mode
    this.rng = makeRng(opt.runSeed || (Math.random() * 1e9) | 0)
    this.world = new World()
    Object.assign(this, { time: 0, events: [], bullets: [], nades: [], fires: [], holes: [], drops: [], strikes: [], actors: [], gadgets: [], over: -1, playing: true, bleedT: 0 })
    const m = buildMap(this.world, this.opt)
    this.map = m
    this.flags = m.flags.map((f, i) => ({ ...f, i, owner: -1, p: 0, cap: -1, n: [0, 0], contested: false }))
    this.bases = m.bases
    this.resetMatch()
    for (const b of this.world.buildings) for (let k = 0, L; k < 6 && (L = this.loose(b)).length; k++) for (const p of L) { p.alive = false; for (const c of p.cols) this.world.removeCol(c); if (p.def.wall) b.walls-- }
    this.world.buildNav()
    const goals = [...this.flags, ...this.bases]
    this.flow = goals.map((g) => this.world.flow(this.world.nav, g.x, g.z))
    this.flowV = goals.map((g) => this.world.flow(this.world.navV, g.x, g.z))
    this.veh = new Vehicles(this)
    this.ai = new Ai(this)
    this.names = NAMES.slice()
    this.airT = 38 // первый налёт фоном
    initEvents(this)
    initTrain(this)
    this.player = null
  }
  resetMatch() {
    this.over = -1
    if (this.mode === 'assault') return initAssault(this)
    if (this.mode === 'royale') return initRoyale(this)
    if (this.mode === 'waves') return initWaves(this)
    if (this.mode === 'range') return initRange(this)
    this.max = [this.opt.tickets, this.opt.tickets]; this.tickets = [...this.max]
  }
  spawnFlags(team) { return this.mode === 'waves' ? (team ? [] : [this.flags[HOLD]]) : this.mode === 'assault' ? spawnFlags(this, team) : this.flags.filter((f) => f.owner === team) }
  ev(type, o) { o.type = type; this.events.push(o); return o }

  addActor(team, o = {}) {
    const a = {
      id: uid++, idx: this.actors.length, team, bot: !o.player, name: o.name || this.names.splice((this.rng() * this.names.length) | 0, 1)[0] || 'bot' + uid,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, r: 0.34, cr: 0, crouch: false, sprint: false, sneak: false, ads: 0, ground: true, slide: 0, lean: 0, lx: 0, lz: 0, prone: false, pr: 0,
      hp: 100, alive: false, respawn: 0, mode: 'foot', chute: 0, veh: null, emote: null, emoteT: 0,
      w: [], cur: 0, reload: 0, reloadMax: 1, fireT: 0, burst: 0, charge: 0, spin: 0, bloom: 0, swap: 0, melee: 0, throwT: 0, throwK: null, cook: 0,
      nade: { frag: 0, sticky: 0, fire: 0, smoke: 0, emp: 0, hole: 0 }, nk: 'frag', recover: 0, burn: 0, burnBy: null, stun: 0, spotted: 0, shotT: -9, lastHurt: -99, hurtBy: null,
      cls: 'assault', cd: 0, charges: 2, chargeT: 0, boost: 0, healLeft: 0, dash: 0, shield: false, shieldHp: SHIELD_HP, drone: null, pab: false,
      kills: 0, deaths: 0, score: 0, caps: 0, streak: 0, best: 0, rewards: [], stepT: 0, foot: 0, tint: this.rng(), swim: false, load: o.load || null, prot: 0,
      in: { mx: 0, mz: 0, alt: false, sprint: false, crouch: false, sneak: false, jump: false, fire: false, ads: false, reload: false, melee: false, throwHold: false, ability: false, up: 0 }, aim: null, squad: 0,
    }
    this.actors.push(a)
    if (o.player) this.player = a
    return a
  }
  fill() {
    if (this.mode === 'range') return fillRange(this)
    const n = this.opt.perTeam, waves = this.mode === 'waves'
    // в выживании своих четверо (пятым придёт игрок), врагов столько, сколько помещается в волну
    for (let t = 0; t < 2; t++) while (this.actors.filter((a) => a.team === t).length < (waves ? (t ? n * 2 - 5 : 4) : n)) { const a = this.addActor(t); this.ai.init(a) }
    if (waves) { for (const a of this.actors) if (a.bot && a.team === 0) this.spawn(a, this.flags[HOLD]); return }
    let i = 0
    // в штурме защитники сразу стоят на первом участке
    for (const a of this.actors) if (a.bot) { const hold = this.mode === 'assault' && a.team === 1; this.spawn(a, hold ? this.spawnFlags(1)[i % 2] : null, !hold, i++) }
  }
  randomLoad() {
    const r = this.rng, k = r()
    // боты чаще носят обычное, экзотика редкая
    const p = k < 0.3 ? r.pick(['lynx', 'triad', 'taurus']) : k < 0.48 ? r.pick(['wasp', 'hornet']) : k < 0.58 ? r.pick(['hammer', 'drake']) : k < 0.7 ? r.pick(['silence', 'falcon']) : k < 0.8 ? 'storm' : k < 0.88 ? r.pick(['comet', 'hail']) : r.pick(['needle', 'nova', 'arc', 'harpoon', 'salamander', 'cyclone'])
    const cls = randomClass(r), g = [r.pick(['frag', 'frag', 'sticky', 'fire']), r.pick(['smoke', 'emp', 'hole', 'frag'])]
    return { cls, p, p2: r.pick(['wasp', 'hornet', 'hammer', 'falcon', 'comet']), s: r.pick(SECONDARIES), m: r.pick(MELEES), g: cls === 'pyro' ? ['smoke', 'fire'] : g }
  }
  giveLoad(a, L) {
    const g = (id) => { const d = moded(WEAPONS[id], L.mods?.[id]); return { id, d, mag: d.mag, res: d.res } }
    a.cls = CLASSES[L.cls] ? L.cls : 'assault'
    a.w = a.cls === 'blade' ? [g(L.s), g('katana')] : a.cls === 'assault' ? [g(L.p), g(L.p2 || 'wasp'), g(L.m)] : [g(L.p), g(L.s), g(L.m)]
    a.cur = 0
    for (const k in a.nade) a.nade[k] = 0
    // у поджигателя всегда есть дым, а зажигательные кидает умением
    const nades = a.cls === 'pyro' ? ['smoke', 'smoke'] : L.g
    for (const k of nades) a.nade[k] += GRENADES[k].n
    a.nk = nades[0]
    a.nades = nades
  }
  // Высадка: с парашютом над точкой, базой или прямо в технику
  spawn(a, at, first, order = 0) {
    const b = this.bases[a.team]
    let x = b.x + this.rng.range(-20, 20), z = b.z + this.rng.range(-16, 14)
    if (at) { const q = this.rng() * TAU, r = this.rng.range(16, 26); x = at.x + Math.cos(q) * r; z = at.z + Math.sin(q) * r }
    if (first) { // начало боя: волна десанта ближе к полю
      const s = a.team ? -1 : 1
      x = this.rng.range(-85, 85); z = s * this.rng.range(150, 190)
    }
    x = clamp(x, -222, 222); z = clamp(z, -222, 222)
    Object.assign(a, { x, z, vx: 0, vz: 0, hp: 100, alive: true, crouch: false, cr: 0, ads: 0, slide: 0, mode: 'drop', chute: 0, veh: null, emote: null, lean: 0, lx: 0, lz: 0, prone: false, pr: 0, reload: 0, fireT: 0, charge: 0, spin: 0, bloom: 0, swap: 0.4, melee: 0, throwT: 0, cook: 0, burn: 0, stun: 0, spotted: 0, streak: 0, prot: 1.5, aim: null, recover: 0 })
    const g = this.world.height(x, z)
    a.first = first; a.y = g + (first ? (a.bot ? 55 + order * 2.2 : 150) : a.bot ? 62 : 64)
    a.vy = -12
    a.yaw = a.team ? Math.PI : 0
    a.pitch = 0
    this.giveLoad(a, a.load || this.randomLoad(a))
    this.resetClass(a)
    if (a.bot) this.ai.reset(a)
    this.ev('spawn', { a })
  }

  eyeY(a) { return a.y + lerp(lerp(1.62, 1.06, a.cr), 0.46, a.pr || 0) }
  heightOf(a) { return lerp(lerp(1.8, 1.22, a.cr), 0.62, a.pr || 0) }
  wep(a) { return a.w[a.cur] }

  step(dt) {
    this.time += dt
    if (this.mode === 'range') stepRange(this, dt); else if (this.over < 0) { this.stepMatch(dt); stepEvents(this, dt) }
    this.ai.step(dt)
    for (const a of this.actors) {
      if (!a.alive) {
        a.respawn -= dt
        if (a.bot && a.respawn <= 0 && this.over < 0) this.respawnBot(a)
        continue
      }
      if (a.prot > 0) a.prot -= dt
      this.stepAbility(a, dt)
      if (a.mode === 'drop') this.stepDrop(a, dt)
      else if (a.mode === 'foot') this.stepFoot(a, dt)
      this.stepGun(a, dt)
      this.stepStatus(a, dt)
    }
    this.veh.step(dt)
    this.veh.block()
    if (this.mode !== 'range') stepTrain(this, dt)
    this.stepGadgets(dt)
    this.stepBullets(dt)
    this.stepNades(dt)
    this.stepZones(dt)
    this.stepStrikes(dt)
  }
  respawnBot(a) {
    if (this.mode === 'waves' || this.mode === 'royale' || a.dummy) return // мёртвые ждут передышки (в королевской битве до конца боя)
    if (this.mode === 'assault') {
      if (a.team === 0 && this.tickets[0] <= 0) return
      if (this.veh.boardOnSpawn(a)) return
      const L = this.spawnFlags(a.team), held = L.filter((f) => isActive(this, f))
      return this.spawn(a, held.length && this.rng() < 0.6 ? this.rng.pick(held) : L.length ? this.rng.pick(L) : null)
    }
    if (this.veh.boardOnSpawn(a)) return
    const own = this.flags.filter((f) => f.owner === a.team && !f.contested)
    let at = null
    if (own.length && this.rng() < 0.8) { const s = a.team ? -1 : 1; own.sort((p, q) => p.z * s - q.z * s); at = own[Math.min(own.length - 1, (this.rng() * this.rng() * own.length) | 0)] }
    this.spawn(a, at)
  }

  stepDrop(a, dt) {
    const w = this.world, i = a.in, g = w.ground(a.x, a.z, a.y), alt = a.y - g
    const limit = a.bot ? 34 : a.first ? 48 : 27
    if (!a.chute && (alt < limit || i.jump)) { a.chute = 0.01; this.ev('chute', { a }) }
    if (a.chute) a.chute = Math.min(1, a.chute + dt * 1.6)
    const sp = a.chute ? 11 : 17, tv = a.chute ? -8.5 : -44
    const c = Math.cos(a.yaw), s = Math.sin(a.yaw)
    a.vx = damp(a.vx, (i.mx * c - i.mz * s) * sp, 1.8, dt); a.vz = damp(a.vz, (-i.mx * s - i.mz * c) * sp, 1.8, dt)
    a.vy = damp(a.vy, tv, a.chute ? 3.2 : 0.7, dt)
    a.x = clamp(a.x + a.vx * dt, -228, 228); a.z = clamp(a.z + a.vz * dt, -228, 228); a.y += a.vy * dt
    w.push(a, a.r, 1.8)
    const g2 = w.ground(a.x, a.z, a.y + 0.4)
    if (a.y <= g2) { a.y = g2; a.vy = 0; a.mode = 'foot'; a.ground = true; a.chute = 0; a.vx *= 0.5; a.vz *= 0.5; a.landT = this.time; this.ev('land', { a, hard: 1 }) }
  }

  // наклон из-за угла: lx, lz говорят, на сколько голова и ствол ушли в сторону
  stepLean(a, want, dt) {
    a.lean = damp(a.lean, want, 12, dt); if (Math.abs(a.lean) < 0.002) { a.lean = a.lx = a.lz = 0; return }
    const s = Math.sign(a.lean), rx = Math.cos(a.yaw) * s, rz = -Math.sin(a.yaw) * s, h = this.world.raycast(a.x, this.eyeY(a) - 0.1, a.z, rx, 0, rz, LEAN + 0.2)
    const k = Math.abs(a.lean) * (h ? Math.min(LEAN, Math.max(0, h.t - 0.2)) : LEAN) // в стену не наклониться
    a.lx = rx * k; a.lz = rz * k
  }

  // лёжа тело длинное: голова и ноги не должны уходить в стены
  fitProne(a) {
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw)
    for (const s of [1, -1]) { const h = this.world.raycast(a.x, a.y + 0.3, a.z, fx * s, 0, fz * s, PRONE); if (h && h.col) { const k = (PRONE - h.t) * s; a.x -= fx * k; a.z -= fz * k } }
  }
  stepFoot(a, dt) {
    // пока игрок ведёт дрон, боец стоит пригнувшись
    const w = this.world, i = !a.bot && a.drone ? IDLE : a.in, W = this.wep(a).d
    const moving = Math.hypot(i.mx, i.mz)
    const wantProne = !!i.prone && a.slide <= 0 && a.ground
    if (wantProne) a.prone = true
    else if (a.prone && (!a.ground || w.ceiling(a.x, a.z, a.y, 0.6) > a.y + (i.crouch ? 1.25 : 1.85))) a.prone = false
    a.pr = damp(a.pr, a.prone ? 1 : 0, 9, dt); if (a.pr < 0.002) a.pr = 0
    const wantCr = i.crouch || a.slide > 0 || a.prone
    // присед и встать, если есть место
    if (wantCr) a.crouch = true
    else if (a.crouch && w.ceiling(a.x, a.z, a.y, 1.2) > a.y + 1.85) a.crouch = false
    a.cr = damp(a.cr, a.crouch ? 1 : 0, 13, dt)
    const wantAds = i.ads && a.reload <= 0 && a.swap <= 0 && !a.throwT && W.kind !== 'melee'
    a.sprint = i.sprint && i.mz > 0.3 && moving > 0.5 && !a.crouch && !wantAds && !(i.fire && W.kind !== 'melee') && a.reload <= 0 && a.stun <= 0
    a.sneak = i.sneak && !a.sprint
    a.ads = clamp(a.ads + (wantAds ? dt : -dt) / W.adsT, 0, 1)
    this.stepLean(a, a.sprint || a.slide > 0 || a.emote || a.prone ? 0 : i.lean || 0, dt)
    if (moving > 0.1 || i.jump || i.fire || i.crouch) { if (a.emote && a.emoteT > 0.4) a.emote = null }
    if (a.emote) a.emoteT += dt
    let sp = a.sprint ? 7.3 : a.prone ? 1.15 : a.crouch ? 2.5 : a.sneak ? 2 : 4.7
    sp *= W.move * (CLASSES[a.cls].speed || 1); if (a.ads > 0.5) sp *= 0.62
    if (a.boost > 0) sp *= 1.55
    if (a.shield) sp *= 0.82
    if (i.mz < -0.1) sp *= 0.82
    if (a.stun > 0) sp *= 0.45
    a.swim = a.y < WATER - 0.35
    if (a.swim) sp *= 0.6
    const c = Math.cos(a.yaw), s = Math.sin(a.yaw), ml = Math.max(1, moving)
    const wx = ((i.mx * c - i.mz * s) / ml) * sp, wz = ((-i.mx * s - i.mz * c) / ml) * sp
    // подкат
    if (a.slide > 0) {
      a.slide -= dt
      const k = Math.exp(-dt * (a.ground ? 1.15 : 0.1)); a.vx *= k; a.vz *= k
      if (a.ground) { // под горку катится дольше
        const h0 = w.height(a.x, a.z), l = Math.hypot(a.vx, a.vz) || 1, dh = h0 - w.height(a.x + a.vx / l, a.z + a.vz / l)
        a.vx += (a.vx / l) * dh * 9 * dt; a.vz += (a.vz / l) * dh * 9 * dt
      }
      if (Math.hypot(a.vx, a.vz) < 3.2 || !i.crouch) a.slide = 0
    } else {
      const k = a.ground ? 12 : 1.6
      a.vx = damp(a.vx, wx, k, dt); a.vz = damp(a.vz, wz, k, dt)
      if (i.crouch && !a.pcr && a.ground && Math.hypot(a.vx, a.vz) > 5.6) {
        a.slide = 1.1; const l = Math.hypot(a.vx, a.vz); a.vx *= 10.2 / l; a.vz *= 10.2 / l; this.ev('slide', { a })
      }
    }
    a.pcr = i.crouch
    if (i.jump && a.ground && !a.pj && !a.crouch) { a.vy = 7.1; a.ground = false; this.ev('jump', { a }) } else if (i.jump && !a.pj && a.slide > 0 && a.ground) { a.vy = 6.6; a.ground = false; a.slide = 0; this.ev('jump', { a }) }
    a.pj = i.jump
    if (a.dash > 0) { a.dash -= dt; a.vx = a.dvx; a.vz = a.dvz; if (a.dash <= 0) { a.vx *= 0.25; a.vz *= 0.25 } }
    a.vy -= G * dt
    const px = a.x, pz = a.z
    a.x += a.vx * dt; a.z += a.vz * dt
    a.wall = null
    w.push(a, a.r, this.heightOf(a))
    if (a.pr > 0.5) this.fitProne(a)
    a.x = clamp(a.x, -234, 234); a.z = clamp(a.z, -234, 234)
    // слишком крутой склон не пускает
    const gh = w.height(a.x, a.z)
    if (gh - a.y > 0.2 && gh - w.height(px, pz) > Math.hypot(a.x - px, a.z - pz) * 1.5) { a.x = px; a.z = pz; a.vx *= 0.3; a.vz *= 0.3 }
    if (!a.bot) for (const o of this.actors) if (o !== a && o.alive && o.mode === 'foot') { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001 && Math.abs(a.y - o.y) < 1.5) { a.x += (dx / d) * (0.6 - d); a.z += (dz / d) * (0.6 - d) } }
    a.y += a.vy * dt
    if (a.vy > 0) { const h = this.heightOf(a), cl = w.ceiling(a.x, a.z, a.y, h); if (a.y + h > cl) { a.y = cl - h; a.vy = 0 } }
    let g = w.ground(a.x, a.z, a.ground ? a.y : a.y - 0.1)
    const wasG = a.ground
    if (a.y <= g + 0.001 || (wasG && a.vy <= 0 && a.y - g < 0.45)) {
      if (!wasG) { const v = -a.vy; this.ev('land', { a, hard: v > 11 ? 1 : 0 }); if (v > 15) this.hurt(a, (v - 15) * 9, null, 'fall') }
      a.y = a.y < g ? (g - a.y < 0.7 && wasG ? damp(a.y, g, 26, dt) : g) : g; a.vy = 0; a.ground = true
      if (g - a.y > 0.3) a.y = g - 0.3
    } else a.ground = false
    // шаги
    const v = Math.hypot(a.vx, a.vz)
    if (a.ground && !a.slide) { a.foot += v * dt; const st = a.sprint ? 2.5 : a.crouch ? 1.3 : 1.75; if (a.foot > st) { a.foot -= st; this.ev('step', { a, v, quiet: a.sneak || a.crouch }) } }
  }

  stepStatus(a, dt) {
    if (a.stun > 0) a.stun -= dt
    if (a.spotted > 0) a.spotted -= dt
    if (a.burn > 0) { a.burn -= dt; this.hurt(a, 14 * dt, a.burnBy, 'fire', true); if (a.swim) a.burn = 0 }
    if (a.alive && a.hp < 100 && this.time - a.lastHurt > (a.bot ? 7 : 4.5)) a.hp = Math.min(100, a.hp + (a.bot ? 12 : 26) * dt)
    // ящик с боеприпасами
    if (a.mode === 'foot' && ((this.time * 4) | 0) !== (((this.time - dt) * 4) | 0)) for (const p of this.world.panels) if (p.type === 'ammo' && Math.abs(p.x - a.x) < 2.6 && Math.abs(p.z - a.z) < 2.6) { if (this.resupply(a)) this.ev('ammo', { a }); break }
  }
  resupply(a) {
    let ch = false
    for (const g of a.w) if (g.d.res && g.res < g.d.res) { g.res = g.d.res; ch = true }
    const L = a.nades
    if (L) { const want = {}; for (const k of L) want[k] = (want[k] || 0) + GRENADES[k].n; for (const k in want) if (a.nade[k] < want[k]) { a.nade[k] = want[k]; ch = true } }
    return ch
  }

  // ---------- оружие ----------
  switchTo(a, i) { if (i === a.cur || !a.w[i] || a.throwT > 0 || (a.shield && a.w[i].d.slot === 0)) return; a.cur = i; a.reload = 0; a.charge = 0; a.swap = 0.38; a.burst = 0; a.ads = 0; this.ev('switch', { a }) }
  startReload(a) { const g = this.wep(a); if (a.reload > 0 || !g.d.mag || g.mag >= g.d.mag || g.res <= 0 || a.throwT > 0) return; a.reload = a.reloadMax = g.d.shells ? 0.45 + g.d.reload : g.d.reload; a.burst = 0; a.charge = 0; this.ev('reload', { a }) }

  stepGun(a, dt) {
    const i = a.in, g = this.wep(a), d = g.d
    if (a.mode === 'veh' || (!a.bot && a.drone)) { a.pf = i.fire; return }
    if (a.fireT > 0) a.fireT -= dt
    if (a.swap > 0) a.swap -= dt
    if (a.melee > 0) a.melee -= dt
    a.bloom = Math.max(0, a.bloom - dt * (3 + a.bloom * 5))
    if (a.recover > 0) { const r = Math.min(a.recover, a.recover * 7 * dt + 0.0006); a.recover -= r; a.pitch -= r }
    // граната: удержание и бросок
    if (a.throwT > 0) {
      a.throwT -= dt
      if (a.throwT <= 0.22 && a.throwK) { this.releaseNade(a) }
      return
    }
    if (i.throwHold && a.nade[a.nk] > 0 && a.stun <= 0) {
      if (!a.cook) this.ev('pin', { a })
      a.cook += dt; a.reload = 0
      if (a.nk === 'frag' && a.cook > GRENADES.frag.fuse - 0.15) { a.throwT = 0.24; a.throwK = a.nk }
      return
    }
    if (a.cook > 0) { a.throwT = 0.42; a.throwK = a.nk; this.ev('throw', { a }); return }
    // ближний бой с любым оружием в руках
    if (i.melee && a.melee <= 0 && a.swap <= 0) { this.meleeHit(a, d.kind === 'melee' ? d : WEAPONS.shovel); a.melee = 0.62; a.reload = 0 }
    if (a.reload > 0) {
      a.reload -= a.boost > 0 ? dt * 1.6 : dt
      if (a.reload <= 0) {
        if (d.shells) { g.mag++; g.res--; if (g.mag < d.mag && g.res > 0 && !i.fire) { a.reload = a.reloadMax = d.reload; this.ev('shell', { a }) } } else { const n = Math.min(d.mag - g.mag, g.res); g.mag += n; g.res -= n }
      } else if (d.shells && i.fire && g.mag > 0) a.reload = 0
      else return
    }
    if (i.reload) this.startReload(a)
    if (a.swap > 0 || a.melee > 0 || a.stun > 0.6 || a.emote) return
    // раскрутка
    if (d.spin) { a.spin = clamp(a.spin + (i.fire || a.ads > 0.5 ? dt : -dt) / d.spin, 0, 1); if (a.spin < 1 && i.fire) return }
    if (a.mode === 'drop' && !a.chute) return
    if (d.kind === 'melee') { if (i.fire && a.fireT <= 0) { a.fireT = 60 / d.rpm; a.melee = 0.42; this.meleeHit(a, d) } return }
    if (a.burst > 0) { if (a.fireT <= 0) { this.shoot(a, g); a.burst--; a.fireT = a.burst ? 60 / d.rpm : d.gap } return }
    if (d.mode === 'charge') {
      if (i.fire && g.mag > 0 && a.fireT <= 0) { if (!a.charge) this.ev('charge', { a }); a.charge += dt; if (a.charge >= d.charge) { a.charge = 0; this.shoot(a, g); a.fireT = 60 / d.rpm } } else a.charge = 0
      if (i.fire && !g.mag) this.startReload(a)
      a.pf = i.fire
      return
    }
    const press = i.fire && !a.pf
    a.pf = i.fire
    const want = d.mode === 'auto' ? i.fire : press || (a.bot && i.fire)
    if (!want || a.fireT > 0) { if (press && a.fireT < 0.12) a.queue = this.time; if (!(a.queue && this.time - a.queue < 0.15 && a.fireT <= 0)) return; a.queue = 0 }
    if (g.mag <= 0) { if (press || a.bot) { this.ev('dry', { a }); if (g.res > 0) this.startReload(a) } else if (g.res > 0) this.startReload(a); return }
    this.shoot(a, g)
    if (d.mode === 'burst') { a.burst = Math.min(d.burst - 1, g.mag); a.fireT = 60 / d.rpm } else a.fireT += 60 / d.rpm
    if (a.fireT < 0) a.fireT = 0
  }

  aimDir(a, o) {
    const ex = a.x + a.lx, ey = this.eyeY(a), ez = a.z + a.lz
    if (a.aim) { o.x = a.aim.x - ex; o.y = a.aim.y - ey; o.z = a.aim.z - ez; const l = Math.hypot(o.x, o.y, o.z); if (l > 1.2) { o.x /= l; o.y /= l; o.z /= l; return o } }
    const c = Math.cos(a.pitch)
    o.x = -Math.sin(a.yaw) * c; o.y = Math.sin(a.pitch); o.z = -Math.cos(a.yaw) * c
    return o
  }
  spreadOf(a) {
    const d = this.wep(a).d
    let s = lerp(d.spread, d.ads, a.ads)
    const v = Math.hypot(a.vx, a.vz)
    s *= 1 + (v / 7) * (a.ads > 0.5 ? 1.4 : 0.8)
    if (a.cr > 0.5 && a.slide <= 0) s *= a.prone ? 0.45 : 0.72
    if (!a.ground && a.mode === 'foot') s = s * 1.6 + 1.2
    return s + a.bloom * lerp(1, 0.4, a.ads) * Math.min(1, d.spread / 2)
  }
  shoot(a, g) {
    const d = g.d
    g.mag--
    const dir = this.aimDir(a, tmpA)
    a.shotT = this.time
    a.bloom = Math.min(2.4, a.bloom + (d.pellets > 1 ? 0.6 : 0.26))
    const sp = this.spreadOf(a) * D2R
    const ox = a.x + a.lx, oy = this.eyeY(a) - 0.04, oz = a.z + a.lz
    this.ev('shot', { a, w: d, dx: dir.x, dy: dir.y, dz: dir.z, side: d.dual ? g.mag & 1 : 0 })
    this.fire(a, d, ox, oy, oz, dir, sp, a.team)
    // отдача
    const k = lerp(1, 0.7, a.ads) * (a.cr > 0.5 ? 0.8 : 1)
    if (!a.bot) { const v = d.rec[0] * D2R * k * 1.5; a.pitch = clamp(a.pitch + v, -1.5, 1.5); a.recover += v * 0.62; a.yaw += (this.rng() - 0.5) * 2 * d.rec[1] * D2R * k * 1.5 }
    if (g.mag <= 0 && g.res > 0 && !d.shells && d.mag <= 1) this.startReload(a)
  }
  // Выстрел любого ствола: бойца или техники
  fire(a, d, ox, oy, oz, dir, sp, team, veh = null) {
    for (let n = 0; n < d.pellets; n++) {
      let { x, y, z } = dir
      if (sp > 0) {
        const q = this.rng() * TAU, m = Math.sqrt(this.rng()) * sp
        // два перпендикуляра к направлению
        const l = Math.hypot(x, z) || 1e-6, rx = -z / l, rz = x / l, ux = -rz * y, uy = rz * x - rx * z, uz = rx * y
        const cr = Math.cos(q) * m, cu = Math.sin(q) * m
        x += rx * cr + ux * cu; y += uy * cu; z += rz * cr + uz * cu
        const L = Math.hypot(x, y, z); x /= L; y /= L; z /= L
      }
      if (d.kind === 'rail') { this.rail(a, d, ox, oy, oz, x, y, z); continue }
      if (d.kind === 'arc') { this.arc(a, d, ox, oy, oz, x, y, z); continue }
      this.bullets.push({ x: ox, y: oy, z: oz, ox, oy, oz, vx: x * d.vel, vy: y * d.vel, vz: z * d.vel, t: 0, w: d, a, team, kind: d.kind, veh, n: 0, seed: this.rng(), stuck: null, life: d.kind === 'flame' ? 0.62 : d.kind === 'bullet' ? 0.9 : 6 })
      if (d.kind === 'flame') { const b = this.bullets[this.bullets.length - 1], v = 24 + this.rng() * 5; b.vx = x * v; b.vy = y * v; b.vz = z * v }
    }
    if (!d.quiet) this.ai.noise(ox, oz, d.kind === 'bullet' ? 60 : 75, team, a)
  }

  // Ближайший боец на отрезке. Возвращает {a, t, head}
  hitActor(ox, oy, oz, dx, dy, dz, max, skip, team, pad = 0) {
    let best = null, bt = max, head = false
    for (const o of this.actors) {
      if (!o.alive || o === skip || o.mode === 'veh' || (team >= 0 && o.team === team)) continue
      const rx = o.x + o.lx * 0.7 - ox, rz = o.z + o.lz * 0.7 - oz, l2 = dx * dx + dz * dz
      const tc = l2 > 1e-9 ? (rx * dx + rz * dz) / l2 : 0
      if (tc < -1 || tc > bt + 2) continue
      const px = rx - dx * tc, pz = rz - dz * tc, d2 = px * px + pz * pz
      if (d2 > (0.5 + pad) ** 2) continue
      if (o.pr > 0.5) { // лежачий: тело вытянуто вдоль взгляда, голова впереди
        const sy = Math.sin(o.yaw), cy = Math.cos(o.yaw)
        for (const [along, r, isHead] of [[0.72, 0.2, true], [0.3, 0.3, false], [-0.2, 0.28, false], [-0.68, 0.24, false]]) {
          const ax = o.x - sy * along - ox, ay = o.y + (isHead ? 0.38 : 0.24) - oy, az = o.z - cy * along - oz, th = ax * dx + ay * dy + az * dz, q2 = ax * ax + ay * ay + az * az - th * th, hr = r + pad * 0.6
          if (q2 < hr * hr && th > 0 && th - hr < bt) { bt = Math.max(0, th - Math.sqrt(hr * hr - q2)); best = o; head = isHead }
        }
        continue
      }
      const H = this.heightOf(o), lean = o.sprint ? 0.12 : 0
      // голова: шар
      const f = o.yaw, hx = o.x + o.lx * 0.85 - Math.sin(f) * (0.05 + lean), hz = o.z + o.lz * 0.85 - Math.cos(f) * (0.05 + lean), hy = o.y + H - 0.15
      const ax = hx - ox, ay = hy - oy, az = hz - oz, th = ax * dx + ay * dy + az * dz
      const q2 = ax * ax + ay * ay + az * az - th * th, hr = 0.18 + pad * 0.6
      if (q2 < hr * hr && th > 0 && th - hr < bt) { bt = th - Math.sqrt(hr * hr - q2); best = o; head = true; continue }
      const R = 0.31 + pad
      if (d2 > R * R) continue
      const half = Math.sqrt((R * R - d2) / Math.max(l2, 1e-9))
      let t = Math.max(0, tc - half); const te = tc + half
      const y0 = oy + dy * t, y1 = oy + dy * te, lo = o.y, hi = o.y + H - 0.28
      if ((y0 < lo && y1 < lo) || (y0 > hi && y1 > hi)) continue
      if (y0 > hi && dy < 0) t = (hi - oy) / dy; else if (y0 < lo && dy > 0) t = (lo - oy) / dy
      if (t < bt && t >= 0) { bt = t; best = o; head = false }
    }
    if (!best) return null
    hitA.a = best; hitA.t = bt; hitA.head = head
    return hitA
  }

  stepBullets(dt) {
    const list = this.bullets, W = this.world
    for (let n = list.length - 1; n >= 0; n--) {
      const b = list[n], d = b.w
      b.t += dt
      let dead = b.t > b.life
      if (b.stuck) {
        if (b.stuck.a) { const o = b.stuck.a; b.x = o.x; b.y = o.y + 1.1; b.z = o.z }
        if (b.t > b.stuckT + 0.75) { this.explode(b.x, b.y, b.z, d.splash, d.dmg, b.a, 'harpoon', b.team); dead = true }
        if (dead) { list[n] = list[list.length - 1]; list.pop() }
        continue
      }
      if (dead) { if (d.splash && b.kind !== 'bullet') this.explode(b.x, b.y, b.z, d.splash, d.dmg, b.a, b.kind, b.team); list[n] = list[list.length - 1]; list.pop(); continue }
      b.vy -= (d.grav || 0) * dt
      if (b.kind === 'flame') { const k = Math.exp(-dt * 2.2); b.vx *= k; b.vz *= k; b.vy = b.vy * k + 5 * dt }
      const v = Math.hypot(b.vx, b.vy, b.vz), L = v * dt, dx = b.vx / v, dy = b.vy / v, dz = b.vz / v
      const h = W.raycast(b.x, b.y, b.z, dx, dy, dz, L)
      let max = h ? h.t : L
      const vh = this.veh.ray(b.x, b.y, b.z, dx, dy, dz, max, b.veh)
      if (vh) max = vh.t
      const gh = this.gadgets.length ? this.hitGadget(b.x, b.y, b.z, dx, dy, dz, max, b.team) : null
      if (gh) max = gh.t
      const pad = b.kind === 'flame' ? 0.25 + b.t * 1.3 : b.kind === 'plasma' ? 0.16 : 0
      const ah = this.hitActor(b.x, b.y, b.z, dx, dy, dz, max, b.a, -1, pad)
      if (ah && ah.a.team !== b.team) {
        const x = b.x + dx * ah.t, y = b.y + dy * ah.t, z = b.z + dz * ah.t, o = ah.a, head = ah.head
        if (this.blocks(o, dx, dz, y)) {
          this.hurtShield(o, d.dmg * (d.splash ? 1.5 : 1))
          if (d.splash) this.explode(x - dx * 0.3, y, z - dz * 0.3, d.splash, d.dmg, b.a, b.kind, b.team)
          else if (b.kind !== 'flame') this.ev('impact', { x, y, z, nx: -dx, ny: -dy, nz: -dz, mat: 'metal', w: d })
          list[n] = list[list.length - 1]; list.pop(); continue
        }
        if (b.kind === 'stick') { b.stuck = { a: o }; b.stuckT = b.t; this.hurt(o, 20, b.a, d.id); this.ev('stick', { x, y, z }); continue }
        if (d.splash) { this.hurt(o, d.dmg * 0.35, b.a, d.id); this.explode(x, y, z, d.splash, d.dmg, b.a, b.kind, b.team) } else {
          const dist = Math.hypot(x - b.ox, y - b.oy, z - b.oz)
          const f = d.fall ? lerp(1, d.fall[2], sat((dist - d.fall[0]) / (d.fall[1] - d.fall[0]))) : 1
          if (d.burn) { o.burn = Math.max(o.burn, b.kind === 'flame' ? 2.2 : 1); o.burnBy = b.a }
          this.ev('blood', { x, y, z, dx, dy, dz, a: o, head, flame: b.kind === 'flame' })
          this.hurt(o, d.dmg * f * (head ? d.head : 1), b.a, d.id, false, head, dx, dy, dz)
        }
        dead = true
      } else if (gh) {
        const x = b.x + dx * gh.t, y = b.y + dy * gh.t, z = b.z + dz * gh.t
        if (d.splash) this.explode(x, y, z, d.splash, d.dmg, b.a, b.kind, b.team)
        else { this.hurtGadget(gh.g, d.dmg, b.a); if (b.kind !== 'flame') this.ev('impact', { x, y, z, nx: -dx, ny: -dy, nz: -dz, mat: 'metal', w: d }) }
        dead = true
      } else if (vh) {
        const x = b.x + dx * vh.t, y = b.y + dy * vh.t, z = b.z + dz * vh.t
        if (d.splash) this.explode(x, y, z, d.splash, d.dmg, b.a, b.kind, b.team, vh.v)
        else { this.veh.hurt(vh.v, d.dmg * (d.vk || 1), b.a, 'bullet', vh.tail); if (b.kind !== 'flame') this.ev('impact', { x, y, z, nx: -dx, ny: -dy, nz: -dz, mat: 'metal', w: d }) }
        dead = true
      } else if (h) {
        const x = h.x, y = h.y, z = h.z, c = h.col, nx = h.nx, ny = h.ny, nz = h.nz
        if (b.kind === 'stick') { b.x = x - dx * 0.05; b.y = y - dy * 0.05; b.z = z - dz * 0.05; b.stuck = {}; b.stuckT = b.t; this.ev('stick', { x, y, z }); continue }
        if (b.kind === 'lob' && b.t < 0.12) { b.t = 0.12 }
        if (d.splash) this.explode(x + nx * 0.1, y + ny * 0.1, z + nz * 0.1, d.splash, d.dmg, b.a, b.kind, b.team)
        else {
          if (b.kind !== 'flame') this.ev('impact', { x, y, z, nx, ny, nz, mat: c ? c.mat : y < WATER ? 'water' : W.wheatAt(x, z) > 0.4 ? 'hay' : 'dirt', w: d, panel: c && c.panel })
          else if (this.rng() < 0.05 && ny > 0.5) this.fires.push({ x, y, z, r: 1.1, t: 0, life: 3.4, a: b.a, team: b.team })
          if (c && c.panel) this.hitPanel(c.panel, d.dmg * (c.panel.def.wall ? 0.16 : 0.75), b.a, dx, dz)
        }
        dead = true
      } else {
        // свист мимо игрока
        const p = this.player
        if (p && p.alive && b.team !== p.team && b.kind === 'bullet' && !b.whiz) { const ex = p.x - b.x, ey = this.eyeY(p) - b.y, ez = p.z - b.z, tt = ex * dx + ey * dy + ez * dz; if (tt > 0 && tt < L) { const q = Math.hypot(ex - dx * tt, ey - dy * tt, ez - dz * tt); if (q < 2.2) { b.whiz = 1; this.ev('whiz', { x: b.x + dx * tt, y: b.y + dy * tt, z: b.z + dz * tt }) } } }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
        if (Math.abs(b.x) > HALF + 60 || Math.abs(b.z) > HALF + 60) dead = true
      }
      if (dead) { list[n] = list[list.length - 1]; list.pop() }
    }
  }
  rail(a, d, ox, oy, oz, dx, dy, dz) {
    // пробивает бойцов и тонкие стены насквозь
    let x = ox, y = oy, z = oz, left = d.range, pierce = 3, end = d.range
    for (let k = 0; k < 6; k++) {
      const h = this.world.raycast(x, y, z, dx, dy, dz, left)
      const lim = h ? h.t : left
      const hx = h && h.x, hy = h && h.y, hz = h && h.z, hc = h && h.col, nx = h && h.nx, ny = h && h.ny, nz = h && h.nz
      for (const o of this.actors) {
        if (!o.alive || o.team === a.team || o.railT === this.time) continue
        const r = this.hitOne(o, x, y, z, dx, dy, dz, lim)
        if (r && this.blocks(o, dx, dz, y + dy * r.t)) { o.railT = this.time; this.hurtShield(o, d.dmg * 2); this.ev('impact', { x: x + dx * r.t, y: y + dy * r.t, z: z + dz * r.t, nx: -dx, ny: -dy, nz: -dz, mat: 'metal', w: d, big: 1 }); continue }
        if (r) { o.railT = this.time; this.ev('blood', { x: x + dx * r.t, y: y + dy * r.t, z: z + dz * r.t, dx, dy, dz, a: o, head: r.head }); this.hurt(o, d.dmg * (r.head ? d.head : 1), a, d.id, false, r.head, dx, dy, dz) }
      }
      const gh = this.gadgets.length ? this.hitGadget(x, y, z, dx, dy, dz, lim, a.team) : null
      if (gh) this.hurtGadget(gh.g, d.dmg, a)
      const vh = this.veh.ray(x, y, z, dx, dy, dz, lim, null)
      if (vh) { this.veh.hurt(vh.v, d.dmg * 2, a, 'rail', vh.tail); end = Math.hypot(x + dx * vh.t - ox, y + dy * vh.t - oy, z + dz * vh.t - oz); break }
      if (!h) break
      this.ev('impact', { x: hx, y: hy, z: hz, nx, ny, nz, mat: hc ? hc.mat : 'dirt', w: d, big: 1 })
      end = Math.hypot(hx - ox, hy - oy, hz - oz)
      if (hc && hc.panel) this.hitPanel(hc.panel, 70, a, dx, dz)
      if (!hc || hc.hx > 0.6 && hc.hz > 0.6 || --pierce <= 0) break
      x = hx + dx * 0.7; y = hy + dy * 0.7; z = hz + dz * 0.7; left = d.range - end
      if (left <= 1) break
      end = d.range
    }
    this.ev('rail', { a, ox, oy, oz, x: ox + dx * end, y: oy + dy * end, z: oz + dz * end })
  }
  hitOne(o, x, y, z, dx, dy, dz, max) {
    const all = this.actors; this.actors = [o]
    const r = this.hitActor(x, y, z, dx, dy, dz, max, null, -1, 0.06); this.actors = all
    return r
  }
  arc(a, d, ox, oy, oz, dx, dy, dz) {
    // цепная молния: берёт цель в конусе и прыгает дальше
    const pts = [], hit = new Set()
    let cx = ox, cy = oy, cz = oz, range = d.range, cone = 0.93
    for (let k = 0; k < d.chain; k++) {
      let best = null, bs = 1e9
      for (const o of this.actors) {
        if (!o.alive || o.team === a.team || hit.has(o) || o.mode === 'veh') continue
        const ex = o.x - cx, ey = o.y + 1 - cy, ez = o.z - cz, L = Math.hypot(ex, ey, ez)
        if (L > range) continue
        if (k === 0 && (ex * dx + ey * dy + ez * dz) / L < cone) continue
        const s = L * (k === 0 ? 2 - (ex * dx + ey * dy + ez * dz) / L : 1)
        if (s < bs && this.world.los(cx, cy, cz, o.x, o.y + 1.1, o.z, false)) { bs = s; best = o }
      }
      if (!best) break
      hit.add(best)
      if (this.blocks(best, best.x - cx, best.z - cz, best.y + 1.1)) { pts.push(best.x, best.y + 1.1, best.z); this.hurtShield(best, d.dmg); break }
      cx = best.x; cy = best.y + 1.1; cz = best.z; range = 9
      pts.push(cx, cy, cz)
      this.hurt(best, d.dmg * (k ? 0.6 : 1), a, d.id)
      best.stun = Math.max(best.stun, 0.12)
    }
    if (!pts.length) {
      const h = this.world.raycast(ox, oy, oz, dx, dy, dz, d.range * 0.75), t = h ? h.t : d.range * 0.6
      pts.push(ox + dx * t, oy + dy * t, oz + dz * t)
      const vh = this.veh.ray(ox, oy, oz, dx, dy, dz, d.range, null); if (vh && vh.v.team !== a.team) this.veh.hurt(vh.v, d.dmg * 1.6, a, 'arc')
      if (h && h.col && h.col.panel) this.hitPanel(h.col.panel, d.dmg * 0.4, a, dx, dz)
    }
    this.ev('arc', { a, pts, hit: hit.size })
  }
  meleeHit(a, d) {
    const dir = this.aimDir(a, tmpA), ey = this.eyeY(a)
    this.ev('swing', { a, w: d })
    let best = null, bs = 1e9
    for (const o of this.actors) {
      if (!o.alive || o.team === a.team || o.mode === 'veh') continue
      const ex = o.x - a.x, ez = o.z - a.z, L = Math.hypot(ex, ez)
      if (L > d.range || Math.abs(o.y - a.y) > 1.9) continue
      if (L > 0.6 && (ex * dir.x + ez * dir.z) / L < 0.55) continue
      if (L < bs) { bs = L; best = o }
    }
    if (best && this.blocks(best, dir.x, dir.z, best.y + 1.1)) {
      this.hurtShield(best, d.dmg); this.ev('impact', { x: best.x - dir.x * 0.6, y: best.y + 1.2, z: best.z - dir.z * 0.6, nx: -dir.x, ny: 0, nz: -dir.z, mat: 'metal', w: d, melee: 1 })
      return
    }
    const gh = !best && this.gadgets.length ? this.hitGadget(a.x, ey, a.z, dir.x, dir.y, dir.z, d.range, a.team) : null
    if (gh) { this.hurtGadget(gh.g, d.dmg, a); return }
    if (best) {
      // удар в спину тихо снимает сразу
      const back = Math.cos(wrap(best.yaw - Math.atan2(-(best.x - a.x), -(best.z - a.z)))) > 0.35
      this.ev('blood', { x: best.x, y: best.y + 1.2, z: best.z, dx: dir.x, dy: 0.2, dz: dir.z, a: best, head: back })
      this.hurt(best, back ? 200 : d.dmg, a, back ? 'back' : d.id, false, false, dir.x, 0.25, dir.z, 5)
      return
    }
    const h = this.world.raycast(a.x, ey, a.z, dir.x, dir.y, dir.z, d.range)
    if (h) { this.ev('impact', { x: h.x, y: h.y, z: h.z, nx: h.nx, ny: h.ny, nz: h.nz, mat: h.col ? h.col.mat : 'dirt', w: d, melee: 1 }); if (h.col && h.col.panel) this.hitPanel(h.col.panel, d.dmg * 0.5, a, dir.x, dir.z) }
    const vh = this.veh.ray(a.x, ey, a.z, dir.x, dir.y, dir.z, d.range, null); if (vh) this.veh.hurt(vh.v, d.dmg, a, 'melee')
  }

  // ---------- гранаты ----------
  releaseNade(a) {
    const k = a.throwK, d = GRENADES[k]
    a.throwK = null
    if (a.nade[k] <= 0) { a.cook = 0; return }
    a.nade[k]--
    const dir = this.aimDir(a, tmpA)
    const v = 19 * (a.aimPow || 1), up = 0.18
    this.nades.push({ k, x: a.x + dir.x * 0.5, y: this.eyeY(a) + 0.1, z: a.z + dir.z * 0.5, vx: dir.x * v + a.vx * 0.5, vy: (dir.y + up) * v, vz: dir.z * v + a.vz * 0.5, t: k === 'frag' ? a.cook : 0, fuse: d.fuse, a, team: a.team, rest: 0, stuck: null, spin: this.rng() * 6 })
    a.cook = 0
    if (!a.nade[a.nk]) { for (const q in a.nade) if (a.nade[q] > 0) { a.nk = q; break } }
  }
  stepNades(dt) {
    for (let n = this.nades.length - 1; n >= 0; n--) {
      const g = this.nades[n], d = GRENADES[g.k]
      g.t += dt
      let boom = g.t >= g.fuse
      if (g.stuck) { if (g.stuck.a) { if (g.stuck.a.alive) { g.x = g.stuck.a.x; g.y = g.stuck.a.y + 1.2; g.z = g.stuck.a.z } } else if (g.stuck.v) { g.x = g.stuck.v.x; g.y = g.stuck.v.y + 1.6; g.z = g.stuck.v.z } } else if (!g.rest) {
        g.vy -= 17 * dt
        const v = Math.hypot(g.vx, g.vy, g.vz) || 1e-6, L = v * dt, dx = g.vx / v, dy = g.vy / v, dz = g.vz / v
        const h = this.world.raycast(g.x, g.y, g.z, dx, dy, dz, L + 0.06)
        if (d.stick || d.impact) {
          const q = this.hitActor(g.x, g.y, g.z, dx, dy, dz, h ? h.t : L, g.a, g.team, 0.15), vh = this.veh.ray(g.x, g.y, g.z, dx, dy, dz, L, null)
          if (q || vh) { if (d.impact) boom = true; else { g.stuck = q ? { a: q.a } : { v: vh.v }; g.t = 0; this.ev('stick', { x: g.x, y: g.y, z: g.z }) } }
        }
        if (h && !g.stuck && !boom) {
          g.x = h.x + h.nx * 0.07; g.y = h.y + h.ny * 0.07; g.z = h.z + h.nz * 0.07
          if (d.impact) boom = true
          else if (d.stick) { g.stuck = {}; g.t = 0; this.ev('stick', { x: g.x, y: g.y, z: g.z }) } else {
            const vn = g.vx * h.nx + g.vy * h.ny + g.vz * h.nz, e = 1.38
            g.vx = (g.vx - h.nx * vn * e) * 0.66; g.vy = (g.vy - h.ny * vn * e) * 0.66; g.vz = (g.vz - h.nz * vn * e) * 0.66
            if (vn < -2) this.ev('bounce', { x: g.x, y: g.y, z: g.z, v: -vn })
            if (h.ny > 0.7 && Math.hypot(g.vx, g.vy, g.vz) < 1.2) g.rest = 1
          }
        } else if (!g.stuck) { g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt }
      }
      if (boom) { this.nades.splice(n, 1); this.popNade(g, d) }
    }
  }
  popNade(g, d) {
    const { x, y, z, a, team } = g
    if (g.k === 'frag' || g.k === 'sticky') this.explode(x, y + 0.1, z, d.splash, d.dmg, a, g.k, team)
    else if (g.k === 'smoke') { this.world.smokes.push({ x, y: y + 1.3, z, r: 0.5, t: 0, life: 14, a }); this.ev('smoke', { x, y, z }) } else if (g.k === 'fire') {
      const gy = this.world.ground(x, z, y + 0.5)
      this.fires.push({ x, y: gy, z, r: 3.6, t: 0, life: 7, a, team, big: 1 }); this.ev('molotov', { x, y: gy, z })
    } else if (g.k === 'emp') {
      this.ev('emp', { x, y, z, r: d.splash })
      for (const o of this.actors) if (o.alive && o.team !== team && Math.hypot(o.x - x, o.y + 1 - y, o.z - z) < d.splash && this.world.los(x, y + 0.2, z, o.x, o.y + 1.2, o.z, false)) { o.stun = 3.2; o.lastHurt = this.time; this.hurt(o, 12, a, 'emp') }
      this.veh.emp(x, y, z, d.splash, team)
    } else if (g.k === 'hole') { this.holes.push({ x, y: y + 1.7, z, r: d.splash, t: 0, life: 2.3, a, team }); this.ev('hole', { x, y: y + 1.7, z }) }
  }
  stepZones(dt) {
    const S = this.world.smokes
    for (let i = S.length - 1; i >= 0; i--) { const s = S[i]; s.t += dt; s.r = 4.6 * smooth(0, 1.6, s.t) * (1 - smooth(s.life - 3, s.life, s.t)); if (s.t > s.life) S.splice(i, 1) }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt
      if (f.t > f.life) { this.fires.splice(i, 1); continue }
      for (const o of this.actors) if (o.alive && o.mode === 'foot' && (o.team !== f.team || o === f.a) && Math.abs(o.y - f.y) < 1.6 && Math.hypot(o.x - f.x, o.z - f.z) < f.r) { o.burn = Math.max(o.burn, 0.9); o.burnBy = f.a; this.hurt(o, (f.big ? 26 : 12) * dt, f.a, 'fire', true) }
    }
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const h = this.holes[i]; h.t += dt
      for (const o of this.actors) {
        if (!o.alive || o.mode === 'veh' || o.team === h.team) continue
        const ex = h.x - o.x, ey = h.y - o.y - 1, ez = h.z - o.z, L = Math.hypot(ex, ey, ez)
        if (L < h.r && L > 0.4) { const k = (1 - L / h.r) * 60 + 22; o.vx += (ex / L) * k * dt; o.vz += (ez / L) * k * dt; o.vy += (ey / L) * k * 1.4 * dt; o.ground = false; if (L < 1.6) this.hurt(o, 60 * dt, h.a, 'hole', true) }
      }
      if (h.t > h.life) { this.holes.splice(i, 1); this.explode(h.x, h.y, h.z, 6.5, 115, h.a, 'hole', h.team) }
    }
  }

  explode(x, y, z, r, dmg, by, kind, team, direct) {
    this.ev('explosion', { x, y, z, r, kind, team })
    this.ai.noise(x, z, 60, team, by)
    for (const o of this.actors) {
      if (!o.alive || o.mode === 'veh') continue
      const ex = o.x - x, ey = o.y + 0.95 - y, ez = o.z - z, L = Math.hypot(ex, ey, ez)
      if (L > r) continue
      const foe = o.team !== team, self = o === by
      if (!foe && !self) continue
      if (L > 1.2 && !this.world.los(x, y + 0.25, z, o.x, o.y + 1.2, o.z, false) && !this.world.los(x, y + 0.25, z, o.x, o.y + 0.5, o.z, false)) continue
      let f = 1 - (L / r) ** 1.4; const q = L || 1
      // взрыв перед щитом бьёт вполсилы и слабее
      if (o.shield && -ex * -Math.sin(o.yaw) - ez * -Math.cos(o.yaw) > 0) { this.hurtShield(o, dmg * f); f *= 0.35 }
      this.hurt(o, dmg * f * (self ? 0.45 : 1), by, kind, false, false, ex / q, ey / q + 0.45, ez / q, 5 + 9 * f)
      if (o.alive) { o.vx += (ex / q) * 7 * f; o.vz += (ez / q) * 7 * f; o.vy += 4.5 * f; o.ground = false }
    }
    this.veh.blast(x, y, z, r, dmg, by, team, direct)
    for (const g of this.gadgets) { const L = Math.hypot(g.x - x, this.gy(g) - y, g.z - z); if (g.alive && L < r) this.hurtGadget(g, dmg * (1 - L / r), by) }
    // стены и предметы
    const seen = new Set(), n = Math.ceil(r / 8)
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const c of this.world.cellAt(x + a * 8, z + b * 8)) if (c.panel && !seen.has(c.panel)) {
      const p = c.panel; seen.add(p)
      if (p.max > 1e8) continue
      // у крупной постройки меряем до стены, а не до середины
      const L = Math.max(0, Math.hypot(p.x - x, (p.def.wall ? p.y + 1.6 : p.y + 0.6) - y, p.z - z) - (p.def.big ? p.def.boxes[0][3] + 0.8 : 0.8))
      if (L < r) hits.push(p, dmg * 1.9 * (1 - L / r))
    }
    const h = hits.splice(0)
    for (let i = 0; i < h.length; i += 2) { const p = h[i], L = Math.hypot(p.x - x, p.z - z) || 1; this.hitPanel(p, h[i + 1], by, (p.x - x) / L, (p.z - z) / L, true) }
  }
  hitPanel(p, dmg, by, dx = 0, dz = 0, blast = false) {
    if (!p.alive || p.max > 1e8 || (p.def.big && !blast)) return
    if (p.def.bridge && by && by.bot) dmg *= 0.35 // боты мосты нарочно не ломают
    p.hp -= dmg
    if (p.hp > 0) return
    p.alive = false
    for (const c of p.cols) this.world.removeCol(c)
    this.ev('break', { p, dx, dz, blast })
    if (p.def.big) this.ruin(p, by)
    if (p.def.boom) { this.strikes.push({ kind: 'delay', t: 0.06 + this.rng() * 0.14, x: p.x, y: p.y + 0.5, z: p.z, by, big: p.def.boom > 1 }) }
    const b = p.bld
    if (b && p.def.wall && !b.down) { b.lost++; if (b.walls > 5 && b.lost / b.walls > 0.62) this.strikes.push({ kind: 'collapse', t: 0.5, b, by }), b.down = true; else if (b.fallT !== this.time) { b.fallT = this.time; this.strikes.push({ kind: 'settle', t: 0.22, b, by }) } }
  }
  // рухнувшая постройка остаётся грудой обломков, за которой можно укрыться, и давит тех, кто рядом
  ruin(p, by) {
    if (p.def.bridge) { p.cols = []; return } // мост просто уходит в воду
    const [, , , hx, , hz] = p.def.boxes[0]
    p.cols = [this.world.addBox({ x: p.x, y: p.y + 0.45, z: p.z, hx: hx * 0.75, hy: 0.45, hz: hz * 0.75, yaw: p.yaw, kind: 0, mat: 'stone', panel: p })]
    for (const o of this.actors) if (o.alive && o.mode === 'foot' && Math.hypot(o.x - p.x, o.z - p.z) < Math.max(hx, hz) + 2) this.hurt(o, 70, by && by.team !== o.team ? by : null, 'collapse')
  }
  // Что осталось без опоры, падает: крыша без стен под ней, стена без этажа
  loose(b) {
    const near = (p, f, r, ok) => b.panels.some((q) => q.alive && q !== p && q.fl === f && ok(q) && Math.max(Math.abs(q.lx - p.lx), Math.abs(q.lz - p.lz)) <= r), out = [], wall = (q) => q.def.wall && q.type !== 'half' && q.type !== 'rail', any = (q) => wall(q) || q.type === 'post'
    for (const p of b.panels) {
      if (!p.alive || p.fl === 0 || p.type === 'base') continue
      if (p.type === 'floor' || p.type === 'roof') { if (!near(p, p.fl - 1, 2.1, wall) && !(near(p, p.fl - 1, 6.1, wall) && near(p, p.fl, 4.1, (q) => q.type === p.type && near(q, q.fl - 1, 2.1, wall)))) out.push(p) } else if (p.type === 'gable') { if (!near(p, p.fl - 1, 2.1, wall)) out.push(p) } else if (!near(p, p.fl - 1, 2.1, any) && !near(p, p.fl, 2.1, (q) => q.type === 'floor' || q.type === 'roof')) out.push(p)
    }
    return out
  }
  settle(b, by) { let n = 0; for (const p of this.loose(b)) { n++; p.alive = false; for (const c of p.cols) this.world.removeCol(c); this.ev('break', { p, dx: 0, dz: 0, blast: true, fall: 1 }) } if (n) this.strikes.push({ kind: 'settle', t: 0.16, b, by }) }
  collapse(b, by) {
    this.ev('collapse', { b })
    for (const p of b.panels) if (p.alive && p.type !== 'base') { p.alive = false; for (const c of p.cols) this.world.removeCol(c); this.ev('break', { p, dx: 0, dz: 0, blast: true, fall: 1 }) }
    for (const o of this.actors) if (o.alive && o.mode === 'foot') { const dx = o.x - b.x, dz = o.z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw); if (Math.abs(dx * c - dz * s) < b.w / 2 && Math.abs(dx * s + dz * c) < b.d / 2 && o.y < b.y + b.h + 1) this.hurt(o, 90, by && by.team !== o.team ? by : null, 'collapse') }
  }
  // ---------- налёты ----------
  callStrike(a, kind, x, z) {
    const y = this.world.height(x, z), yaw = a ? a.yaw : this.rng() * TAU
    this.ev('strike', { kind, x, y, z, yaw, team: a ? a.team : -1, a })
    if (kind === 'drone') { this.addGadget('hunter', a, a.x, a.y + 7, a.z, { hp: 110, life: 28, r: 0.6, fireT: 1, scanT: 0, tgt: null, a: 0, px: a.x, pz: a.z }); return }
    // батарея кладёт снаряды по кругу несколько секунд
    if (kind === 'artillery') { for (let i = 0; i < 14; i++) { const q = this.rng() * TAU, r = Math.sqrt(this.rng()) * 17; this.strikes.push({ kind: 'bomb', t: 2 + i * 0.32 + this.rng() * 0.2, x: x + Math.cos(q) * r, z: z + Math.sin(q) * r, by: a, team: a ? a.team : -1 }) } return }
    if (kind === 'air') for (let i = 0; i < 7; i++) { const t = (i - 3) * 7; this.strikes.push({ kind: 'bomb', t: 2.6 + i * 0.11, x: x - Math.sin(yaw) * t + this.rng.range(-2, 2), z: z - Math.cos(yaw) * t + this.rng.range(-2, 2), by: a, team: a ? a.team : -1 }) } else this.strikes.push({ kind: 'laser', t: 1.6, dur: 4.2, x, z, by: a, team: a ? a.team : -1, tick: 0 })
  }
  stepStrikes(dt) {
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i]; s.t -= dt
      if (s.t > 0) continue
      if (s.kind === 'laser') {
        // орбитальный луч ползёт к ближайшему врагу
        if (!s.on) { s.on = 1; this.ev('laserOn', { s }) }
        let best = null, bd = 28
        for (const o of this.actors) if (o.alive && o.team !== s.team) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < bd) { bd = d; best = o } }
        if (best) { const k = Math.min(1, (5.5 * dt) / (bd || 1)); s.x += (best.x - s.x) * k; s.z += (best.z - s.z) * k }
        s.tick -= dt
        if (s.tick <= 0) { s.tick = 0.16; const y = this.world.ground(s.x, s.z, 60); for (const o of this.actors) if (o.alive && o.team !== s.team && o.mode !== 'veh' && Math.hypot(o.x - s.x, o.z - s.z) < 3.6) { this.hurt(o, 45, s.by, 'laser', false, false, 0, 1, 0, 8); o.burn = 2; o.burnBy = s.by }
          this.veh.blast(s.x, y, s.z, 4.5, 60, s.by, s.team); for (const c of this.world.cellAt(s.x, s.z).slice()) if (c.panel && Math.hypot(c.x - s.x, c.z - s.z) < 4) this.hitPanel(c.panel, 60, s.by, 0, 0, true); this.ev('laserTick', { x: s.x, y, z: s.z }) }
        if (s.t < -s.dur) { this.strikes.splice(i, 1); this.ev('laserOff', { s }) }
        continue
      }
      this.strikes.splice(i, 1)
      if (s.kind === 'delay') this.explode(s.x, s.y, s.z, s.big ? 12 : 5.5, s.big ? 190 : 105, s.by, 'barrel', s.by ? s.by.team : -1)
      else if (s.kind === 'call') this.callStrike(this.actors.find((a) => a.team === s.team && a.bot), 'air', s.x, s.z)
      else if (s.kind === 'collapse') this.collapse(s.b, s.by)
      else if (s.kind === 'settle') this.settle(s.b, s.by)
      else if (s.kind === 'bomb') this.explode(s.x, this.world.height(s.x, s.z) + 0.4, s.z, 9, 150, s.by, 'bomb', s.team)
    }
  }

  // ---------- урон ----------
  hurt(a, dmg, by, how, quiet = false, head = false, dx = 0, dy = 0, dz = 0, force = 2.4) {
    if (!a.alive || dmg <= 0 || (by && by !== a && by.team === a.team) || this.over >= 0) return
    if (a.prot > 0 && by !== a) dmg *= 0.25
    // в тире игрок неуязвим, а урон по мишеням без поправок
    if (this.mode === 'range') { if (a === this.player) return; if (by === this.player) scoreHit(this, a, dmg, head) }
    // в выживании своих мало: им легче, а первые волны бьют слабее
    if (this.mode === 'waves') dmg *= a.team === 0 ? Math.min(1, 0.55 + this.wave * 0.04) * (a.bot ? 0.8 : 1) : 1
    if (!a.bot) dmg *= [0.42, 0.62, 0.9][this.opt.difficulty] // игроку легче, чем ботам
    else if (by && !by.bot && !a.dummy) dmg *= 1.05
    a.hp -= dmg; a.lastHurt = this.time
    if (by && by !== a) { a.hurtBy = by; a.hurtT = this.time }
    if (!quiet || a === this.player || by === this.player) this.ev('hurt', { a, by, dmg, head, quiet, how })
    if (a.hp <= 0) this.kill(a, by, how, head, dx, dy, dz, force)
  }
  kill(a, by, how, head, dx, dy, dz, force) {
    a.alive = false; a.hp = 0; a.deaths++; a.emote = null
    a.wasVeh = !!a.veh; if (a.veh) this.veh.leave(a, true)
    a.shield = false; if (a.drone) this.detonate(a.drone)
    a.respawn = a.bot ? this.rng.range(4, 8) : 4
    if (this.mode === 'waves') { if (a === this.player) this.lives-- }
    else if (this.mode !== 'range' && this.mode !== 'royale' && (this.mode !== 'assault' || a.team === 0)) this.tickets[a.team] = Math.max(0, this.tickets[a.team] - 1)
    if (by && by !== a) {
      by.kills++; by.score += 100 + (head ? 25 : 0); by.streak++; by.best = Math.max(by.best, by.streak)
      // награды за серию без гибели: артиллерия, боевой дрон, авиаудар, дальше орбитальный луч
      const rw = by.bot || a.dummy ? null : REWARDS[by.streak] || (by.streak > 7 && (by.streak - 7) % 4 === 0 ? 'laser' : null)
      if (rw) { by.rewards.push(rw); this.ev('reward', { a: by, n: by.streak, kind: rw }) }
    }
    // оружие падает на землю
    const g = a.w.find((q) => q.d.slot === 0)
    if (a.dummy) {} else if (g && this.drops.length < 26) this.drops.push({ x: a.x, y: this.world.ground(a.x, a.z, a.y + 0.6), z: a.z, id: g.id, mag: g.mag, res: Math.max(g.res >> 1, g.d.mag), t: 0, yaw: this.rng() * TAU }); else if (g) { this.drops.shift() }
    this.ev('kill', { a, by, how, head, dx, dy, dz, force, vx: a.vx, vy: a.vy, vz: a.vz, blast: force > 4 })
  }
  pickup(a) {
    let b = null, bd = 2.2
    for (const d of this.drops) { if (this.slotFor(a, d.id) < 0) continue; const q = Math.hypot(d.x - a.x, d.z - a.z); if (q < bd && Math.abs(d.y - a.y) < 1.8) { bd = q; b = d } }
    return b
  }
  // в какой слот ляжет найденное оружие; -1: этому классу не взять
  slotFor(a, id) { const kind = WEAPONS[id].slot; if (a.w[a.cur].d.slot === kind) return a.cur; return a.w.findIndex((q) => q.d.slot === kind) }
  takeDrop(a, d) {
    const slot = this.slotFor(a, d.id); if (slot < 0 || a.shield) return
    const old = a.w[slot]
    this.drops.splice(this.drops.indexOf(d), 1)
    this.drops.push({ x: d.x, y: d.y, z: d.z, id: old.id, mag: old.mag, res: old.res, t: 0, yaw: d.yaw })
    a.w[slot] = { id: d.id, d: WEAPONS[d.id], mag: d.mag, res: d.res }
    a.cur = slot; a.reload = 0; a.swap = 0.4; this.ev('switch', { a, pick: 1 })
  }

  // ---------- матч ----------
  stepMatch(dt) {
    for (const f of this.flags) {
      f.n[0] = f.n[1] = 0
      if (!isActive(this, f)) { f.contested = false; continue }
      for (const a of this.actors) if (a.alive && a.mode !== 'drop' && Math.abs(a.x - f.x) < f.r && Math.abs(a.z - f.z) < f.r && (a.x - f.x) ** 2 + (a.z - f.z) ** 2 < f.r * f.r && (!a.veh || !a.veh.d.air || a.veh.y - f.y < 14)) f.n[a.team]++
      const adv = f.n[0] - f.n[1]
      f.contested = f.n[0] > 0 && f.n[1] > 0
      const was = f.owner
      if (adv !== 0) f.p = clamp(f.p + (Math.sign(adv) * Math.min(3, Math.abs(adv)) ** 0.7 * dt) / (this.mode === 'assault' ? 5.5 : this.mode === 'waves' ? 14 : 7.5), -1, 1)
      else if (!f.n[0] && !f.n[1] && f.owner < 0) f.p = damp(f.p, 0, 0.4, dt)
      else if (!f.n[0] && !f.n[1] && f.owner >= 0) f.p = clamp(f.p + (f.owner ? -1 : 1) * dt * 0.1, -1, 1)
      if (f.owner === 0 && f.p < 0) f.owner = -1
      if (f.owner === 1 && f.p > 0) f.owner = -1
      if (f.p >= 1) f.owner = 0
      if (f.p <= -1) f.owner = 1
      if (was !== f.owner) {
        this.ev('flag', { f, owner: f.owner, was })
        if (f.owner >= 0) for (const a of this.actors) if (a.alive && a.team === f.owner && (a.x - f.x) ** 2 + (a.z - f.z) ** 2 < f.r * f.r) { a.score += 200; a.caps++; if (!a.bot) this.ev('capture', { a, f }) }
      }
    }
    this.bleedT += dt
    if (this.mode === 'conquest' && this.bleedT > 3.2) {
      this.bleedT = 0
      const a = this.flags.filter((f) => f.owner === 0).length, b = this.flags.filter((f) => f.owner === 1).length
      if (a > b) this.tickets[1] = Math.max(0, this.tickets[1] - Math.min(3, a - b)); else if (b > a) this.tickets[0] = Math.max(0, this.tickets[0] - Math.min(3, b - a))
    }
    for (let i = this.drops.length - 1; i >= 0; i--) if ((this.drops[i].t += dt) > 40) this.drops.splice(i, 1)
    const win = this.mode === 'royale' ? stepRoyale(this, dt) : this.mode === 'waves' ? stepWaves(this, dt) : this.mode === 'assault' ? stepAssault(this, dt) : this.tickets[0] <= 0 || this.tickets[1] <= 0 ? (this.tickets[0] > this.tickets[1] ? 0 : 1) : -1
    if (win >= 0) { this.over = win; this.ev('over', { winner: win }); for (const a of this.actors) if (a.bot) { a.in.fire = false; a.in.mx = a.in.mz = 0 } }
    // фоновая авиация обеих сторон
    this.airT -= dt
    if (this.airT <= 0) {
      this.airT = this.rng.range(55, 95)
      const t = this.rng() < 0.5 ? 0 : 1, foes = this.actors.filter((a) => a.alive && a.team !== t && a.bot && a.mode === 'foot')
      if (foes.length) { const o = this.rng.pick(foes), by = this.actors.find((a) => a.team === t && a.bot); this.callStrike(by, 'air', o.x + this.rng.range(-9, 9), o.z + this.rng.range(-9, 9)) }
    }
  }
}
Object.assign(Sim.prototype, Abilities)
const IDLE = { mx: 0, mz: 0, alt: false, sprint: false, crouch: true, sneak: false, jump: false, fire: false, ads: false, reload: false, melee: false, throwHold: false, ability: false, up: 0 }
const tmpA = { x: 0, y: 0, z: 0 }, hitA = { a: null, t: 0, head: false }, hits = []
export { STEP }
