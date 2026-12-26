// Техника: мотоцикл, квадроцикл, багги, БТР, танк, вертолёт, самолёт и пулемётное гнездо. Аркадная физика.
import { clamp, damp, lerp, wrap, angDamp } from '../core/math.js'
// ground: ездит по земле; air: летает; ride: видно водителя
import { WATER } from './world.js'
import { VGUN } from './weapons.js'

const D2R = Math.PI / 180
export const VDEF = {
  moto: { hp: 220, r: 0.65, len: 1, hx: 0.34, hy: 0.75, hz: 1.1, bullet: 0.8, blast: 1.8, max: 30, acc: 19, turn: 2.4, seatY: 0.8, gunY: 1.3, ground: 1, ride: 1, light: 1, cp: [-0.6, 0.6], wx: 0.12, wz: 0.75, grip: 9 },
  quad: { hp: 320, r: 0.85, len: 1.2, hx: 0.7, hy: 0.75, hz: 1.25, bullet: 0.65, blast: 1.7, max: 24, acc: 18, turn: 2.3, seatY: 0.85, gunY: 1.35, ground: 1, ride: 1, light: 1, cp: [-0.7, 0.7], wx: 0.6, wz: 0.72, grip: 7 },
  apc: { hp: 950, r: 1.6, len: 2, hx: 1.55, hy: 1.2, hz: 3.2, bullet: 0.1, blast: 1.6, max: 16, acc: 8, turn: 1.15, seatY: 1.5, gunY: 2.55, ground: 1, cp: [-1.7, 0, 1.7], wx: 1.35, wz: 2.3, grip: 9 },
  plane: { hp: 400, r: 1.6, len: 2, hx: 1, hy: 0.85, hz: 3, bullet: 0.45, blast: 2, max: 52, acc: 16, turn: 1.5, seatY: 1.2, gunY: 1.1, air: 1 },
  nest: { hp: 420, r: 1, len: 1, hx: 0.9, hy: 0.6, hz: 0.9, bullet: 0.2, blast: 1.3, max: 1, acc: 0, turn: 0, seatY: 0, gunY: 1.08, fixed: 1, ride: 1, neutral: 1 },
  buggy: { ground: 1, ride: 1, light: 1, cp: [-1, 0.9], wx: 0.89, wz: 1.44, grip: 6, hp: 420, r: 1.25, len: 1.5, hx: 1.05, hy: 0.85, hz: 2, bullet: 0.55, blast: 1.6, max: 22, acc: 15, turn: 1.9, seatY: 1.1, gunY: 1.95 },
  tank: { ground: 1, cp: [-1.7, 0, 1.7], wx: 1.49, wz: 2.3, grip: 14, heavy: 1, hp: 1300, r: 1.75, len: 2, hx: 1.75, hy: 1.15, hz: 3.2, bullet: 0.04, blast: 1.7, max: 10.5, acc: 6.5, turn: 1.05, seatY: 1.6, gunY: 2.05 },
  heli: { air: 1, hp: 620, r: 1.9, len: 2, hx: 1.2, hy: 1.35, hz: 3.4, bullet: 0.55, blast: 2.1, max: 27, acc: 11, turn: 2, seatY: 1.2, gunY: 0.5 },
}
// катер: ходит только по воде
VDEF.boat = { hp: 520, r: 1.5, len: 1.5, hx: 1.3, hy: 0.75, hz: 2.7, bullet: 0.4, blast: 1.6, max: 17, acc: 8, turn: 1.6, seatY: 0.7, gunY: 1.7, neutral: 1, ride: 1, boat: 1 }
// супертанк из аирдропа: крепче, и залп накрывает большой круг
VDEF.super = { ...VDEF.tank, hp: 2400, max: 9, neutral: 1, super: 1 }

export class Vehicles {
  constructor(sim) {
    this.sim = sim
    this.list = sim.world.vehicleSpots.map((s, i) => this.make(s, i))
    // супертанк ждёт своего аирдропа
    this.super = this.make({ kind: 'tank', def: 'super', x: 0, z: 0, yaw: 0, team: 0 }, this.list.length)
    Object.assign(this.super, { alive: false, respawn: Infinity })
    this.list.push(this.super)
  }
  make(s, i) {
    const d = VDEF[s.def || s.kind], y = d.boat ? WATER - 0.1 : this.sim.world.height(s.x, s.z)
    return { id: i, kind: s.kind, d, spot: s, team: d.neutral ? -1 : s.team, x: s.x, y, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, pitch: 0, roll: 0, sp: 0, steer: 0, ty: 0, tp: 0, hp: d.hp, alive: true, driver: null, convoy: false, falling: false, fireT: 0, altT: 0, salvo: 8, salvoT: 0, respawn: 0, idle: 0, ground: true, stun: 0, wheel: 0, burnT: 0, rotor: 0, aiT: 0, lastBy: null, tailOff: false, doomed: false, tailDmg: 0, hitT: -99, gy: undefined, wr: 0, wp: 0, flip: false, flipR: 0, flipT: 0, righting: 0, cv: 0, air: 0, wh: 0, pj: false, col: { x: 0, y: 0, z: 0, hx: d.hx, hy: d.hy, hz: d.hz, c: 1, s: 0, kind: 0 } }
  }
  reset(v) { Object.assign(v, this.make(v.spot, v.id)); this.sim.ev('vspawn', { v }) }
  drop(x, y, z, yaw) {
    const v = this.super
    v.spot = { ...v.spot, x, z, yaw }
    Object.assign(v, this.make(v.spot, v.id), { y, falling: true })
  }
  near(a, r = 4) {
    let b = null, bd = r
    for (const v of this.list) if (v.alive && !v.driver && !v.falling && (v.team === a.team || v.d.neutral)) { const q = Math.hypot(v.x - a.x, v.z - a.z) - v.d.hz * 0.6; if (q < bd && Math.abs(v.y - a.y) < (v.d.boat ? 6 : 3)) { bd = q; b = v } }
    return b
  }
  enter(a, v) {
    if (v.d.neutral) v.team = a.team
    if (v.kind === 'plane' || v.d.fixed) { a.yaw = v.yaw + v.ty; a.pitch = 0 }
    v.driver = a; a.veh = v; a.mode = 'veh'; a.emote = null; a.reload = 0; a.cook = 0; a.throwT = 0; a.ads = 0; a.cr = 0; a.crouch = false; a.lean = a.lx = a.lz = 0; a.prone = false; a.pr = 0; v.idle = 0; v.ty = 0
    this.sim.ev('enter', { a, v })
  }
  leave(a, dead) {
    const v = a.veh; if (!v) return
    v.driver = null; a.veh = null; a.mode = 'foot'
    if (v.d.neutral) v.team = -1
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw), w = this.sim.world
    if (!dead) {
      let ok = false
      for (const [sx, sz] of [[-1, 0], [1, 0], [0, 1.6], [0, -1.6]]) {
        const lx = sx * (v.d.hx + 0.8), lz = sz * (v.d.hz * 0.6 + 0.8), x = v.x + lx * c + lz * s, z = v.z - lx * s + lz * c
        const h = w.raycast(v.x, v.y + 1.6, v.z, (x - v.x) / Math.hypot(x - v.x, z - v.z), 0, (z - v.z) / Math.hypot(x - v.x, z - v.z), 2.6)
        if (!h || !h.col) { a.x = x; a.z = z; ok = true; break }
      }
      if (!ok) { a.x = v.x; a.z = v.z }
      a.y = Math.max(v.y + 0.2, w.ground(a.x, a.z, v.y + 1)); a.vx = v.vx * 0.4; a.vz = v.vz * 0.4; a.vy = 1; a.ground = false
      if (v.d.air && a.y - w.height(a.x, a.z) > 9) { a.mode = 'drop'; a.chute = 0 } // прыжок с парашютом
      this.sim.ev('leave', { a, v })
    }
  }
  // Бот может возродиться сразу за рулём свободной машины
  boardOnSpawn(a) {
    const sim = this.sim, p = sim.player
    const busy = this.list.filter((v) => v.driver && v.driver.bot && !v.d.fixed && v.team === a.team).length
    if (busy >= (sim.opt.perTeam > 8 ? 4 : 2)) return false
    for (const v of this.list) {
      if (!v.alive || v.driver || v.d.fixed || v.team !== a.team || v.idle < (p && p.team === v.team ? (v.d.air ? 70 : 30) : 9)) continue
      if (this.list.some((o) => o !== v && o.kind === v.kind && o.driver && o.driver.bot && o.team === v.team)) continue
      if (p && p.alive && p.team === v.team && Math.hypot(p.x - v.x, p.z - v.z) < 28) continue
      sim.spawn(a, null); a.mode = 'foot'; a.x = v.x; a.z = v.z; a.y = v.y; a.vy = 0; a.prot = 0
      this.enter(a, v)
      return true
    }
    return false
  }
  ray(ox, oy, oz, dx, dy, dz, max, skip) {
    let best = null, bt = max
    for (const v of this.list) {
      if (!v.alive || v === skip) continue
      const rx = v.x - ox, rz = v.z - oz, t = rx * dx + (v.y + 1 - oy) * dy + rz * dz
      if (t < -7 || t > bt + 7) continue
      const c = v.col; c.x = v.x; c.y = v.y + v.d.hy; c.z = v.z; c.c = Math.cos(v.yaw); c.s = Math.sin(v.yaw)
      const r = this.sim.world.rayCol(c, ox, oy, oz, dx, dy, dz, bt)
      if (r >= 0 && r < bt) { bt = r; best = v; vhit.tail = false }
      if (v.kind === 'heli') { // хвостовая балка с винтом торчит далеко за корпус: это слабое место
        TAIL.x = v.x + c.s * 4.9; TAIL.y = v.y + 2.35; TAIL.z = v.z + c.c * 4.9; TAIL.c = c.c; TAIL.s = c.s
        const q = this.sim.world.rayCol(TAIL, ox, oy, oz, dx, dy, dz, bt)
        if (q >= 0 && q < bt) { bt = q; best = v; vhit.tail = true }
      }
    }
    if (!best) return null
    vhit.v = best; vhit.t = bt
    return vhit
  }
  hurt(v, dmg, by, how, tail = false) {
    if (!v.alive || v.falling || (by && by.team === v.team) || this.sim.over >= 0) return
    if (how === 'bullet') dmg *= v.d.bullet; else if (how === 'arc') dmg *= v.d.bullet * 2; else if (how === 'melee') dmg *= 0.15
    if (v.driver && !v.driver.bot) dmg *= 0.6
    v.hitT = this.sim.time
    if (tail) { dmg *= 2.6; v.tailDmg = (v.tailDmg || 0) + dmg; if (v.tailDmg > 150 && !v.tailOff) { v.tailOff = true; v.doomed = v.kind === 'heli' && v.y - this.sim.world.ground(v.x, v.z, v.y + 0.3, 1) > 1.5; this.sim.ev('tail', { v, by }) } }
    v.hp -= dmg; v.lastBy = by || v.lastBy
    if (v.driver) { v.driver.lastHurt = this.sim.time; v.driver.hurtBy = by }
    this.sim.ev('vhurt', { v, by, dmg })
    if (v.hp <= 0) this.destroy(v, by)
  }
  blast(x, y, z, r, dmg, by, team, direct) {
    for (const v of this.list) {
      if (!v.alive || v.team === team) continue
      const L = v === direct ? 0 : Math.max(0, Math.hypot(v.x - x, v.y + 0.9 - y, v.z - z) - v.d.hx)
      if (L < r) { this.hurt(v, dmg * v.d.blast * (1 - (L / r) ** 1.3), by, 'blast'); if (!v.d.heavy && !v.d.fixed) v.vy += 2 * (1 - L / r)
        if (v.alive && (v.kind === 'buggy' || v.kind === 'quad') && dmg >= 110 && L < r * 0.32 && this.sim.rng() < 0.6) { v.wr = (this.sim.rng() < 0.5 ? -1 : 1) * this.sim.rng.range(2.5, 4.5); v.vy += 5; v.y += 0.25; v.ground = false }
      }
    }
  }
  emp(x, y, z, r, team) { for (const v of this.list) if (v.alive && v.team !== team && Math.hypot(v.x - x, v.y - y, v.z - z) < r + 2) { v.stun = 5; this.hurt(v, 90, null, 'emp') } }
  destroy(v, by) {
    const sim = this.sim, a = v.driver
    v.alive = false; v.respawn = v.d.super ? Infinity : v.d.air || v.d.fixed ? 40 : 28; v.hp = 0
    if (v.convoy && by && by.team !== v.team) { sim.tickets[by.team] += 12; sim.ev('convoyKill', { by }) }
    if (a) { this.leave(a, true); a.x = v.x; a.y = v.y + 1; a.z = v.z; a.prot = 0; sim.hurt(a, 1000, by && by.team !== a.team ? by : null, 'vehicle', false, false, 0, 1, 0, 9) }
    if (by) { by.score += 150; sim.ev('vkill', { v, by }) }
    sim.ev('explosion', { x: v.x, y: v.y + 1, z: v.z, r: 8, kind: 'vehicle', team: -1 })
    sim.ev('vdead', { v })
  }

  step(dt) {
    const sim = this.sim
    for (const v of this.list) {
      if (!v.alive) {
        v.respawn -= dt
        if (v.respawn <= 0) { const s = v.spot; Object.assign(v, this.make(s, v.id)); sim.ev('vspawn', { v }) }
        continue
      }
      if (v.falling) {
        v.y -= 9 * dt
        const g = sim.world.height(v.x, v.z)
        if (v.y <= g) { v.y = g; v.falling = false; sim.ev('supertank', { v }) }
        continue
      }
      if (v.stun > 0) v.stun -= dt
      if (v.driver) v.idle = 0; else { v.idle += dt; if (v.idle > 75 && Math.hypot(v.x - v.spot.x, v.z - v.spot.z) > 20) { Object.assign(v, this.make(v.spot, v.id)); sim.ev('vspawn', { v }) } }
      const a = v.driver, i = a && v.stun <= 0 ? a.in : null
      if (v.kind === 'heli') this.heli(v, i, a, dt); else if (v.kind === 'plane') this.plane(v, i, a, dt); else if (v.d.boat) this.boat(v, i, dt); else if (!v.d.fixed) this.car(v, i, a, dt)
      if (a && a.veh === v) {
        const back = v.d.fixed ? 0.95 : 0, ta = v.yaw + v.ty
        a.x = v.x + Math.sin(ta) * back; a.z = v.z + Math.cos(ta) * back; a.y = v.y + (v.d.fixed ? 0 : 0.4); a.vx = v.vx; a.vz = v.vz; a.vy = 0
        this.guns(v, a, i, dt)
      }
      // без попаданий техника сама чинится
      const quiet = sim.time - (v.hitT ?? -99)
      if (v.alive && quiet > 8 && v.hp < v.d.hp) v.hp = Math.min(v.d.hp, v.hp + v.d.hp * 0.04 * dt)
      if (quiet > 12 && v.tailOff && !v.doomed) { v.tailOff = false; v.tailDmg = 0 }
      if (v.alive && quiet <= 8 && v.hp < v.d.hp * 0.25) { v.burnT += dt; if (v.burnT > 1) { v.burnT = 0; v.hp -= v.d.hp * 0.012; if (v.hp <= 0) this.destroy(v, v.lastBy) } }
    }
  }

  boat(v, i, dt) {
    const w = this.sim.world, d = v.d, gas = i ? i.mz : 0, st = i ? i.mx : 0, top = d.max * (i && i.sprint ? 1.2 : 1)
    if (Math.abs(gas) > 0.05) v.sp = clamp(v.sp + gas * d.acc * dt * (gas * v.sp < 0 ? 2.2 : 1), -top * 0.4, top); else v.sp = damp(v.sp, 0, 0.9, dt)
    v.steer = damp(v.steer, st, 6, dt)
    const yaw = v.yaw - v.steer * d.turn * clamp(Math.abs(v.sp) / 5, 0.15, 1) * Math.sign(v.sp || 1) * dt
    v.vx = damp(v.vx, -Math.sin(yaw) * v.sp, 2.4, dt); v.vz = damp(v.vz, -Math.cos(yaw) * v.sp, 2.4, dt)
    // мель: нос или корма не должны заезжать на берег
    const x = v.x + v.vx * dt, z = v.z + v.vz * dt, deep = (px, pz, yw) => [1, -1].every((k) => w.height(px - Math.sin(yw) * 2.2 * k, pz - Math.cos(yw) * 2.2 * k) < WATER - 0.35)
    if (deep(x, z, yaw) && Math.abs(x) < 230) { v.x = x; v.z = z; v.yaw = yaw } else { v.sp *= -0.25; v.vx *= -0.3; v.vz *= -0.3; if (deep(v.x, v.z, yaw)) v.yaw = yaw }
    v.y = WATER - 0.1 + Math.sin(this.sim.time * 1.7 + v.id) * 0.06
    v.roll = damp(v.roll, v.steer * v.sp * 0.012, 5, dt); v.pitch = damp(v.pitch, v.sp * 0.006, 4, dt); v.ground = true
  }
  car(v, i, a, dt) {
    const w = this.sim.world, d = v.d
    let gas = i ? i.mz : 0, st = i ? i.mx : 0
    const tips = v.kind !== 'moto'
    if (v.flip) { // лежит на боку или на крыше: ехать нельзя, боты и пустая машина встают сами
      gas = st = 0; v.sp = damp(v.sp, 0, 5, dt); v.flipT += dt
      if ((!a || a.bot) && v.flipT > (a ? 2.5 : 15)) this.flip(v)
    }
    if (v.righting > 0) v.righting -= dt
    const bike = v.kind === 'moto' || v.kind === 'quad', me = a && !a.bot, stunt = d.light && me && i
    if (i && i.brake && !(bike && me)) { gas = 0; v.sp = damp(v.sp, 0, 4, dt) }
    if (bike && stunt && i.jump && !v.pj && v.ground) { v.vy = 6.2; v.y += 0.18; v.ground = false }
    v.pj = !!(i && i.jump)
    v.wh = damp(v.wh || 0, bike && stunt && i.sprint && v.ground && v.sp > 3 ? 1 : 0, 5, dt)
    const wet = w.height(v.x, v.z) < WATER - 0.5 && v.y < WATER + 0.4 ? 0.45 : 1, road = w.roadAt(v.x, v.z)
    const top = d.max * wet * (v.kind === 'quad' ? 1 : 0.82 + 0.18 * road) * (i && i.sprint ? 1.18 : 1)
    if (v.ground) {
      if (Math.abs(gas) > 0.05) v.sp = clamp(v.sp + gas * d.acc * dt * (gas * v.sp < 0 ? 2.4 : 1), -top * 0.45, Math.max(top, v.sp - 9 * dt))
      else v.sp = damp(v.sp, 0, a ? 0.9 : 3, dt)
      const h1 = w.height(v.x - Math.sin(v.yaw) * 2, v.z - Math.cos(v.yaw) * 2), h0 = w.height(v.x + Math.sin(v.yaw) * 2, v.z + Math.cos(v.yaw) * 2)
      if (v.y - w.height(v.x, v.z) < 0.6) v.sp -= clamp((h1 - h0) / 4, -0.8, 0.8) * 9 * dt * (a || Math.abs(v.sp) > 0.4 ? 1 : 0)
    }
    v.steer = damp(v.steer, st, 7, dt)
    const k = v.kind === 'tank' ? 1 : clamp(Math.abs(v.sp) / 6, 0, 1) * lerp(1, 0.55, clamp(v.sp / d.max, 0, 1)) * Math.sign(v.sp || 1)
    if (v.ground) v.yaw -= v.steer * d.turn * k * dt
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw)
    // сцепление: багги немного заносит
    const grip = d.heavy ? d.grip : i && i.brake ? 1.8 : d.grip
    if (v.ground) { v.vx = damp(v.vx, fx * v.sp, grip, dt); v.vz = damp(v.vz, fz * v.sp, grip, dt) }
    const px = v.x, pz = v.z
    v.x = clamp(v.x + v.vx * dt, -230, 230); v.z = clamp(v.z + v.vz * dt, -230, 230)
    this.crash(v, dt)
    const slope = w.height(v.x, v.z) - w.height(px, pz)
    if (slope > Math.hypot(v.x - px, v.z - pz) * 1.15 && slope > 0.05 && w.height(v.x, v.z) > v.y + 0.3) { v.x = px; v.z = pz; v.sp *= 0.6; v.vx *= 0.5; v.vz *= 0.5 }
    v.wheel += v.sp * dt
    // опора под четырьмя колёсами
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw), hx = Math.max(0.3, d.hx * 0.85), hz = d.hz * 0.72
    const P = (lx, lz) => w.ground(v.x + lx * c + lz * s, v.z - lx * s + lz * c, v.y + 0.35, 0)
    const fl = P(-hx, -hz), fr = P(hx, -hz), bl = P(-hx, hz), br = P(hx, hz)
    let g = Math.max((fl + fr + bl + br) / 4, w.height(v.x, v.z) - 0.1)
    // край моста или обрыва: где под колесом пусто
    let cfl = fl, cfr = fr, cbl = bl, cbr = br
    if (tips && v.ground && !v.flip) {
      const low = v.y - 1.3, L = (fl > low) + (bl > low), R = (fr > low) + (br > low)
      if (L + R < 4) {
        const mid = w.ground(v.x, v.z, v.y + 0.35, 0)
        if (mid > low) { // середина ещё на опоре: кренится к пустому краю
          g = Math.max(mid, w.height(v.x, v.z) - 0.1)
          const hang = (h) => (h > low ? h : g - 0.9)
          cfl = hang(fl); cfr = hang(fr); cbl = hang(bl); cbr = hang(br)
        } else if (L + R > 0) { // перевалился: дальше летит кувырком
          g = mid
          v.wr = (L > R ? -1 : R > L ? 1 : 0) * 2.6
          v.wp = ((fl > low) + (fr > low) > (bl > low) + (br > low) ? 1 : (bl > low) + (br > low) > (fl > low) + (fr > low) ? -1 : 0) * 1.7
          v.ground = false; v.vy = Math.min(v.vy, -1)
        }
      }
    }
    // скорость, с которой земля поднимает машину: на гребне и трамплине она уносит вверх
    const gv = v.ground && v.gy !== undefined ? clamp((g - v.gy) / dt, -14, 14) : 0; v.gy = g
    if (v.ground && d.light && Math.hypot(v.vx, v.vz) > 8 && (v.cv || 0) > 2 && gv < v.cv - 3.2) { v.ground = false; v.vy = Math.min(11, v.cv * 1.15); v.y += 0.18 }
    v.cv = v.ground ? damp(v.cv || 0, gv, 14, dt) : 0
    v.air = v.ground ? v.air || 0 : (v.air || 0) + dt
    v.vy -= 20 * dt
    v.y += v.vy * dt
    if (v.y <= g + 0.02 || (v.ground && v.y - g < 0.16)) {
      const rise = (g - v.y) / dt
      if (tips && v.air > 0.3 && !(v.righting > 0)) { // приземлился: не на колёса, значит перевернулся
        const r = wrap(v.roll), p = wrap(v.pitch)
        if (Math.abs(r) > 1.05 || Math.abs(p) > 1.05) {
          v.flip = true; v.flipT = 0; v.flipR = (r < 0 ? -1 : 1) * (Math.abs(r) > 2.1 || Math.abs(p) > 1.9 ? Math.PI : Math.PI / 2)
          v.roll = r; v.pitch = p; this.hurtSelf(v, v.d.hp * 0.08); this.sim.ev('crash', { x: v.x, y: v.y + 1, z: v.z, v, f: 10 })
          if (!v.alive) return
        }
      }
      v.wr = v.wp = 0
      if (v.air > 0.45 && d.light && !v.flip) this.landed(v, a, (fl + fr - bl - br) / 2, 2 * hz)
      v.air = 0
      if (!v.alive || (a && v.driver !== a)) return
      if (!v.ground && v.vy < -7) { this.sim.ev('vland', { v, f: -v.vy }); if (v.vy < -14) this.hurtSelf(v, (-v.vy - 14) * 14) }
      v.vy = v.y < g ? clamp(rise, 0, d.heavy ? 3 : 7) * 0.92 : 0
      v.y = v.y < g ? damp(v.y, g, 24, dt) : g; if (g - v.y > 0.35) v.y = g - 0.35
      v.ground = true
      if (v.flip) { v.roll = angDamp(v.roll, v.flipR, 6, dt); v.pitch = angDamp(v.pitch, 0, 6, dt); return }
      v.pitch = angDamp(v.pitch, Math.atan2((cfl + cfr - cbl - cbr) / 2, 2 * hz), cfl !== fl || cfr !== fr || cbl !== bl || cbr !== br ? 3 : 11, dt)
      const lean = v.kind === 'moto' ? -v.steer * clamp(v.sp / 14, -1, 1) * 0.5 : v.kind === 'buggy' || v.kind === 'quad' ? v.steer * v.sp * 0.004 : 0
      v.roll = angDamp(v.roll, (v.kind === 'moto' ? 0 : Math.atan2((cfr + cbr - cfl - cbl) / 2, 2 * hx)) + lean, cfl !== fl || cfr !== fr || cbl !== bl || cbr !== br ? 3 : 11, dt)
    } else {
      v.ground = false
      if (v.righting > 0) { v.roll = angDamp(v.roll, 0, 7, dt); v.pitch = angDamp(v.pitch, 0, 7, dt) }
      else if (v.wr || v.wp) { v.roll += v.wr * dt; v.pitch += v.wp * dt; if (v.y < WATER) { v.wr *= 1 - 2 * dt; v.wp *= 1 - 2 * dt; v.vy = Math.max(v.vy, -5) } }
      else if (stunt) { // в полёте: вперёд и назад клюёт носом, в стороны кренит и подворачивает
        v.pitch = damp(v.pitch, clamp(v.vy * 0.02, -0.2, 0.25) - i.mz * 0.65, 3.5, dt); v.roll = damp(v.roll, -i.mx * 0.4, 3.5, dt); v.yaw -= i.mx * 0.6 * dt
      } else v.pitch = damp(v.pitch, clamp(v.vy * 0.03, -0.4, 0.3), 1.5, dt)
    }
  }
  // приземление после прыжка: ровно сел, молодец; криво, падаешь
  landed(v, a, rise, base) {
    const sim = this.sim, off = Math.abs(wrap(v.pitch - Math.atan2(rise, base))) + Math.abs(wrap(v.roll)) * 0.8
    v.pitch = wrap(v.pitch); v.roll = wrap(v.roll)
    if (off < 1.1 || !a || a.bot) { if (a && !a.bot && v.air > 0.8) { const n = Math.round(v.air * 60); a.score += n; sim.ev('stunt', { a, n }) } return }
    sim.ev('crash', { x: v.x, y: v.y + 1, z: v.z, v, f: 9 }); v.sp *= 0.3; v.vx *= 0.3; v.vz *= 0.3; v.pitch *= 0.2; v.roll *= 0.2
    this.hurtSelf(v, off * 30)
    if (v.alive && off > 1.4 && (v.kind === 'moto' || v.kind === 'quad')) { this.leave(a, true); a.x = v.x + 1.2; a.y = v.y + 0.6; a.z = v.z; sim.hurt(a, 25, null, 'fall') }
  }
  hurtSelf(v, dmg) { v.hp -= dmg; if (v.hp <= 0) this.destroy(v, v.lastBy) }

  // Столкновения: лёгкое сносим, об тяжёлое бьёмся, бойцов сбиваем
  crash(v, dt) {
    const sim = this.sim, w = sim.world, sp = Math.hypot(v.vx, v.vz), heavy = !!v.d.heavy, apc = v.kind === 'apc'
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
    for (const lz of v.d.cp) {
      const e = { x: v.x + lz * s, z: v.z + lz * c, y: v.y + 0.1, wall: null }
      const x0 = e.x, z0 = e.z, r = v.d.r * (v.d.light ? 0.85 : 0.95)
      for (const q of w.cellAt(e.x, e.z).slice()) {
        const p = q.panel
        if (!p || p.max > 1e8 || q.y - q.hy > v.y + 2.4 || q.y + q.hy < v.y + 0.3) continue
        const dx = e.x - q.x, dz = e.z - q.z
        if (Math.abs(dx * q.c - dz * q.s) > q.hx + r || Math.abs(dx * q.s + dz * q.c) > q.hz + r) continue
        const light = p.max <= 120 && !p.def.wall && !p.def.tree
        if ((light && sp > 3.5) || (p.def.tree && sp > 5.5) || (heavy && sp > 2.2 && p.max < 1e6) || (apc && sp > 4 && p.max <= 250)) {
          sim.hitPanel(p, 1e5, v.driver, v.vx / (sp || 1), v.vz / (sp || 1))
          const k = light ? 1 : p.def.wall ? 0.62 : heavy || apc ? 0.82 : 0.55; v.sp *= k; v.vx *= k; v.vz *= k
          sim.ev('crash', { x: q.x, y: v.y + 1, z: q.z, v, f: p.def.tree ? 6 : 1 })
          if (p.def.tree && !heavy && !apc) this.hurtSelf(v, (sp - 5.5) * (v.driver && v.driver.bot ? 0.6 : 1.8))
        }
      }
      w.push(e, r, 1.7)
      const mx = e.x - x0, mz = e.z - z0
      if (mx || mz) {
        v.x += mx; v.z += mz
        const l = Math.hypot(mx, mz), nx = mx / l, nz = mz / l, vn = v.vx * nx + v.vz * nz
        if (vn < 0) {
          v.vx -= vn * nx * 1.25; v.vz -= vn * nz * 1.25
          v.sp = (v.vx * -s + v.vz * -c)
          if (vn < -7) { sim.ev('crash', { x: v.x - nx * v.d.hx, y: v.y + 0.8, z: v.z - nz * v.d.hx, v, f: -vn }); this.hurtSelf(v, (-vn - 6) * (heavy ? 1 : apc ? 2 : v.driver && v.driver.bot ? 2 : 6)) }
        }
      }
    }
    if (sp > 4.5) for (const o of sim.actors) {
      if (!o.alive || o.mode !== 'foot' || o === v.driver) continue
      const dx = o.x - v.x, dz = o.z - v.z, lx = dx * c - dz * s, lz = dx * s + dz * c
      if (Math.abs(lx) < v.d.hx + 0.3 && Math.abs(lz) < v.d.hz + 0.4 && Math.abs(o.y - v.y) < 1.8) {
        if (o.team !== v.team) sim.hurt(o, sp * 14, v.driver, 'roadkill', false, false, v.vx / sp, 0.5, v.vz / sp, 4 + sp * 0.5)
        else { o.x += Math.sign(lx) * c * 6 * dt; o.z += -Math.sign(lx) * s * 6 * dt }
      }
    }
    this.bump(v)
  }

  bump(v) {
    for (const o of this.list) {
      if (o === v || !o.alive || o.falling || Math.abs(v.y - o.y) > 2.4 || (v.x - o.x) ** 2 + (v.z - o.z) ** 2 > 64) continue
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw), oc = Math.cos(o.yaw), os = Math.sin(o.yaw), m = (v.d.r + o.d.r) * 0.94
      const share = MASS(v) / (MASS(v) + MASS(o))
      for (const p of v.d.cp || MID) for (const q of o.d.cp || MID) {
        const dx = v.x + p * s - o.x - q * os, dz = v.z + p * c - o.z - q * oc, l = Math.hypot(dx, dz)
        if (l >= m || l < 0.01) continue
        const k = m - l, nx = dx / l, nz = dz / l
        v.x += nx * k * (1 - share); v.z += nz * k * (1 - share); o.x -= nx * k * share; o.z -= nz * k * share
        const vn = (v.vx - o.vx) * nx + (v.vz - o.vz) * nz
        if (vn < 0) { v.vx -= vn * nx * (1 - share); v.vz -= vn * nz * (1 - share); o.vx += vn * nx * share; o.vz += vn * nz * share; v.sp = -v.vx * s - v.vz * c; o.sp = -o.vx * os - o.vz * oc }
      }
    }
  }
  // бойцы не проходят сквозь машины: выталкиваем по ближайшей стороне корпуса
  block() {
    for (const a of this.sim.actors) {
      if (!a.alive || a.mode !== 'foot') continue
      for (const v of this.list) {
        if (!v.alive || v.falling) continue
        const dx = a.x - v.x, dz = a.z - v.z
        if (dx * dx + dz * dz > 20 || a.y > v.y + v.d.hy * 2 - 0.2 || a.y + 1.6 < v.y) continue
        const c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c
        const px = v.d.hx + a.r - Math.abs(lx), pz = v.d.hz + a.r - Math.abs(lz)
        if (px <= 0 || pz <= 0) continue
        // в лоб и в корму чуть уводим вбок, чтобы боты обходили, а не упирались
        const mx = px < pz ? px * (Math.sign(lx) || 1) : Math.min(0.03, px) * (Math.sign(lx) || 1), mz = px < pz ? 0 : pz * (Math.sign(lz) || 1)
        a.x += mx * c + mz * s; a.z += -mx * s + mz * c
      }
    }
  }
  // поставить перевёрнутую машину на колёса
  flip(v) {
    if (!v.alive || !v.flip) return
    v.flip = false; v.flipT = 0; v.righting = 1; v.vy = 4.5; v.y += 0.25; v.ground = false; v.wr = v.wp = 0
    this.sim.ev('crash', { x: v.x, y: v.y + 0.5, z: v.z, v, f: 3 })
  }

  heli(v, i, a, dt) {
    const w = this.sim.world, d = v.d
    const alt = v.y - w.ground(v.x, v.z, v.y + 0.3, 1)
    v.rotor = damp(v.rotor, a ? 1 : 0, a ? 0.9 : 0.5, dt)
    if (!a && v.stun <= 0 && alt < 0.1) { v.vx = v.vz = v.vy = 0; v.pitch = damp(v.pitch, 0, 3, dt); v.roll = damp(v.roll, 0, 3, dt); return }
    const lift = v.rotor > 0.72 && v.stun <= 0 && a
    let tx = 0, tz = 0, ty = -6
    if (lift && i) {
      if (!v.tailOff) v.yaw = angDamp(v.yaw, a.yaw, 2.6, dt)
      const c = Math.cos(v.yaw), s = Math.sin(v.yaw)
      const f = i.mz * d.max * (i.sprint ? 1.25 : 1), r = i.mx * d.max * 0.65
      tx = r * c - f * s; tz = -r * s - f * c
      ty = i.up * 9 + (alt < 1.5 && i.up >= 0 && a.bot ? 6 : 0)
      if (v.tailOff && alt > 0.3) { v.yaw += 3.2 * dt * v.rotor; ty = Math.min(ty, -9) } // без хвоста крутит и тянет вниз
      v.vx = damp(v.vx, tx, 0.95, dt); v.vz = damp(v.vz, tz, 0.95, dt); v.vy = damp(v.vy, ty, 2.2, dt)
      if (v.y > 95) v.vy = Math.min(v.vy, 0)
      const lf = -v.vx * s - v.vz * c, lr = v.vx * c - v.vz * s
      v.pitch = damp(v.pitch, clamp(-(f - lf) * 0.018 - lf * 0.011, -0.6, 0.5), 3, dt)
      v.roll = damp(v.roll, clamp(-(r - lr) * 0.022 - lr * 0.012 , -0.6, 0.6), 3, dt)
    } else { v.vy -= (a ? 5 : 11) * dt * (1 - v.rotor * 0.5); v.vx *= 1 - 0.3 * dt; v.vz *= 1 - 0.3 * dt; if (v.stun > 0) v.yaw += 2.4 * dt }
    v.x = clamp(v.x + v.vx * dt, -245, 245); v.z = clamp(v.z + v.vz * dt, -245, 245); v.y += v.vy * dt
    const sp = Math.hypot(v.vx, v.vy, v.vz)
    const e = { x: v.x, z: v.z, y: v.y + 0.2, vx: v.vx, vz: v.vz, wall: null }
    w.push(e, v.d.r, 2.4)
    if (e.wall) { v.x = e.x; v.z = e.z; if (sp > 7) { this.sim.ev('crash', { x: v.x, y: v.y + 1, z: v.z, v, f: sp }); this.hurtSelf(v, (sp - 5) * 16) } v.vx = e.vx * 0.5 + e.wallX * 2; v.vz = e.vz * 0.5 + e.wallZ * 2 }
    const g = w.ground(v.x, v.z, v.y + 0.8, 1)
    v.ground = v.y <= g + 0.02
    // сбитый по винту на высоте взрывается, когда долетает до земли или крыши
    if (v.doomed && v.y <= g + 0.05) { v.y = g; this.destroy(v, v.lastBy); return }
    if (v.y < g) { if (v.vy < -8 || Math.hypot(v.vx, v.vz) > 13) this.hurtSelf(v, 60 + sp * 14); v.y = g; if (v.vy < 0) v.vy = 0; v.vx *= 0.92; v.vz *= 0.92; v.pitch = damp(v.pitch, 0, 6, dt); v.roll = damp(v.roll, 0, 6, dt) }
  }

  // Самолёт: газ W/S, летит туда, куда смотрит пилот. Взлетает с разбега, на малой скорости проваливается.
  plane(v, i, a, dt) {
    const w = this.sim.world, d = v.d, on = a && v.stun <= 0 && i
    const thr = on ? clamp(i.mz, -1, 1) : 0
    if (on) {
      const top = d.max * (i.sprint && thr > 0 ? 1.2 : 1)
      const dv = thr > 0 ? thr * d.acc : thr < 0 ? thr * d.acc * (v.ground ? 2 : 1.1) : v.ground ? -4 : (32 - v.sp) * 0.35
      v.sp = clamp(v.sp + (dv - Math.sin(v.pitch) * 8) * dt, 0, top)
    } else v.sp = damp(v.sp, 0, v.ground ? 1.4 : 0.25, dt)
    v.rotor = damp(v.rotor, a ? 1 : 0, a ? 2 : 0.6, dt)
    const air = sat01((v.sp - 8) / 22)
    if (on) {
      const home = Math.abs(v.x) > 232 || Math.abs(v.z) > 232
      if (home && !v.ground) a.yaw = angDamp(a.yaw, Math.atan2(v.x, v.z), 3, dt) // край карты: разворачиваемся к центру
      if (v.ground) v.yaw = wrap(v.yaw - i.mx * 1.2 * dt * sat01(v.sp / 6) + clamp(wrap(a.yaw - v.yaw), -0.6, 0.6) * dt * sat01(v.sp / 14))
      else {
        const e = wrap(a.yaw - v.yaw), rate = (clamp(e * 1.8, -1, 1) - i.mx * 0.75) * d.turn * air
        v.yaw = wrap(v.yaw + rate * dt)
        v.roll = damp(v.roll, clamp(rate * 0.75, -1.1, 1.1), 4, dt)
      }
    } else if (!v.ground) v.roll = damp(v.roll, 0.3, 0.5, dt)
    let want = on ? clamp(a.pitch, -0.85, 0.85) : -0.35
    if (v.y > 90) want = Math.min(want, 0)
    if (v.ground) { v.pitch = damp(v.pitch, v.sp > 22 && want > 0.02 ? Math.min(want, 0.35) : 0, 3, dt); v.roll = damp(v.roll, 0, 6, dt) }
    else v.pitch = damp(v.pitch, v.sp < 20 ? Math.min(want, -(20 - v.sp) * 0.035) : want, 2.6 * Math.max(0.25, air), dt)
    const cp = Math.cos(v.pitch)
    v.vx = -Math.sin(v.yaw) * cp * v.sp; v.vz = -Math.cos(v.yaw) * cp * v.sp
    if (v.ground) v.vy = v.pitch > 0.03 && v.sp > 23 ? Math.sin(v.pitch) * v.sp : 0
    else v.vy = Math.sin(v.pitch) * v.sp - Math.max(0, 22 - v.sp) * 0.55
    v.x = clamp(v.x + v.vx * dt, -250, 250); v.z = clamp(v.z + v.vz * dt, -250, 250); v.y += v.vy * dt
    // дома и деревья: на скорости это конец
    for (const lz of [-1.8, 0.8]) {
      const e = { x: v.x + lz * Math.sin(v.yaw), z: v.z + lz * Math.cos(v.yaw), y: v.y + 0.2, wall: null }, x0 = e.x, z0 = e.z
      w.push(e, 0.8, 1.8)
      if (e.wall) { v.x += e.x - x0; v.z += e.z - z0; if (v.sp > 14) { this.sim.ev('crash', { x: v.x, y: v.y + 1, z: v.z, v, f: v.sp }); this.hurtSelf(v, (v.sp - 10) * 22) } v.sp *= 0.4; if (!v.alive) return }
    }
    const g = w.ground(v.x, v.z, v.y + 0.9, 0.4)
    if (v.y <= g + 0.05) {
      if (!v.ground) {
        this.sim.ev('vland', { v, f: -v.vy })
        if (v.vy < -10 || v.pitch < -0.4 || Math.abs(v.roll) > 0.7 || w.height(v.x, v.z) < WATER) { v.y = g; this.destroy(v, v.lastBy); return }
        if (v.vy < -5) this.hurtSelf(v, (-v.vy - 5) * 18)
      }
      v.y = g; v.ground = true
      if (v.vy < 0) v.vy = 0
    } else if (v.y > g + 0.25) v.ground = false
    v.wheel += v.sp * dt
  }

  // Точка дула в мире
  muzzle(v, k, o) {
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw)
    if (v.d.air) { const plane = v.kind === 'plane', lx = (k ? 1 : -1) * (plane ? 1.9 : 0.95), lz = -1.4; o.x = v.x + lx * cy + lz * sy; o.y = v.y + (plane ? 1.05 - Math.sin(v.pitch) * lz : 0.55); o.z = v.z - lx * sy + lz * cy; return o }
    const ta = v.yaw + v.ty, L = v.kind === 'tank' ? 4.1 : v.kind === 'apc' ? 2.3 : v.d.fixed ? 1.1 : 1.35, tz = v.kind === 'tank' ? 0.2 : v.kind === 'apc' ? -0.3 : v.d.fixed ? 0 : 0.55
    o.x = v.x + tz * sy - Math.sin(ta) * L * Math.cos(v.tp); o.z = v.z + tz * cy - Math.cos(ta) * L * Math.cos(v.tp); o.y = v.y + v.d.gunY + Math.sin(v.tp) * L
    return o
  }
  guns(v, a, i, dt) {
    const sim = this.sim
    if (v.kind === 'moto' || v.kind === 'quad') return
    v.fireT -= dt; v.altT -= dt
    if (v.salvo < 8 && (v.salvoT -= dt) <= 0) { v.salvo = 8; sim.ev('salvo', { v }) }
    // башня догоняет прицел
    const ox = v.x, oy = v.y + v.d.gunY, oz = v.z
    let dx, dy, dz
    if (a.aim) { dx = a.aim.x - ox; dy = a.aim.y - oy; dz = a.aim.z - oz } else { const c = Math.cos(a.pitch); dx = -Math.sin(a.yaw) * c; dy = Math.sin(a.pitch); dz = -Math.cos(a.yaw) * c }
    const l = Math.hypot(dx, dy, dz) || 1, ay = Math.atan2(-dx, -dz), ap = Math.asin(clamp(dy / l, -1, 1))
    const sp = v.kind === 'tank' ? 1.9 : v.kind === 'apc' ? 3.2 : 7
    const want = wrap(ay - v.yaw - v.ty)
    v.ty = wrap(v.ty + clamp(want, -sp * dt, sp * dt))
    v.tp = damp(v.tp, clamp(ap, -0.22, v.kind === 'tank' ? 0.42 : 0.7), 9, dt)
    if (v.kind === 'plane') { v.ty = 0; v.tp = v.pitch }
    if (!i || v.stun > 0 || v.flip) return
    const m = this.muzzle(v, v.gunK ^= v.d.air && v.fireT <= 0 ? 1 : 0, tmpM)
    const cp = Math.cos(v.tp), dir = v.kind === 'heli' ? this.towards(a, m) : v.kind === 'plane' ? this.nose(v) : { x: -Math.sin(v.yaw + v.ty) * cp, y: Math.sin(v.tp), z: -Math.cos(v.yaw + v.ty) * cp }
    if (v.kind === 'tank') {
      if (i.fire && v.fireT <= 0) { const g = v.d.super ? VGUN.scannon : VGUN.cannon; this.shot(v, a, g, m, dir); v.fireT = 60 / g.rpm; v.sp -= 1.2 * Math.cos(v.ty) }
      if (i.alt && v.altT <= 0) { this.shot(v, a, VGUN.coax, { x: m.x - dir.x * 2, y: m.y + 0.25, z: m.z - dir.z * 2 }, dir); v.altT = 60 / VGUN.coax.rpm }
    } else if (!v.d.air) {
      const g = v.kind === 'apc' ? VGUN.acannon : v.d.fixed ? VGUN.hmg : VGUN.mg
      if (i.fire && v.fireT <= 0) { this.shot(v, a, g, m, dir); v.fireT = 60 / g.rpm }
    } else {
      const g = v.kind === 'plane' ? VGUN.pgun : VGUN.hgun
      if (i.fire && v.fireT <= 0) { this.shot(v, a, g, m, dir); v.fireT = 60 / g.rpm }
      if ((i.alt || (a.bot && i.ads)) && v.altT <= 0 && v.salvo > 0) { this.shot(v, a, VGUN.hrocket, m, dir); v.altT = 60 / VGUN.hrocket.rpm; if (--v.salvo === 0) v.salvoT = 5 }
    }
  }
  nose(v) { const c = Math.cos(v.pitch); return { x: -Math.sin(v.yaw) * c, y: Math.sin(v.pitch), z: -Math.cos(v.yaw) * c } }
  towards(a, m) {
    if (!a.aim) { const c = Math.cos(a.pitch); return { x: -Math.sin(a.yaw) * c, y: Math.sin(a.pitch), z: -Math.cos(a.yaw) * c } }
    const x = a.aim.x - m.x, y = a.aim.y - m.y, z = a.aim.z - m.z, l = Math.hypot(x, y, z) || 1
    return { x: x / l, y: y / l, z: z / l }
  }
  shot(v, a, d, m, dir) {
    a.shotT = this.sim.time
    this.sim.ev('vshot', { v, a, w: d, x: m.x, y: m.y, z: m.z, dx: dir.x, dy: dir.y, dz: dir.z })
    this.sim.fire(a, d, m.x, m.y, m.z, dir, (d.spread + (a.bot ? a.aiErr || 0 : 0)) * D2R, v.team, v)
  }
}
const TAIL = { x: 0, y: 0, z: 0, hx: 0.45, hy: 0.7, hz: 1.7, c: 1, s: 0, kind: 0 }
const vhit = { v: null, t: 0 }, tmpM = { x: 0, y: 0, z: 0 }
const sat01 = (x) => clamp(x, 0, 1)
const MID = [0], MASS = (v) => (v.d.fixed ? 1000 : v.kind === 'tank' ? 8 : v.kind === 'apc' ? 5 : v.kind === 'buggy' || v.d.boat || v.d.air ? 2.5 : v.kind === 'quad' ? 1.2 : 1)
