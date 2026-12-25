// Умения классов и то, что они ставят на поле: дроны и турели. Подмешивается в Sim.
import { clamp, wrap, angDamp } from '../core/math.js'
import { CLASSES, SHIELD_HP } from './classes.js'
import { VGUN } from './weapons.js'

let gid = 1
const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c } }

export const Abilities = {
  resetClass(a) {
    a.cd = CLASSES[a.cls].cd ? 3 : 0; a.charges = 2; a.chargeT = 0; a.boost = 0; a.healLeft = 0; a.dash = 0; a.shield = false; a.shieldHp = SHIELD_HP; a.drone = null
  },

  stepAbility(a, dt) {
    const i = a.in, C = CLASSES[a.cls]
    if (a.cd > 0) a.cd -= dt
    if (a.boost > 0) a.boost -= dt
    if (a.healLeft > 0) { const h = Math.min(a.healLeft, 37.5 * dt); a.healLeft = a.hp >= 100 ? 0 : a.healLeft - h; a.hp = Math.min(100, a.hp + h) }
    if (a.cls === 'blade' && a.charges < 2) { a.chargeT += dt; if (a.chargeT >= C.cd) { a.charges++; a.chargeT = 0 } }
    if (a.cls === 'shield' && !a.shield && a.shieldHp < SHIELD_HP) a.shieldHp = Math.min(SHIELD_HP, a.shieldHp + 60 * dt)
    if (i.ability && !a.pab) this.useAbility(a)
    a.pab = i.ability
  },

  useAbility(a) {
    if (!a.alive || a.mode !== 'foot' || this.over >= 0) return
    const cls = a.cls
    if (cls === 'bomber' && a.drone) { this.detonate(a.drone); return }
    if (cls === 'shield') {
      if (a.shield) { a.shield = false; this.ev('shield', { a, on: false }); return }
      if (a.cd > 0) return
      if (a.w[a.cur].d.slot === 0) this.switchTo(a, 1)
      if (a.w[a.cur].d.slot === 0) return
      a.shield = true; this.ev('shield', { a, on: true }); return
    }
    if (cls === 'blade') {
      if (a.charges < 1) return
      a.charges--
      const i = a.in, c = Math.cos(a.yaw), s = Math.sin(a.yaw), mx = i.mx, mz = i.mx || i.mz ? i.mz : 1, l = Math.hypot(mx, mz) || 1
      a.dash = 0.17; a.dvx = ((mx * c - mz * s) / l) * 26; a.dvz = ((-mx * s - mz * c) / l) * 26
      this.ev('dash', { a }); return
    }
    if (a.cd > 0) return
    const allies = (r) => this.actors.filter((o) => o.alive && o.team === a.team && o.mode === 'foot' && Math.hypot(o.x - a.x, o.z - a.z) < r && Math.abs(o.y - a.y) < 4)
    if (cls === 'assault') { for (const o of allies(8)) this.resupply(o); this.ev('supply', { a }) } else if (cls === 'runner') { a.boost = 7; this.ev('boost', { a }) } else if (cls === 'medic') {
      const list = allies(10)
      for (const o of list) { o.healLeft = 75; if (o !== a && o.hp < 100) a.score += 20 }
      this.ev('heal', { a, list, r: 10 })
    } else if (cls === 'pyro') {
      for (const k of [-1, 0, 1]) {
        const d = dirOf(a.yaw + k * 0.24, a.pitch + 0.18), v = 18
        this.nades.push({ k: 'fire', x: a.x + d.x * 0.6, y: this.eyeY(a) + 0.1, z: a.z + d.z * 0.6, vx: d.x * v, vy: d.y * v, vz: d.z * v, t: 0, fuse: 4, a, team: a.team, rest: 0, stuck: null, spin: this.rng() * 6 })
      }
      this.ev('throw', { a })
    } else if (cls === 'scout') {
      const d = this.aimDir(a, { x: 0, y: 0, z: 0 }), ey = this.eyeY(a), h = this.world.raycast(a.x, ey, a.z, d.x, d.y, d.z, 90), t = h ? h.t : 90
      const tx = clamp(a.x + d.x * t, -225, 225), tz = clamp(a.z + d.z * t, -225, 225)
      this.addGadget('recon', a, a.x, ey + 0.8, a.z, { tx, tz, ty: this.world.height(tx, tz) + 15, hp: 40, life: 15, r: 0.55, scanT: 0.4 })
    } else if (cls === 'bomber') {
      const d = dirOf(a.yaw, a.pitch)
      a.drone = this.addGadget('bomb', a, a.x + d.x * 0.7, this.eyeY(a) + 0.5, a.z + d.z * 0.7, { yaw: a.yaw, pitch: clamp(a.pitch, -0.3, 0.5), hp: 30, life: 14, r: 0.45 })
      a.holdYaw = a.yaw; a.holdPitch = a.pitch
    } else if (cls === 'engineer') {
      const x = a.x - Math.sin(a.yaw) * 1.5, z = a.z - Math.cos(a.yaw) * 1.5, y = this.world.ground(x, z, a.y + 1)
      if (Math.abs(y - a.y) > 1.2 || !this.world.los(a.x, a.y + 1, a.z, x, y + 0.8, z, false)) { this.ev('deny', { a }); return }
      for (const g of this.gadgets) if (g.kind === 'turret' && g.owner === a) g.alive = false
      this.addGadget('turret', a, x, y, z, { yaw: a.yaw, pitch: 0, hp: 220, life: 70, r: 0.6, fireT: 0.6, scanT: 0, tgt: null })
      this.ev('deploy', { a, x, y, z })
    }
    a.cd = CLASSES[cls].cd
    this.ev('ability', { a, cls })
  },

  addGadget(kind, owner, x, y, z, o) {
    const g = { gid: gid++, kind, owner, team: owner.team, x, y, z, yaw: owner.yaw, pitch: 0, t: 0, alive: true, vx: 0, vy: 0, vz: 0, cr: 0, sneak: false, spotted: 1e9, mode: 'gadget', veh: null, ...o }
    g.max = g.hp
    this.gadgets.push(g)
    return g
  },
  // где у штуки центр для пуль и прицела
  gy(g) { return g.kind === 'turret' ? g.y + 0.65 : g.y },
  hitGadget(ox, oy, oz, dx, dy, dz, max, team) {
    let best = null, bt = max
    for (const g of this.gadgets) {
      if (!g.alive || g.team === team) continue
      const ex = g.x - ox, ey = this.gy(g) - oy, ez = g.z - oz, t = ex * dx + ey * dy + ez * dz
      if (t < 0 || t - g.r > bt) continue
      const q = ex * ex + ey * ey + ez * ez - t * t
      if (q > g.r * g.r) continue
      const h = t - Math.sqrt(g.r * g.r - q)
      if (h < bt && h >= -0.5) { bt = h; best = g }
    }
    return best && { g: best, t: Math.max(0, bt) }
  },
  hurtGadget(g, dmg, by) {
    if (!g.alive || (by && by.team === g.team)) return
    g.hp -= dmg
    this.ev('gadgetHit', { g, by, x: g.x, y: this.gy(g), z: g.z })
    if (g.hp > 0) return
    if (by) by.score += 50
    if (g.kind === 'bomb') this.detonate(g, by)
    else { g.alive = false; this.ev('gadgetBreak', { g, x: g.x, y: this.gy(g), z: g.z }) }
  },
  detonate(g) {
    if (!g.alive) return
    g.alive = false
    this.endDrone(g)
    this.ev('gadgetGone', { g })
    this.explode(g.x, g.y, g.z, 7, 150, g.owner, 'drone', g.team)
  },
  endDrone(g) {
    const a = g.owner
    if (a.drone !== g) return
    a.drone = null
    if (!a.bot && a.alive) { a.yaw = a.holdYaw; a.pitch = a.holdPitch }
  },

  stepGadgets(dt) {
    const L = this.gadgets
    for (let n = L.length - 1; n >= 0; n--) {
      const g = L[n]
      if (g.alive) {
        g.t += dt
        if (g.kind === 'recon') this.stepRecon(g, dt)
        else if (g.kind === 'bomb') this.stepBomb(g, dt)
        else if (g.kind === 'hunter') this.stepHunter(g, dt)
        else this.stepTurret(g, dt)
        if (g.alive && g.t > g.life) {
          if (g.kind === 'bomb') this.detonate(g)
          else { g.alive = false; this.ev('gadgetGone', { g }) }
        }
      }
      if (!g.alive) L.splice(n, 1)
    }
  },
  stepRecon(g, dt) {
    g.a = (g.a ?? 0) + dt * 0.9
    const near = Math.hypot(g.tx - g.x, g.tz - g.z) < 9
    const x = near ? g.tx + Math.cos(g.a) * 6 : g.tx, z = near ? g.tz + Math.sin(g.a) * 6 : g.tz
    const dx = x - g.x, dz = z - g.z, l = Math.hypot(dx, dz) || 1, sp = Math.min(24, l * 3)
    g.vx = (dx / l) * sp; g.vz = (dz / l) * sp
    const want = Math.max(g.ty, this.world.height(g.x + g.vx * 0.4, g.z + g.vz * 0.4) + 9)
    g.vy = clamp((want - g.y) * 2.5, -12, 14)
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt
    g.yaw = Math.atan2(-g.vx, -g.vz)
    g.scanT -= dt
    if (g.scanT <= 0) {
      g.scanT = 0.6
      let n = 0
      for (const o of this.actors) if (o.alive && o.team !== g.team && Math.hypot(o.x - g.x, o.z - g.z) < 40) { o.spotted = Math.max(o.spotted, 1.4); n++ }
      this.ev('scan', { g, n, r: 40 })
    }
  },
  stepBomb(g, dt) {
    const a = g.owner
    if (!a.alive || a.mode !== 'foot') { this.detonate(g); return }
    let speed = 17
    if (!a.bot) {
      g.yaw = a.yaw; g.pitch = a.pitch
      speed = a.in.sprint ? 27 : a.in.mz < -0.1 ? 7 : 17
      if (a.in.fire && !g.armed) g.armed = 1
      if (!a.in.fire && g.armed) { this.detonate(g); return }
    } else {
      let best = null, bd = 90
      for (const o of this.actors) if (o.alive && o.team !== g.team && o.mode !== 'drop') { const d = Math.hypot(o.x - g.x, o.z - g.z); if (d < bd) { bd = d; best = o } }
      if (best) {
        const ty = (best.veh ? best.veh.y + 1 : best.y + 1) + (bd > 14 ? 7 : 0), tx = best.veh ? best.veh.x : best.x, tz = best.veh ? best.veh.z : best.z
        g.yaw = angDamp(g.yaw, Math.atan2(-(tx - g.x), -(tz - g.z)), 3.2, dt)
        g.pitch += (clamp(Math.atan2(ty - g.y, Math.max(1, bd)), -1.2, 0.7) - g.pitch) * Math.min(1, dt * 4)
      } else g.pitch += (0.1 - g.pitch) * dt
      speed = 15
    }
    const d = dirOf(g.yaw, g.pitch), L = speed * dt
    g.vx = d.x * speed; g.vy = d.y * speed; g.vz = d.z * speed
    const h = this.world.raycast(g.x, g.y, g.z, d.x, d.y, d.z, L + 0.35)
    const q = this.hitActor(g.x, g.y, g.z, d.x, d.y, d.z, L + 0.2, a, g.team, 0.45), v = this.veh.ray(g.x, g.y, g.z, d.x, d.y, d.z, L + 0.3, null)
    if (h || q || (v && v.v.team !== g.team)) { const t = h ? Math.max(0, h.t - 0.3) : q ? q.t : v.t; g.x += d.x * t; g.y += d.y * t; g.z += d.z * t; this.detonate(g); return }
    g.x = clamp(g.x + d.x * L, -235, 235); g.z = clamp(g.z + d.z * L, -235, 235); g.y = Math.min(70, g.y + d.y * L)
    if (g.y < this.world.height(g.x, g.z) + 0.25) this.detonate(g)
  },
  // боевой дрон: кружит над хозяином и сам стреляет по ближайшему видимому врагу
  stepHunter(g, dt) {
    const o = g.owner
    if (o.alive) { g.px = o.x; g.pz = o.z }
    g.a += dt * 0.8
    const x = g.px + Math.cos(g.a) * 7, z = g.pz + Math.sin(g.a) * 7, dx = x - g.x, dz = z - g.z, l = Math.hypot(dx, dz) || 1, sp = Math.min(20, l * 2.5)
    g.vx = (dx / l) * sp; g.vz = (dz / l) * sp
    g.vy = clamp((this.world.height(g.x, g.z) + 9 - g.y) * 2, -10, 12)
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt
    const sees = (q) => q.alive && q.mode !== 'veh' && Math.hypot(q.x - g.x, q.z - g.z) < 48 && this.world.los(g.x, g.y - 0.3, g.z, q.x, q.y + 1.1, q.z)
    g.scanT -= dt
    if (g.scanT <= 0) {
      g.scanT = 0.3
      let best = null, bd = 48
      for (const q of this.actors) { if (q.team === g.team) continue; const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < bd && sees(q)) { bd = d; best = q } }
      g.tgt = best
    }
    if (g.fireT > 0) g.fireT -= dt
    const t = g.tgt
    if (!t || !t.alive) { g.yaw = Math.atan2(-g.vx, -g.vz); return }
    const ax = t.x - g.x, az = t.z - g.z, yaw = Math.atan2(-ax, -az), pitch = Math.atan2(t.y + 1.05 - g.y, Math.hypot(ax, az) || 1)
    g.yaw = angDamp(g.yaw, yaw, 9, dt); g.pitch = pitch
    if (g.fireT > 0 || Math.abs(wrap(yaw - g.yaw)) > 0.15) return
    g.fireT = 0.24
    const d = dirOf(g.yaw, pitch)
    this.fire(o, VGUN.turret, g.x + d.x * 0.6, g.y - 0.2 + d.y * 0.6, g.z + d.z * 0.6, d, 2.2 * (Math.PI / 180), g.team)
    this.ev('gshot', { g, x: g.x + d.x * 0.7, y: g.y - 0.2 + d.y * 0.7, z: g.z + d.z * 0.7, dx: d.x, dy: d.y, dz: d.z })
  },
  stepTurret(g, dt) {
    const hx = g.x, hy = g.y + 0.95, hz = g.z
    g.scanT -= dt
    const sees = (o) => o.alive && o.mode !== 'veh' && Math.hypot(o.x - g.x, o.z - g.z) < 36 && this.world.los(hx, hy, hz, o.x, o.y + 1.1, o.z)
    if (g.scanT <= 0) {
      g.scanT = 0.35
      let best = null, bd = 36
      for (const o of this.actors) { if (o.team === g.team) continue; const d = Math.hypot(o.x - g.x, o.z - g.z); if (d < bd && sees(o)) { bd = d; best = o } }
      if (best !== g.tgt) g.fireT = Math.max(g.fireT, 0.45)
      g.tgt = best
    }
    if (g.fireT > 0) g.fireT -= dt
    const t = g.tgt
    if (!t || !t.alive) { g.yaw += dt * 0.5; g.pitch *= 1 - Math.min(1, dt * 3); return }
    const dx = t.x - hx, dz = t.z - hz, dist = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(t.y + 1.05 - hy, dist)
    g.yaw = angDamp(g.yaw, yaw, 7, dt); g.pitch += (pitch - g.pitch) * Math.min(1, dt * 8)
    if (g.fireT > 0 || Math.abs(wrap(yaw - g.yaw)) > 0.12) return
    g.fireT = 0.18
    const d = dirOf(g.yaw, g.pitch)
    this.fire(g.owner, VGUN.turret, hx + d.x * 0.7, hy + d.y * 0.7, hz + d.z * 0.7, d, 1.9 * (Math.PI / 180), g.team)
    this.ev('gshot', { g, x: hx + d.x * 0.8, y: hy + d.y * 0.8, z: hz + d.z * 0.8, dx: d.x, dy: d.y, dz: d.z })
  },

  // ---------- щит ----------
  // летит спереди и попадает в прямоугольник щита
  blocks(o, dx, dz, y) { return o.shield && o.mode === 'foot' && dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw) > 0.4 && y > o.y + 0.15 && y < o.y + this.heightOf(o) + 0.08 },
  hurtShield(o, dmg) {
    o.shieldHp -= dmg
    if (o.shieldHp > 0) return
    o.shield = false; o.shieldHp = 0; o.cd = 14; this.ev('shieldBreak', { a: o })
  },
}
