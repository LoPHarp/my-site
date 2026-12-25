// Боты: выбор точки, движение, поиск врага, укрытия, гранаты, техника.
import { activeFlags } from './assault.js'
import { stepSquad } from './squad.js'
import { clamp, damp, wrap, TAU, angDamp } from '../core/math.js'
import { WEAPONS } from './weapons.js'
import { WATER } from './world.js'

const LEVEL = [
  { react: 0.75, err: 4.6, settle: 1.5, burst: 0.65, see: 62 },
  { react: 0.48, err: 3.2, settle: 2.1, burst: 0.8, see: 76 },
  { react: 0.28, err: 2, settle: 3, burst: 1, see: 92 },
]
const RANGE = { sg: [3, 13], smg: [6, 26], ar: [12, 46], mg: [14, 50], sr: [35, 95], ex: [12, 48], en: [10, 42], ps: [6, 24], me: [0, 2] }

export class Ai {
  constructor(sim) { this.sim = sim; this.noises = []; this.plan = [{}, {}]; this.planT = 0; this.lv = LEVEL[sim.opt.difficulty] }
  init(a) {
    const n = this.sim.actors.filter((o) => o.team === a.team && o.bot).length - 1
    a.squad = (n / 4) | 0
    a.skill = this.sim.rng.range(0.75, 1.3)
  }
  reset(a) {
    Object.assign(a, { goal: a.goal ?? 2, tgt: null, seen: 0, lost: 9, react: 0, abT: 1 + this.sim.rng() * 3, think: this.sim.rng() * 0.3, scan: this.sim.rng() * 0.3, side: 1, sideT: 0, cover: null, coverT: 0, wait: 0, burstT: 0, pause: 0, aiErr: 6, px: a.x, pz: a.z, stuckT: 0, spot: null, spotT: 0, nadeT: this.sim.rng.range(4, 14), alert: null, danceT: 0, lead: 0 })
  }
  noise(x, z, r, team, by) { this.noises.push(x, z, r, team, by) }

  // Командование: раз в несколько секунд раздаёт отделениям точки
  strategy() {
    const S = this.sim
    if (S.mode === 'royale') return // отделения ведёт royale.js
    if (S.mode === 'assault') return this.assault()
    if (S.mode === 'waves') { for (let t = 0; t < 2; t++) for (let k = 0; k < 8; k++) this.plan[t][k] = 2; return }
    for (let t = 0; t < 2; t++) {
      const base = S.bases[t], sq = Math.max(1, Math.ceil(S.opt.perTeam / 4))
      const score = S.flags.map((f) => {
        const dist = Math.hypot(f.x - base.x, f.z - base.z) / 100
        let s = f.owner === t ? (f.n[1 - t] ? 2.6 : 0.2) : f.owner < 0 ? 2.8 : 2.2
        s -= dist * 0.42; if (f.id === 'C') s += 0.5
        return s + S.rng() * 0.9
      })
      const order = score.map((s, i) => [s, i]).sort((p, q) => q[0] - p[0])
      for (let k = 0; k < sq; k++) this.plan[t][k] = order[Math.min(k, order.length - 1) % 4][1]
      // отделение игрока идёт туда же, куда он
      const p = S.player
      if (p && p.team === t && p.alive) { let b = -1, bd = 60; for (const f of S.flags) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; b = f.i } } if (b >= 0) this.plan[t][0] = b }
    }
  }

  // штурм: обе стороны работают только по текущему участку
  assault() {
    const S = this.sim, act = activeFlags(S), sq = Math.max(1, Math.ceil(S.opt.perTeam / 4)), p = S.player
    for (let t = 0; t < 2; t++) {
      // нападающим важнее невзятые точки, защитникам те, где уже враг
      const order = act.map((f) => [(t === 0 ? (f.owner === 0 ? 0 : 2) + f.n[0] * 0.2 : f.n[0] * 0.6 + (f.owner === 1 ? 0.5 : 1)) + S.rng(), f.i]).sort((a, b) => b[0] - a[0])
      for (let k = 0; k < sq; k++) this.plan[t][k] = order[k % order.length][1]
      if (p && p.team === t && p.alive) { let b = -1, bd = 60; for (const f of act) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; b = f.i } } if (b >= 0) this.plan[t][0] = b }
    }
  }

  step(dt) {
    const S = this.sim
    this.planT -= dt
    if (this.planT <= 0) { this.planT = 9; this.strategy() }
    for (let i = 0; i < this.noises.length; i += 5) {
      const [x, z, r, team, by] = this.noises.slice(i, i + 5)
      for (const a of S.actors) if (a.bot && a.alive && a.team !== team && !a.tgt && (a.x - x) ** 2 + (a.z - z) ** 2 < r * r && S.rng() < 0.12) a.alert = { x, z, t: 2.5 }
      if (by) by.spotted = Math.max(by.spotted, 1.6)
    }
    this.noises.length = 0
    let onPlayer = 0
    for (const a of S.actors) if (a.bot && a.alive && a.tgt === S.player && S.player) onPlayer++
    this.onPlayer = onPlayer
    stepSquad(S, dt)
    for (const a of S.actors) {
      if (!a.bot || a.dummy || !a.alive) continue
      if (S.over >= 0) { this.finale(a, dt); continue }
      if (a.mode === 'drop') { this.fall(a, dt); continue }
      if (a.veh) { this.drive(a, dt); continue }
      this.soldier(a, dt)
    }
  }
  finale(a, dt) {
    const i = a.in
    i.mx = i.mz = 0; i.fire = i.ads = i.crouch = i.sprint = i.jump = false; i.throwHold = false
    if (a.mode === 'foot' && a.team === this.sim.over) { a.danceT += dt; if (!a.emote && a.danceT > a.id % 7 * 0.15 + 0.3) this.dance(a) }
  }
  dance(a) { a.emote = this.sim.rng.pick(['hopak', 'sirtaki', 'robot', 'spin', 'shuffle', 'cheer', 'wave']); a.emoteT = 0; this.sim.ev('emote', { a }) }
  fall(a) {
    const f = this.sim.flags[this.plan[a.team][a.squad] ?? 2], i = a.in
    const dx = f.x - a.x, dz = f.z - a.z, L = Math.hypot(dx, dz) || 1
    a.yaw = Math.atan2(-dx, -dz); i.mx = 0; i.mz = L > 14 ? 1 : 0; i.jump = false; i.fire = false
  }

  visible(a, o) {
    const S = this.sim
    const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz)
    if (o.veh) return d < 90 && S.world.los(a.x, S.eyeY(a), a.z, o.x, o.y + 1.4, o.z)
    let see = this.lv.see
    if (WEAPONS[a.w[a.cur].id].cls === 'sr') see *= 1.3
    // пшеница и присед прячут, выстрелы выдают
    if (o.spotted <= 0) {
      const w = S.world.wheatAt(o.x, o.z) > 0.4, v = Math.hypot(o.vx, o.vz)
      if (o.pr > 0.5) see = w ? 5 : see * 0.35; else if (w && o.cr > 0.5) see = 7; else if (w && o.sneak) see = 16
      else if (o.cr > 0.5) see *= 0.6; else if (o.sneak) see *= 0.5; else if (v > 6) see *= 1.15
      const face = Math.cos(wrap(Math.atan2(-dx, -dz) - a.yaw))
      if (face < 0.15) { if (d > (o.sneak || o.cr > 0.5 ? 2.2 : 7)) return false }
    }
    if (d > see * (S.storm ? 0.35 : S.weather === 'fog' ? 0.55 : S.weather === 'rain' ? 0.8 : 1)) return false
    return S.world.los(a.x, S.eyeY(a), a.z, o.x, o.y + (o.pr > 0.5 ? 0.45 : o.cr > 0.5 ? 0.9 : 1.35), o.z)
  }
  scanFor(a) {
    const S = this.sim
    let best = null, bs = 1e9
    for (const o of S.actors.concat(S.gadgets.filter((g) => g.kind === 'turret' || g.kind === 'hunter'))) {
      if (!o.alive || o.team === a.team || (o.mode === 'drop' && o.y - a.y > 40)) continue
      const d = Math.hypot(o.x - a.x, o.z - a.z)
      if (d > 105) continue
      let s = d + (o === a.tgt ? -14 : 0) + (o === a.hurtBy && S.time - a.hurtT < 3 ? -30 : 0)
      if (o === S.player && this.onPlayer > 3 && a.tgt !== o) s += 45
      if (o.veh) s += o.veh.kind === 'tank' && WEAPONS[a.w[0].id].cls !== 'ex' ? 70 : 12
      if (s < bs && this.visible(a, o)) { bs = s; best = o }
    }
    return best
  }

  soldier(a, dt) {
    const S = this.sim, i = a.in, r = S.rng, W = S.world
    i.jump = false; i.reload = false; i.melee = false; i.sneak = false; i.throwHold = false
    a.scan -= dt
    if (a.scan <= 0) {
      a.scan = r.range(0.22, 0.42)
      const t = this.scanFor(a)
      if (t) { if (t !== a.tgt) { a.react = this.lv.react * r.range(0.7, 1.4) / a.skill; a.aiErr = this.lv.err * (t === S.player ? 1.5 : 1.1); a.burstT = 0 } a.tgt = t; a.lost = 0; a.lx = t.x; a.ly = t.y; a.lz = t.z } else if (a.tgt) { a.lost += a.scan; if (a.lost > 2.4 || !a.tgt.alive) { const dead = !a.tgt.alive; a.tgt = null; if (dead && r() < 0.05 && !S.actors.some((o) => o.team !== a.team && o.alive && Math.hypot(o.x - a.x, o.z - a.z) < 40)) this.dance(a) } }
      this.pickWeapon(a)
    }
    i.ability = false
    if ((a.abT -= dt) <= 0) {
      a.abT = r.range(0.5, 1.1); this.ability(a)
      // свободное пулемётное гнездо рядом, а враг далеко: садимся
      if (a.tgt && !a.tgt.veh && Math.hypot(a.tgt.x - a.x, a.tgt.z - a.z) > 18 && !a.shield && r() < 0.6) for (const v of S.veh.list) if (v.kind === 'nest' && v.alive && !v.driver && Math.hypot(v.x - a.x, v.z - a.z) < 5) { S.veh.enter(a, v); return }
    }
    if (a.emote && (a.tgt || a.emoteT > 4)) a.emote = null
    if (a.emote) { i.mx = i.mz = 0; i.fire = false; return }
    const t = a.tgt
    if (t && !t.alive) a.tgt = null
    const g = a.w[a.cur], cls = g.d.cls, rng = RANGE[cls]
    let mx = 0, mz = 0, sprint = false, crouch = false, lookYaw = a.yaw, lookPitch = 0
    // --- куда идти ---
    // приказ игрока важнее общего плана
    const cmd = a.cmd, goal = this.plan[a.team][a.squad] ?? 2, F = cmd || S.flags[goal], flow = cmd ? cmd.flow : S.flow[goal]
    const fd = Math.hypot(F.x - a.x, F.z - a.z)
    let go = null
    // граната под ногами: бежать
    let danger = null
    for (const n of S.nades) if (n.team !== a.team && (n.k === 'frag' || n.k === 'sticky') && Math.hypot(n.x - a.x, n.z - a.z) < 5.5) danger = n
    for (const n of S.fires) if (Math.hypot(n.x - a.x, n.z - a.z) < n.r + 0.8) danger = n
    if (danger) { const dx = a.x - danger.x, dz = a.z - danger.z, l = Math.hypot(dx, dz) || 1; go = { x: dx / l, z: dz / l }; sprint = true } else if (a.cover && a.coverT > 0) {
      a.coverT -= dt
      const dx = a.cover.x - a.x, dz = a.cover.z - a.z, l = Math.hypot(dx, dz)
      if (l > 0.7) { go = { x: dx / l, z: dz / l }; sprint = l > 5 && !t } else { crouch = true; if (g.mag >= g.d.mag * 0.8 && a.hp > 60) a.coverT = 0 }
    } else if (t && a.lost < 1.2 && !(cmd && fd > F.r * 2.2)) {
      const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz) || 1
      a.sideT -= dt
      if (a.sideT <= 0) { a.sideT = r.range(0.7, 2.2); a.side = r() < 0.18 ? 0 : -a.side || r.sign(); a.duck = r() < 0.3 && d > 14 }
      let f = d > rng[1] ? 1 : d < rng[0] ? -0.8 : fd > F.r ? 0.35 : 0
      if (cls === 'me') f = 1
      if (cmd && cmd.type !== 'attack' && fd > F.r) f = Math.min(f, 0)
      const s = a.side * 0.85
      go = { x: (dx / d) * f + (-dz / d) * s, z: (dz / d) * f + (dx / d) * s }
      const l = Math.hypot(go.x, go.z); if (l > 0.1) { go.x /= l; go.z /= l; if (!this.free(a, go)) { a.side = -a.side; W.flowDir(flow, a.x, a.z, tmp); go = { x: tmp.x, z: tmp.z } } } else go = null
      crouch = a.duck && f < 0.5
      if (crouch) go = null
      // укрыться при ранении или перезарядке
      if ((a.hp < 42 || a.reload > 0.8) && a.coverT <= 0 && r() < dt * 3) this.findCover(a, t)
    } else if (fd > F.r * 0.75) {
      W.flowDir(flow, a.x, a.z, tmp); go = { x: tmp.x, z: tmp.z }; sprint = !a.alert && fd > (cmd ? 12 : 24)
      // держим дистанцию внутри отделения
      for (const o of S.actors) if (o !== a && o.alive && o.team === a.team && o.mode === 'foot') { const dx = a.x - o.x, dz = a.z - o.z, q = dx * dx + dz * dz; if (q < 5 && q > 0.01) { go.x += (dx / q) * 0.6; go.z += (dz / q) * 0.6 } }
      const l = Math.hypot(go.x, go.z) || 1; go.x /= l; go.z /= l
    } else {
      // держим точку: занимаем место и осматриваемся
      a.spotT -= dt
      if (!a.spot || a.spotT <= 0) { a.spotT = r.range(3, 8); for (let k = 0; k < 8; k++) { const q = r() * TAU, l = r.range(3, F.r - 1.5), x = F.x + Math.cos(q) * l, z = F.z + Math.sin(q) * l; if (W.walkable(x, z)) { a.spot = { x, z, q }; break } } }
      if (a.spot) { const dx = a.spot.x - a.x, dz = a.spot.z - a.z, l = Math.hypot(dx, dz); if (l > 1) go = { x: dx / l, z: dz / l }; else { crouch = a.id % 3 === 0; lookYaw = a.spot.q + Math.sin(S.time * 0.6 + a.id) * 0.9 + Math.PI } }
    }
    // --- куда смотреть и стрелять ---
    i.fire = false; i.ads = false
    if (t && a.lost < 1.6) {
      const seen = a.lost < 0.05 || a.scan > 0
      const tx = t.veh ? t.veh.x : t.x, tz = t.veh ? t.veh.z : t.z, ty = t.veh ? t.veh.y + 1.2 : t.kind === 'turret' ? t.y + 0.65 : t.y + (t.cr > 0.5 ? 0.75 : 1.22)
      const d = Math.hypot(tx - a.x, tz - a.z)
      const time = g.d.vel ? d / g.d.vel : 0
      const px = tx + t.vx * time * 0.85, pz = tz + t.vz * time * 0.85, py = ty + (g.d.grav ? 0.5 * g.d.grav * time * time : 0)
      a.react -= dt
      // прицел сходится к цели, но сбивается при движении цели
      const tv = Math.hypot(t.vx, t.vz), base = this.lv.err * (0.3 + tv * 0.035) * (t === S.player ? 1.25 : 1) / a.skill
      a.aiErr = damp(a.aiErr, base * (a.cr > 0.5 ? 0.8 : 1) + (a.stun > 0 ? 9 : 0), this.lv.settle, dt)
      a.wob = (a.wob || r() * 9) + dt * 2.3
      const e = (a.aiErr * Math.PI) / 180
      const ex = Math.sin(a.wob * 1.3 + a.id) * e, ey = Math.sin(a.wob * 1.7 + a.id * 2) * e * 0.6
      const ang = Math.atan2(-(px - a.x), -(pz - a.z)) + ex, pit = Math.atan2(py - S.eyeY(a), d) + ey
      a.yaw = angDamp(a.yaw, ang, 13, dt); a.pitch = damp(a.pitch, pit, 13, dt)
      a.aim = null
      const on = Math.abs(wrap(ang - a.yaw)) < 0.09 + 0.4 / d
      i.ads = d > 11 && cls !== 'me'
      if (a.react <= 0 && on && seen && a.lost < 0.6) {
        const max = g.d.range || (cls === 'sg' ? 24 : 110)
        if (d < max) {
          a.burstT -= dt
          if (a.burstT > 0) i.fire = !(g.d.splash && d < g.d.splash * 0.8)
          else if (a.burstT < -a.pause) { a.burstT = (g.d.mode === 'semi' ? 0.05 : r.range(0.25, 0.8)) * this.lv.burst + (d < 12 ? 0.4 : 0) + (g.d.spin ? 1.6 : 0) + (g.d.charge || 0) + (g.d.kind === 'arc' || g.d.kind === 'flame' ? 0.8 : 0); a.pause = r.range(0.2, 0.7) + (g.d.mode === 'semi' ? 0.35 : 0) + (cls === 'sr' ? 0.8 : 0) }
        }
      }
      // граната по засевшему
      a.nadeT -= dt
      if (a.nadeT <= 0 && d > 9 && d < 26) {
        const k = a.nade.frag ? 'frag' : a.nade.sticky ? 'sticky' : a.nade.fire ? 'fire' : a.nade.hole ? 'hole' : a.nade.emp ? 'emp' : null
        a.nadeT = r.range(9, 22)
        if (k && (a.lost > 0.2 || r() < 0.35)) { a.nk = k; a.aimPow = clamp(Math.sqrt(d / 27), 0.55, 1.05); a.pitch += 0.32; i.throwHold = true; i.fire = false }
      }
      if (d < 2.4 && Math.abs(t.y - a.y) < 1.5) i.melee = r() < dt * 4
    } else {
      if (a.alert) { a.alert.t -= dt; lookYaw = Math.atan2(-(a.alert.x - a.x), -(a.alert.z - a.z)); if (a.alert.t <= 0) a.alert = null } else if (go) lookYaw = Math.atan2(-go.x, -go.z)
      if (a.hurtBy && S.time - a.hurtT < 1.2) lookYaw = Math.atan2(-(a.hurtBy.x - a.x), -(a.hurtBy.z - a.z))
      a.yaw = angDamp(a.yaw, lookYaw, 7, dt); a.pitch = damp(a.pitch, lookPitch, 5, dt)
      if (g.mag < g.d.mag * 0.5 && g.res > 0) i.reload = true
    }
    if (go) { // перевод мирового направления в оси бойца
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw)
      mx = go.x * c - go.z * s; mz = -go.x * s - go.z * c
    }
    i.mx = damp(i.mx, mx, 12, dt); i.mz = damp(i.mz, mz, 12, dt)
    i.sprint = sprint && !i.fire && mz > 0.6; i.crouch = crouch
    // застрял: прыжок, потом рывок в сторону
    a.stuckT += dt
    if (a.stuckT > 0.7) {
      const m = Math.hypot(a.x - a.px, a.z - a.pz)
      if (go && m < 0.45 && !crouch) { a.jam = (a.jam || 0) + 1; i.jump = true; if (a.jam > 2) { a.cover = null; a.coverT = 0; a.spot = null; a.side = -a.side || 1; const q = r() * TAU; i.mx = Math.cos(q); i.mz = Math.sin(q) } if (a.jam > 14) { a.jam = 0; S.respawnBot(a) } } else a.jam = 0
      a.px = a.x; a.pz = a.z; a.stuckT = 0
    }
    if (S.world.height(a.x, a.z) < WATER - 0.5) i.crouch = false
  }
  free(a, g) { const h = this.sim.world.raycast(a.x, a.y + 0.7, a.z, g.x, 0, g.z, 1.4); return !h }
  pickWeapon(a) {
    const S = this.sim, p = a.w[0], s = a.w[1], t = a.tgt
    if (a.reload > 0 || a.swap > 0) return
    const d = t ? Math.hypot(t.x - a.x, t.z - a.z) : 99
    if (a.cls === 'blade') { const w = d < 7 ? 1 : 0; if (w !== a.cur) S.switchTo(a, w); if (p.res === 0) p.res = p.d.mag * 3; return }
    if (a.shield) { if (a.cur !== 1) S.switchTo(a, 1); if (s.res === 0) s.res = s.d.mag * 3; return }
    let want = p.mag + p.res > 0 ? 0 : s.mag + s.res > 0 ? 1 : 2
    if (t && want === 0 && p.mag === 0 && d < 16 && s.mag > 0) want = 1
    if (t && want === 0 && (p.d.splash > 3) && d < 8) want = 1
    if (want !== a.cur) S.switchTo(a, want)
    if (!t && p.res + s.res === 0) { p.res = p.d.mag * 2 }
  }
  // когда бот жмёт своё умение
  ability(a) {
    const S = this.sim, t = a.tgt, d = t ? Math.hypot(t.x - a.x, t.z - a.z) : 999
    const press = () => { a.in.ability = true; a.pab = false }
    if (a.cls === 'shield') { if (!a.shield && t && d > 6 && d < 45) press(); else if (a.shield && (!t || d < 4) && S.rng() < 0.3) press(); return }
    if (a.cls === 'blade') { if (t && d > 3 && d < 13 && a.charges > 0 && Math.abs(wrap(Math.atan2(-(t.x - a.x), -(t.z - a.z)) - a.yaw)) < 0.4) { a.in.mx = 0; a.in.mz = 1; press() } return }
    if (a.cd > 0) return
    const goal = S.flags[this.plan[a.team][a.squad] ?? 2]
    const near = (r, f) => S.actors.some((o) => o.alive && o.team === a.team && o.mode === 'foot' && Math.hypot(o.x - a.x, o.z - a.z) < r && f(o))
    if (a.cls === 'medic') { if (near(9, (o) => o.hp < 65)) press() } else if (a.cls === 'assault') { if (near(7, (o) => o.w[0] && o.w[0].d.mag && o.w[0].res < o.w[0].d.res * 0.35)) press() } else if (a.cls === 'runner') { if (t ? d > 10 : Math.hypot(goal.x - a.x, goal.z - a.z) > 70) press() } else if (a.cls === 'pyro') { if (t && !t.veh && d > 10 && d < 26) press() } else if (a.cls === 'engineer') { if (Math.hypot(goal.x - a.x, goal.z - a.z) < goal.r && !S.gadgets.some((g) => g.kind === 'turret' && g.owner === a)) press() } else if (a.cls === 'scout') { if (!t && Math.hypot(goal.x - a.x, goal.z - a.z) < 80) press() } else if (a.cls === 'bomber') { if (t && d > 16 && d < 70) press() }
  }
  findCover(a, t) {
    const W = this.sim.world
    let best = null, bs = 1e9
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const c of W.cellAt(a.x + gx * 8, a.z + gz * 8)) {
      if (c.kind || c.hy < 0.38 || c.see || c.y - c.hy > a.y + 0.7 || c.y + c.hy < a.y + 0.8) continue
      const dx = c.x - t.x, dz = c.z - t.z, l = Math.hypot(dx, dz) || 1, k = Math.max(c.hx, c.hz) * 0.7 + 0.75
      const x = c.x + (dx / l) * k, z = c.z + (dz / l) * k, d = Math.hypot(x - a.x, z - a.z)
      if (d > 11 || d >= bs || !W.walkable(x, z)) continue
      bs = d; best = { x, z }
    }
    if (best) { a.cover = best; a.coverT = this.sim.rng.range(2, 4.5) }
  }

  // ---------- водители ----------
  drive(a, dt) {
    const S = this.sim, v = a.veh, i = a.in, r = S.rng
    i.fire = i.ads = i.alt = i.jump = i.sprint = i.brake = false; i.mx = i.mz = 0; i.up = 0
    a.scan -= dt
    if (a.scan <= 0) { a.scan = 0.4; const t = this.scanFor(a); if (t !== a.tgt) a.react = 0.6; a.tgt = t; if (t) a.lost = 0 }
    const goal = v.d.air ? this.plan[a.team][1 % 3] ?? 2 : this.plan[a.team][a.squad] ?? 2, F = S.flags[goal]
    const t = a.tgt && a.tgt.alive ? a.tgt : null
    a.react -= dt
    let shoot = false
    if (t) {
      const d = Math.hypot(t.x - v.x, t.z - v.z), ty = t.veh ? t.veh.y + 1 : t.y + 0.9
      a.aiErr = 2.2 * (S.opt.difficulty === 2 ? 0.6 : S.opt.difficulty ? 1 : 1.6)
      const T = d / (v.kind === 'tank' ? 190 : v.kind === 'plane' ? 620 : 460)
      a.aim = { x: t.x + t.vx * T, y: ty + (v.kind === 'tank' ? 0.4 : 0), z: t.z + t.vz * T }
      shoot = a.react <= 0 && d < 95 && (Math.sin(S.time * 1.7 + a.id) > -0.2)
    } else a.aim = null
    if (v.kind === 'nest') {
      // за пулемётом: водит стволом за целью, без целей слезает
      if (t) { a.lost = 0; a.yaw = Math.atan2(-(t.x - v.x), -(t.z - v.z)); i.fire = shoot && Math.abs(wrap(a.yaw - v.yaw - v.ty)) < 0.09 } else a.lost = (a.lost || 0) + dt
      if (a.lost > 5 || v.hp < v.d.hp * 0.25) S.veh.leave(a)
      return
    }
    if (v.kind === 'plane') {
      // разбег по полосе, круги над точкой, заход на цель носом
      i.mz = 1
      if (v.ground) { a.yaw = v.yaw; a.pitch = v.sp > 26 ? 0.22 : 0 }
      else {
        const ph = S.time * 0.24 + v.id * 2, R = 95, ground = Math.max(S.world.height(v.x, v.z), S.world.height(v.x + v.vx * 2, v.z + v.vz * 2)), alt = v.y - ground
        const tx = t ? t.x : F.x + Math.cos(ph) * R, tz = t ? t.z : F.z + Math.sin(ph) * R, d = Math.hypot(tx - v.x, tz - v.z)
        const dive = t && alt > 13 && d > 35 && d < 180 && Math.abs(wrap(Math.atan2(-(tx - v.x), -(tz - v.z)) - v.yaw)) < 0.8
        if (!t || d > 40) a.yaw = Math.atan2(-(tx - v.x), -(tz - v.z)); else a.yaw = v.yaw
        a.pitch = dive ? Math.atan2(t.y + 1 - v.y - 1, d) : clamp((ground + 34 - v.y) * 0.03, -0.25, 0.5)
        if (alt < 14) a.pitch = 0.45
        if (Math.abs(v.x) > 190 || Math.abs(v.z) > 190) a.yaw = Math.atan2(v.x, v.z)
        const face = t ? Math.cos(wrap(Math.atan2(-(tx - v.x), -(tz - v.z)) - v.yaw)) : 0
        i.fire = !!t && dive && face > 0.97 && d < 170; i.ads = i.fire && Math.sin(S.time * 0.5 + v.id) > 0.2
      }
      if (v.hp < v.d.hp * 0.2 && v.y - S.world.height(v.x, v.z) > 14 && r() < dt * 0.5) S.veh.leave(a)
      return
    }
    if (v.kind === 'heli') {
      // круги над точкой, атака с пикированием
      const ph = S.time * 0.16 + v.id * 2, R = 44, gx = F.x + Math.cos(ph) * R, gz = F.z + Math.sin(ph) * R
      const dx = gx - v.x, dz = gz - v.z, L = Math.hypot(dx, dz) || 1
      const look = t ? Math.atan2(-(t.x - v.x), -(t.z - v.z)) : Math.atan2(-dx, -dz)
      a.yaw = angDamp(a.yaw, look, 2.5, dt); a.pitch = 0
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw), k = clamp(L / 26, 0, 1) * 0.8
      i.mx = clamp(((dx / L) * c - (dz / L) * s) * k, -1, 1); i.mz = clamp((-(dx / L) * s - (dz / L) * c) * k, -1, 1)
      const want = Math.max(S.world.height(v.x, v.z), S.world.height(v.x + v.vx * 1.6, v.z + v.vz * 1.6), F.y) + 25 + Math.sin(S.time * 0.4 + v.id) * 4
      i.up = clamp((want - v.y) * 0.25, -1, 1)
      if (v.y < want - 9) { i.mx *= 0.2; i.mz *= 0.2 }
      const face = t ? Math.cos(wrap(look - v.yaw)) : 0
      i.fire = shoot && face > 0.9; i.ads = shoot && face > 0.96 && Math.sin(S.time * 0.5 + v.id) > 0.65
      if (v.hp < v.d.hp * 0.2 && r() < dt * 0.5) S.veh.leave(a)
      return
    }
    // машина и танк: по полю путей для техники
    const fd = Math.hypot(F.x - v.x, F.z - v.z)
    S.world.flowDir(S.flowV[goal], v.x, v.z, tmp)
    let want = Math.atan2(-tmp.x, -tmp.z), gas = 1
    if (fd < 17) { gas = 0; want = v.yaw }
    if (t && (v.kind === 'tank' || v.kind === 'apc') && Math.hypot(t.x - v.x, t.z - v.z) < 34) gas = 0.15
    const e = wrap(want - v.yaw)
    i.mx = clamp(-e * 2.2, -1, 1)
    i.mz = gas * (Math.abs(e) > 1.2 ? (v.d.heavy ? 0.05 : 0.45) : 1 - Math.abs(e) * 0.5)
    if (v.kind === 'moto') i.mz *= 0.6; else if (v.kind === 'quad') i.mz *= 0.75 // боты не гоняют: на узких местах разбивались
    if (a.back > 0) { a.back -= dt; i.mz = -1; i.mx = -i.mx }
    if (!t) { a.yaw = v.yaw; a.pitch = 0 }
    i.fire = shoot && (v.kind !== 'tank' || Math.abs(wrap(Math.atan2(-(t.x - v.x), -(t.z - v.z)) - v.yaw - v.ty)) < 0.04)
    i.alt = shoot && v.kind === 'tank' && Math.sin(S.time * 0.9 + v.id) > 0
    a.stuckT += dt
    if (a.stuckT > 1.4) { const m = Math.hypot(v.x - a.px, v.z - a.pz); if (gas > 0.5 && m < 0.7) { a.back = 1.3; a.jam = (a.jam || 0) + 1; if (a.jam > 5) { a.jam = 0; S.veh.leave(a) } } else a.jam = 0; a.px = v.x; a.pz = v.z; a.stuckT = 0 }
    // лёгкая техника после доставки бойца на точку спешивается
    if (v.d.light && fd < 15 && !t && r() < dt * 0.6) S.veh.leave(a)
    if (v.hp < v.d.hp * 0.18 && r() < dt * 0.7) S.veh.leave(a)
  }
}
const tmp = { x: 0, z: 0 }
