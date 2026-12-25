// Связывает бой с картинкой: камера, бойцы, эффекты, время суток, кадр.
import { Birds } from './birds.js'
import * as THREE from 'three'
import { Pipeline } from '../gfx/pipeline.js'
import { U, TEAM } from '../gfx/shaders.js'
import { Env } from '../gfx/env.js'
import { Land } from '../gfx/land.js'
import { Statics, STYLE } from '../gfx/props.js'
import { Soldiers } from '../gfx/soldier.js'
import { Rides } from '../gfx/rides.js'
import { Fx, FIRE, VIO } from '../gfx/fx.js'
import { Pack, Canopies, Zones, Strikes } from '../gfx/extras.js'
import { GUNS } from '../gfx/guns.js'
import { Geo } from '../gfx/geo.js'
import { WEAPONS, VGUN, moded } from '../sim/weapons.js'
import { CLASS_IDS } from '../sim/classes.js'
import { makeAnim, pose, writeBones, setTime, Ragdoll } from '../gfx/anim.js'
import { clamp, damp, lerp, sat, smooth, wrap, TAU } from '../core/math.js'

const R = Math.random, rr = (a, b) => a + (b - a) * R()
const D2R = Math.PI / 180
export const TC = TEAM.map((c) => [c.r, c.g, c.b])
const ROTORS = [[-0.29, -0.25], [0.29, -0.25], [-0.29, 0.25], [0.29, 0.25]]
const GCOL = { lynx: [0.78, 1, 0.24], arc: [0.35, 0.65, 1], nova: [0.85, 0.2, 1], needle: [0.1, 0.85, 1] }
const NCOL = { frag: [0.78, 1, 0.24], sticky: [1, 0.3, 0.1], fire: [1, 0.45, 0.05], smoke: [0.7, 0.75, 0.8], emp: [0.25, 0.7, 1], hole: [0.6, 0.2, 1] }
const DUST = { dirt: [0.26, 0.19, 0.12], stone: [0.5, 0.46, 0.4], wood: [0.3, 0.2, 0.12], metal: [0.2, 0.2, 0.22], hay: [0.5, 0.36, 0.14], water: [0.35, 0.4, 0.45] }
const RIDECAM = { moto: [1.85, 4.6, 0.45], quad: [1.9, 5, 0.5], buggy: [2.1, 6.4, 0.6], apc: [3.3, 8.4, 0.7], tank: [2.9, 8.6, 0.6], heli: [2.4, 12, 0.6], plane: [2.4, 11, 1.2], nest: [1.75, 2.6, 0.25], boat: [2.3, 7, 0.6] } // высота, отлёт, подъём

export class View {
  constructor(canvas, q) {
    Geo.lite = q.level === 0
    this.q = q; this.pipe = new Pipeline(canvas, q); this.scene = new THREE.Scene(); this.env = new Env(this.scene)
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.06, 1000); this.cam.rotation.order = 'YXZ'
    this.dir = new THREE.Vector3(); this.v3 = new THREE.Vector3(); this.time = 0; this.trauma = 0; this.fp = false; this.fov = 70
    this.look = { x: 0, y: 0, z: 0, d: 0, foe: null }; this.shTod = -1; this.shT = 0; this.cine = R() * TAU; this.tod = 0.06; this.kick = 0; this.sway = { x: 0, y: 0 }
    this.fx3 = { hurt: 0, stun: 0, flash: 0 }
    this.opt = { fovAdj: 0, shadows: true, bloom: true, shake: 1, grass: 2, skin: 0, wskin: {}, cls: 'assault' }
  }
  // настройки игрока, применяются на ходу
  setOptions(o) {
    if (o.shadows && !this.opt.shadows) this.shTod = -1
    if (!o.shadows) U.uShOn.value.set(0, 0)
    this.opt = o; this.pipe.bloomOn = o.bloom; this.land?.setGrass(o.grass)
  }
  // Новый бой
  load(sim) {
    const q = this.q, sc = this.scene
    this.dispose()
    this.sim = sim; const base = new Set(sc.children)
    this.land = new Land(sc, sim.world, q); this.st = new Statics(sc, sim.world, q)
    this.rags = []; this.nRag = q.level ? 14 : 6; this.rowRag = sim.opt.perTeam * 2 + 2
    this.sol = new Soldiers(sc, this.rowRag + this.nRag, q); this.pack = new Pack(sc, this.st.mat); this.can = new Canopies(sc, this.st.mat, sim.opt.perTeam * 2 + 24)
    this.rides = new Rides(sc, sim.veh, q); this.fx = new Fx(sc, sim.world, q); this.zones = new Zones(sc, sim, q); this.air = new Strikes(sc, this.st.mat)
    this.birds = new Birds(sc, sim.world, q)
    this.anims = []; this.arcs = []; this.rings = []; this.tod = 0.05; this.shTod = -1; this.lastBreak = 0; this.wrecks = []
    this.own = sc.children.filter((c) => !base.has(c)); this.cp = { x: 0, y: 40, z: 120, yaw: 0, pitch: -0.2 }; this.death = null; this.first = true; this.pvy = null; this.far = 0
    this.st.setSpire(this.sim.flags[2].owner); this.pad = null; this.hero = null; this.hd = 0
  }
  dispose() { if (!this.own) return; for (const o of this.own) { this.scene.remove(o); o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose() } this.own = null }
  destroy() { this.dispose(); const r = this.pipe.r; r.setAnimationLoop(null); r.dispose(); r.forceContextLoss() }
  resize(w, h, dpr) { this.w = w; this.h = h; this.pipe.resize(w, h, dpr); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  an(a) { return this.anims[a.idx] || (this.anims[a.idx] = makeAnim()) }
  shake(k, x, y, z) { if (x !== undefined) { const d = Math.hypot(x - this.cam.position.x, y - this.cam.position.y, z - this.cam.position.z); k *= sat(1 - d / 60) ** 1.5 } this.trauma = Math.min(1, this.trauma + k * this.opt.shake) }
  near(x, z, r = 80) { return (x - this.cam.position.x) ** 2 + (z - this.cam.position.z) ** 2 < r * r }

  // ---------- события боя ----------
  // сбой на одном событии не должен останавливать бой
  events(list) { for (const e of list) { const f = this['on_' + e.type]; if (f) try { f.call(this, e) } catch (err) { console.error(e.type, err) } } }
  on_spawn({ a }) { const an = this.an(a); this.anims[a.idx] = Object.assign(makeAnim(), { P: an.P }); if (a === this.sim.player) { this.first = true; this.death = null } }
  on_chute({ a }) { if (a === this.sim.player) this.shake(0.25) }
  on_land({ a, hard }) {
    const an = this.an(a); an.sqv += hard ? 5.2 : 2.6; if (hard && a.landT === this.sim.time) this.can.drop(a)
    if (this.near(a.x, a.z)) this.dust(a.x, a.y, a.z, hard ? 7 : 3, hard ? 2.4 : 1.2, 0.3)
    if (a === this.sim.player) this.shake(hard ? 0.22 : 0.06)
  }
  dust(x, y, z, n, sp, al = 0.3, c = DUST.dirt) { n = Math.round(n * this.fx.k + 0.4); for (let i = 0; i < n; i++) { const a = R() * TAU; this.fx.smoke(x + Math.cos(a) * 0.15, y + 0.12, z + Math.sin(a) * 0.15, Math.cos(a) * sp * rr(0.5, 1), rr(0.2, 0.7), Math.sin(a) * sp * rr(0.5, 1), 0.16, 0.7, rr(0.6, 1.1), c, al, 0, 2.6, 0.2) } }
  on_step({ a, v, quiet }) { if (!quiet && v > 4 && this.near(a.x, a.z, 40) && this.sim.world.roadAt(a.x, a.z) + 0.2 > R()) this.fx.smoke(a.x, a.y + 0.08, a.z, 0, 0.3, 0, 0.1, 0.55, 0.6, DUST.dirt, 0.2, 0, 2, 0.1) }
  on_slide({ a }) { if (this.near(a.x, a.z)) this.dust(a.x, a.y, a.z, 6, 1.6) }
  muzzle(x, y, z, w, dx, dy, dz, c, big, a) {
    const f = this.fx, quiet = w.quiet, s = big ? 1.5 : { sg: 0.42, mg: 0.34, sr: 0.4, ex: 0.4, ar: 0.27, smg: 0.22, ps: 0.2, en: 0.3 }[w.cls] || 0.25
    if (!quiet) { f.star(x + dx * s * 0.4, y + dy * s * 0.4, z + dz * s * 0.4, s, 0.055, c, big ? 6 : 4.5); if (R() < 0.6) f.glow(x + dx * s, y + dy * s, z + dz * s, s * 0.8, 0.04, c, 3); f.light(x + dx * 0.6, y + 0.1, z + dz * 0.6, big ? 20 : 8, c, big ? 9 : a && a === this.sim.player ? 3.2 : 2.2, 0.07) }
    if (this.near(x, z, 45) && R() < (big ? 1 : 0.35)) f.smoke(x + dx * 0.2, y + dy * 0.2, z + dz * 0.2, dx * 2.5, 0.5 + dy, dz * 2.5, 0.06 * (big ? 6 : 1), big ? 1.6 : 0.5, big ? 1.4 : 0.55, [0.5, 0.48, 0.45], 0.24, 0, 3, 0.4)
  }
  on_shot({ a, w, dx, dy, dz, side }) {
    if (!w.quiet) this.birds.scare(a.x, a.z, 32)
    const an = this.an(a), pl = a === this.sim.player
    an.side = side; an.kv += { sr: 26, sg: 26, ex: 24 }[w.cls] || (w.rpm > 900 ? 9 : 14); if (a.mode === 'drop') an.fw = 1.2; an.shotK = 1
    const [x, y, z] = an.mz, c = w.kind === 'bullet' ? (w.burn ? FIRE : [1, 0.72, 0.32]) : GCOL[w.id] || TC[a.team]
    if (w.kind !== 'flame' && w.kind !== 'arc') this.muzzle(x, y, z, w, dx, dy, dz, c, false, a)
    if (w.kind === 'rocket') { const b = Math.sin(a.yaw), q = Math.cos(a.yaw); this.fx.smoke(x + b * 1.4, y, z + q * 1.4, b * 6, 0.4, q * 6, 0.2, 1.2, 1.2, [0.5, 0.48, 0.46], 0.5, 0.6, 3, 0.3); this.fx.glow(x + b, y, z + q, 0.9, 0.1, FIRE, 4) }
    if (w.kind === 'bullet' && this.near(a.x, a.z, 22) && w.cls !== 'sr' && !(w.id === 'sheriff') && this.q.level) { const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), sg = w.cls === 'sg'; this.fx.chunk(an.W[12] + dx * 0.1, an.W[13] + 0.07, an.W[14] + dz * 0.1, cs * rr(1.6, 2.6) + a.vx, rr(1.6, 2.8), -sn * rr(1.6, 2.6) + a.vz, sg ? 0.022 : 0.012, sg ? 0.022 : 0.012, sg ? 0.06 : 0.034, sg ? [0.5, 0.06, 0.03] : [0.62, 0.42, 0.14], 1.6) }
    if (pl) { this.kick = Math.min(1.4, this.kick + w.rec[0] * 0.35); this.trauma = Math.min(0.5, this.trauma + (w.rec[0] > 1.4 ? 0.2 : 0.045)) }
  }
  on_vshot({ v, a, w, x, y, z, dx, dy, dz }) { const big = w === undefined ? 0 : w.dmg > 100; v.gfx.rec = 1; this.muzzle(x, y, z, w, dx, dy, dz, big ? [1, 0.6, 0.25] : [1, 0.72, 0.32], big || w.kind === 'rocket'); if (big && w.kind !== 'rocket') { this.dust(x, this.sim.world.height(x, z), z, 9, 7, 0.35); if (a === this.sim.player) this.shake(0.4); else this.shake(0.3, x, y, z) } }
  on_impact({ x, y, z, nx, ny, nz, mat, w, panel, big, melee }) {
    if (!this.near(x, z, big ? 120 : 75)) return
    const f = this.fx, c = DUST[mat] || DUST.dirt
    if (mat === 'metal') f.sparks(x, y, z, nx, ny, nz, big ? 14 : 5, 8, [1, 0.62, 0.25], 4, 0.014, 0.35, 0.7)
    else if (mat === 'water') { for (let i = 0; i < 4; i++) f.smoke(x, y, z, rr(-0.5, 0.5), rr(2, 4), rr(-0.5, 0.5), 0.12, 0.3, 0.5, [0.5, 0.55, 0.6], 0.5, 0, 1, -8); f.ring(x, y + 0.05, z, 0.8, 0.6, [0.5, 0.55, 0.65], 0.4) } else {
      const n = Math.max(1, Math.round((big ? 7 : 2) * f.k)); for (let i = 0; i < n; i++) f.smoke(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, nx * rr(0.8, 2.6) + rr(-0.5, 0.5), ny * rr(0.8, 2.6) + rr(0, 0.8), nz * rr(0.8, 2.6) + rr(-0.5, 0.5), 0.05, 0.85, rr(0.35, 0.8), c, 0.55, 0, 2.6, 0.2)
      if (mat !== 'hay' && R() < 0.5 * f.k) f.chunk(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, nx * 2 + rr(-1, 1), ny * 2 + rr(1, 3), nz * 2 + rr(-1, 1), rr(0.02, 0.05), rr(0.02, 0.05), rr(0.02, 0.06), c.map((v) => v * 0.8), 1.6)
    }
    if (big) { f.glow(x, y, z, 0.6, 0.18, TC[0], 2); f.sparks(x, y, z, nx, ny, nz, 10, 9, GCOL.needle, 4, 0.016, 0.4) }
    if (mat !== 'water' && !(panel && !panel.alive) && mat !== 'hay' && !melee && (mat !== 'dirt' || ny < 0.8 || big)) f.decal(x, y, z, nx, ny, nz, big ? 0.22 : w && w.dmg > 40 ? 0.13 : 0.09, 0, c.map((v) => v * 0.55), panel)
    else if (mat === 'dirt') this.land.mark(x, z, big ? 0.35 : 0.14, 0.5, 0)
  }
  on_blood({ x, y, z, dx, dy, dz, a, head, flame }) { // вместо крови искры костюма
    if (flame || !this.near(x, z, 90)) return
    const c = TC[a.team], f = this.fx, an = this.an(a); f.sparks(x, y, z, -dx * 0.4, 0.3, -dz * 0.4, head ? 12 : 6, head ? 9 : 6, c, 3.5, 0.016, 0.45, 0.7); if (head) { f.star(x, y, z, 0.5, 0.09, c, 4); f.ring(x, y, z, 0.6, 0.2, c, 0.6) } else f.glow(x, y, z, 0.22, 0.07, c, 3)
    const cy = Math.cos(a.yaw), s = Math.sin(a.yaw); an.hitX = clamp((dx * cy - dz * s) * 0.9, -1, 1); an.hitZ = clamp((dx * s + dz * cy) * 0.9, -1, 1); an.flash = 1; void dy
  }
  on_hurt({ a, by, dmg, quiet }) { const an = this.an(a); an.flash = Math.max(an.flash, quiet ? 0.25 : 1); if (a === this.sim.player) { this.fx3.hurt = Math.min(1, this.fx3.hurt + dmg * 0.022); if (!quiet) this.shake(Math.min(0.3, dmg * 0.012)) } void by }
  on_kill(e) {
    const { a, by, how } = e, an = this.an(a), P = this.sim.player
    if (!a.wasVeh && how !== 'vehicle') {
      let r = this.rags.length < this.nRag ? { row: this.rowRag + this.rags.length } : this.rags.reduce((p, q) => (q.t > p.t ? q : p)); if (!this.rags.includes(r)) this.rags.push(r)
      Object.assign(r, { t: 0, team: a.team, tint: a.tint, va: head(a), skin: a === this.sim.player ? this.opt.skin : 0, burn: how === 'fire' || how === 'salamander' || how === 'drake' ? 2.5 : 0, d: new Ragdoll(an.P, { force: e.force, head: e.head, dx: e.dx || 0, dy: e.dy || 0, dz: e.dz || 0, vx: e.vx || 0, vy: e.vy || 0, vz: e.vz || 0, blast: e.blast }) })
      if (a.mode === 'drop' && a.chute) this.can.drop(a)
      if (this.near(a.x, a.z, 90)) { const c = TC[a.team]; this.fx.sparks(a.x, a.y + 1.1, a.z, 0, 0.4, 0, 12, 6, c, 3, 0.018, 0.7, 1, -9); this.fx.glow(a.x, a.y + 1.1, a.z, 0.9, 0.14, c, 2) }
    }
    if (a === P) this.death = { t: 0, by: by && by !== a ? by : null, x: this.cam.position.x, y: this.cam.position.y, z: this.cam.position.z, a }
    if (by === P && a !== P) this.kick = Math.max(0, this.kick)
  }
  on_explosion({ x, y, z, r, kind }) {
    this.birds.scare(x, z, 30 + r * 5)
    this.fx.explosion(x, y, z, r, kind, this.near(x, z, 90)); this.shake(Math.min(0.85, r * 0.1), x, y, z)
    if (y - this.sim.world.height(x, z) < 2.6) { this.land.mark(x, z, r * 0.62, kind === 'plasma' || kind === 'hole' ? 0.6 : 1, 0.6); this.land.mark(x, z, r * 0.3, 1, 1) }
    for (const g of this.rags) g.d.kick(x, y - 0.4, z, r * 1.15, 13)
    const d = Math.hypot(x - this.cam.position.x, z - this.cam.position.z); if (d < 14) this.fx3.flash = Math.max(this.fx3.flash, (1 - d / 14) * 0.2)
  }
  on_break({ p, dx, dz, blast, fall }) {
    this.st.changed(); const f = this.fx; f.clearDecals(p); if (p.def.tree) this.st.fell(p, dx, dz)
    if (p.def.big) return this.ruinFx(p)
    if (!this.near(p.x, p.z, 140)) return
    const st = STYLE[p.style] || STYLE[0], w = p.def.wall, tree = p.def.tree, c = w ? st.wall : tree ? [0.2, 0.13, 0.08] : p.type === 'gable' || p.type === 'roof' ? st.roof : DUST[p.def.mat] || DUST.stone, k = f.k
    const n = Math.round((w ? 11 : tree ? 7 : p.type === 'gable' || p.type === 'floor' || p.type === 'roof' ? 6 : 5) * k * (fall ? 0.7 : 1)), cy = Math.cos(p.yaw), s = Math.sin(p.yaw), hy = tree ? 5 : w ? 3 : 1, sp = blast ? 7 : 3.4
    for (let i = 0; i < n; i++) { const lx = rr(-1, 1) * (w || p.type === 'fence' ? 1.8 : 0.5), q = w ? rr(0.16, 0.5) : rr(0.08, 0.3); f.chunk(p.x + lx * cy, p.y + rr(0.2, hy), p.z - lx * s, dx * sp * rr(0.3, 1.2) + rr(-1.6, 1.6), rr(0.5, blast ? 7 : 3), dz * sp * rr(0.3, 1.2) + rr(-1.6, 1.6), q, tree ? 0.8 : q * rr(0.5, 0.9), w ? 0.24 : tree ? 0.2 : q * 0.7, R() < 0.25 && w ? [0.45, 0.2, 0.13] : c.map((v) => v * rr(0.75, 1.05)), 6) }
    const m = Math.round((w ? 5 : tree ? 6 : 2) * k); for (let i = 0; i < m; i++) { const lx = rr(-1.6, 1.6); f.smoke(p.x + lx * cy, p.y + rr(0.4, hy), p.z - lx * s, dx * 2 + rr(-0.8, 0.8), rr(0.2, 1), dz * 2 + rr(-0.8, 0.8), 0.5, 1, rr(1.2, 2.4), tree ? [0.28, 0.2, 0.05] : p.def.mat === 'stone' ? [0.5, 0.45, 0.38] : c, 0.5, 0, 1.6, 0.15) }
  }
  ruinFx(p) {
    this.st.crumble(p)
    const f = this.fx, [, , , hx, hy, hz] = p.def.boxes[0], k = f.k
    for (let i = 0; i < Math.round(34 * k); i++) f.smoke(p.x + rr(-hx, hx), p.y + rr(0.2, hy * 1.6), p.z + rr(-hz, hz), rr(-4, 4), rr(-0.4, 1.6), rr(-4, 4), 1.4, 1.7, rr(3, 6), [0.5, 0.44, 0.36], 0.65, 0, 0.9, 0.15, rr(0, 1.2))
    for (let i = 0; i < Math.round(30 * k); i++) { const q = rr(0.15, 0.7); f.chunk(p.x + rr(-hx, hx), p.y + rr(1, hy * 2), p.z + rr(-hz, hz), rr(-5, 5), rr(1, 8), rr(-5, 5), q, q * rr(0.4, 1), q, i % 3 ? [0.42, 0.36, 0.3] : [0.2, 0.13, 0.08], 7, i < 4 ? 1 : 0) }
    this.shake(1, p.x, p.y, p.z); this.land.mark(p.x, p.z, Math.max(hx, hz) * 1.4, 1, 0.7)
  }
  on_collapse({ b }) { const f = this.fx, n = Math.round(20 * f.k); for (let i = 0; i < n; i++) f.smoke(b.x + rr(-0.5, 0.5) * b.w, b.y + rr(0.3, b.h), b.z + rr(-0.5, 0.5) * b.d, rr(-3, 3), rr(-0.5, 1), rr(-3, 3), 1.3, 1.5, rr(2.5, 5), [0.5, 0.44, 0.37], 0.6, 0, 1, 0.1, rr(0, 0.5)); this.shake(0.8, b.x, b.y, b.z) }
  on_stick({ x, y, z }) { this.fx.glow(x, y, z, 0.35, 0.2, [1, 0.35, 0.15], 3) }
  on_rail({ a, x, y, z }) {
    const m = this.an(a).mz.slice(), c = GCOL.needle, f = this.fx, L = Math.hypot(x - m[0], y - m[1], z - m[2]) || 1
    f.beam(m, [x, y, z], 0.07, c, 0.42, 3.2); f.beam(m, [x, y, z], 0.022, [1, 1, 1], 0.2, 3); f.glow(m[0], m[1], m[2], 0.5, 0.12, c, 4)
    const n = Math.min(46, L * 1.6) * f.k, ux = (x - m[0]) / L, uy = (y - m[1]) / L, uz = (z - m[2]) / L; for (let i = 0; i < n; i++) { const t = (i / n) * Math.min(L, 60), q = i * 0.7, px = -uz, pz = ux; f.p(1, m[0] + ux * t + px * Math.cos(q) * 0.12, m[1] + uy * t + Math.sin(q) * 0.12, m[2] + uz * t + pz * Math.cos(q) * 0.12, px * Math.cos(q) * 0.5, Math.sin(q) * 0.5, pz * Math.cos(q) * 0.5, 0.05, 0, rr(0.35, 0.8), c[0] * 2, c[1] * 2, c[2] * 2, 1, 0, 1, 0) }
    f.light(m[0], m[1], m[2], 12, c, 5, 0.18)
  }
  on_arc({ a, pts }) { const m = this.arcs.find((q) => q.a === a); if (m) { m.pts = pts; m.t = 0.09 } else this.arcs.push({ a, pts, t: 0.09 }); const n = pts.length; if (R() < 0.5) this.fx.sparks(pts[n - 3], pts[n - 2], pts[n - 1], 0, 0.5, 0, 2, 5, GCOL.arc, 4, 0.014, 0.3) }
  on_swing({ a, w }) { const an = this.an(a); an.swingT = 0; an.alt = !an.alt; an.swW = w }
  on_throw({ a }) { this.an(a).throwT = 0 }
  on_smoke({ x, y, z }) { for (let i = 0; i < 6 * this.fx.k; i++) this.fx.smoke(x, y, z, rr(-3, 3), rr(0.5, 2), rr(-3, 3), 0.5, 1.4, 2, [0.6, 0.62, 0.66], 0.6, 0, 2, 0.1) }
  on_molotov({ x, y, z }) { this.fx.sparks(x, y + 0.2, z, 0, 0.6, 0, 18, 8, FIRE, 4, 0.03, 0.9, 1, -10); this.fx.light(x, y + 1, z, 16, FIRE, 9, 0.5); for (let i = 0; i < 8 * this.fx.k; i++) this.fx.smoke(x + rr(-1, 1), y + 0.5, z + rr(-1, 1), rr(-3, 3), rr(1, 3), rr(-3, 3), 0.6, 0.9, 0.9, [0.05, 0.045, 0.045], 0.9, 1.2, 2.5, 1); this.land.mark(x, z, 3.2, 1, 0.5) }
  on_emp({ x, y, z, r }) { const c = NCOL.emp; this.air.bubble(x, y, z, r, c, 0.75); this.fx.light(x, y + 1, z, r * 2.5, c, 10, 0.6); this.fx.sparks(x, y + 0.4, z, 0, 0.2, 0, 26, 18, c, 4, 0.022, 0.7, 1, 0); this.fx.ring(x, this.sim.world.height(x, z) + 0.2, z, r, 0.6, c, 1); const p = this.sim.player; if (p && p.alive && p.stun > 2.5) this.fx3.stun = 1 }
  on_hole({ x, y, z }) { this.air.bubble(x, y, z, 0.62, [0.6, 0.25, 1.4], 2.3, 1); this.fx.light(x, y, z, 14, VIO, 9, 0.4) }
  on_airdrop({ x, z }) { const y = this.sim.world.height(x, z); this.air.jet(x, z, y, Math.atan2(-x, -z), 0) }
  on_crateLand({ c }) { this.dust(c.x, c.y, c.z, 14, 2) }
  on_supertank({ v }) { this.dust(v.x, v.y, v.z, 40, 3.5); this.fx.ring(v.x, v.y + 0.3, v.z, 12, 1, [1, 0.75, 0.1], 1); this.shake(0.8, v.x, v.y, v.z) }
  on_loot({ a }) { this.fx.ring(a.x, a.y + 0.3, a.z, 3, 0.6, [0.62, 1, 0.1], 2) }
  // насадка на стволе: матрица оружия со сдвигом к дульному срезу или планке
  attach(id, W, at, team) { const m = this.attM || (this.attM = new THREE.Matrix4()), t = this.attT || (this.attT = new THREE.Matrix4()); this.pack.add(id, m.fromArray(W).multiply(t.makeTranslation(at[0], at[1], at[2])).elements, team) }
  // дождь и туман: солнце тонет в серой пелене, при дожде вокруг камеры летят капли
  overcast(kind, dt, t) {
    const U_ = U, rain = kind === 'rain', night = U_.uNight.value, lum = lerp(1, 0.14, night)
    const grey = (u, r, g, b, k) => u.value.set(lerp(u.value.x, r * lum, k), lerp(u.value.y, g * lum, k), lerp(u.value.z, b * lum, k))
    U_.uSunCol.value.multiplyScalar(rain ? 0.35 : 0.55); U_.uGlow.value.multiplyScalar(0.3)
    grey(U_.uTop, 0.16, 0.19, 0.25, rain ? 0.8 : 0.7); grey(U_.uHor, 0.36, 0.39, 0.44, rain ? 0.75 : 0.9); grey(U_.uFog, rain ? 0.24 : 0.42, rain ? 0.27 : 0.44, rain ? 0.33 : 0.48, rain ? 0.75 : 0.9)
    U_.uFogK.value *= rain ? 1.8 : 4.2
    if (!rain) return
    const f = this.fx, c = this.cam.position, n = this.q.level ? 420 : 140, a = 0.45 * (1 - 0.4 * night), mod = (v, m) => ((v % m) + m) % m
    for (let i = 0; i < n; i++) {
      const h = (i * 0.7548776662) % 1, k = (i * 0.5698402909) % 1, x = c.x + mod(h * 36 - c.x, 36) - 18, z = c.z + mod(k * 36 - c.z, 36) - 18, y = c.y + 11 - mod(t * 26 + i * 1.71, 22)
      f.line(x, y, z, x + 0.16, y + 1.15, z + 0.07, 0.013, 0.66, 0.74, 0.9, a)
    }
    if (R() < dt * 30 * f.k) { const x = c.x + rr(-14, 14), z = c.z + rr(-14, 14); f.ring(x, this.sim.world.height(x, z) + 0.05, z, 0.35, 0.35, [0.5, 0.6, 0.75], 0.35) }
  }
  // песчаная буря: густая рыжая мгла и летящий песок
  storm(k, dt) {
    const U_ = U, c = this.cam.position, f = this.fx
    U_.uFogK.value *= 1 + k * 9
    const dim = 1 - 0.55 * U_.uNight.value
    U_.uFog.value.set(lerp(U_.uFog.value.x, 0.62 * dim, k), lerp(U_.uFog.value.y, 0.42 * dim, k), lerp(U_.uFog.value.z, 0.22 * dim, k))
    U_.uHor.value.set(lerp(U_.uHor.value.x, 0.7 * dim, k), lerp(U_.uHor.value.y, 0.46 * dim, k), lerp(U_.uHor.value.z, 0.23 * dim, k))
    for (let i = 0; i < 3; i++) if (R() < dt * 30 * k * f.k) f.smoke(c.x + rr(-22, 22), c.y + rr(-2.5, 3), c.z + rr(-22, 22), rr(9, 14), rr(-0.3, 0.4), rr(2, 5), 0.5, 2.2, 1.1, [0.72, 0.52, 0.3], 0.2 * k, 0, 0.2, 0)
  }
  // ящики и супертанк под куполами, столб света над тем, что ещё не подобрано
  drops(t) {
    const S = this.sim, fx = this.fx, V = S.veh.super
    for (const c of S.crates) {
      this.pack.put('crate', c.x, c.y, c.z, 0, c.x, 0, 1.15, 0)
      if (c.falling) this.can.add(c.x, c.y - 0.6, c.z, c.x, 0, Math.sin(t * 1.4) * 0.07, 0.8, 0.8, 0)
      else fx.glow(c.x, c.y + 1.4, c.z, 0.5, 0.05, [0.62, 1, 0.1], 2 + Math.sin(t * 5))
      fx.line(c.x, c.y + 1, c.z, c.x, c.y + 34, c.z, 0.09, 0.62, 1, 0.1, 0.35)
    }
    if (V.alive && V.falling) for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.can.add(V.x + sx * 2.6, V.y + 1.2, V.z + sz * 2.6, 0, sz * 0.22, -sx * 0.22 + Math.sin(t * 1.3) * 0.05, 1.5, 1.4, 0)
    if (V.alive && !V.driver) fx.line(V.x, V.y + 3, V.z, V.x, V.y + 40, V.z, 0.14, 1, 0.72, 0.1, 0.4)
  }
  on_strike({ kind, x, y, z, yaw, team }) { if (kind === 'drone') return; if (kind === 'air') this.air.jet(x, z, y, yaw, team); this.fx.ring(x, y + 0.3, z, kind === 'air' ? 14 : kind === 'artillery' ? 17 : 5, 1.6, team >= 0 ? TC[team] : [1, 1, 1], 1.2); this.marker = { x, y, z, t: kind === 'air' ? 2.6 : kind === 'artillery' ? 6 : 1.6, kind, team } }
  on_laserOn({ s }) { this.air.laser = s; this.shake(0.6, s.x, this.sim.world.height(s.x, s.z), s.z) }
  on_laserTick({ x, y, z }) { const c = this.air.laser && this.air.laser.team >= 0 ? TC[this.air.laser.team] : [1, 1, 1]; this.fx.light(x, y + 2, z, 26, c, 12, 0.3); this.fx.sparks(x, y + 0.3, z, 0, 0.7, 0, 9, 15, c, 4, 0.035, 0.8, 0.8); this.dust(x, y, z, 5, 6, 0.4); this.land.mark(x, z, 2.6, 1, 1); this.shake(0.2, x, y, z) }
  on_laserOff() { this.air.laser = null }
  on_flag({ f, owner, was }) { if (f.id === 'C') this.st.setSpire(owner); if (owner >= 0) { const c = TC[owner], h = this.sim.world.height(f.x, f.z); this.fx.ring(f.x, h + 0.5, f.z, f.r, 1.1, c, 1.6); this.fx.light(f.x, h + 6, f.z, 34, c, 7, 1); for (let i = 0; i < 22 * this.fx.k; i++) { const a = R() * TAU; this.fx.p(2, f.x + Math.cos(a) * f.r, h + 0.5, f.z + Math.sin(a) * f.r, 0, rr(4, 11), 0, 0.03, 0, rr(0.7, 1.4), c[0] * 3, c[1] * 3, c[2] * 3, 1, 0, 0.8, -3) } } void was }
  on_vdead({ v }) { this.wrecks.push({ v: { ...v, gfx: { ...v.gfx } }, t: 0, vy: v.kind === 'heli' ? 0 : 8.5, h: 0, sp: rr(-3, 3) }); this.fx.light(v.x, v.y + 1, v.z, 26, FIRE, 9, 1.6) }
  on_crash({ x, y, z, f }) { this.fx.sparks(x, y, z, 0, 0.6, 0, 8, 7, [1, 0.6, 0.25], 4, 0.02, 0.5); this.dust(x, y - 0.5, z, 4, 3); this.shake(Math.min(0.4, f * 0.03), x, y, z) }
  on_vland({ v, f }) { this.dust(v.x, v.y, v.z, 8, 4); this.shake(Math.min(0.5, f * 0.03), v.x, v.y, v.z) }
  on_vhurt({ v, dmg }) { if (dmg > 40) this.fx.sparks(v.x, v.y + 1.4, v.z, 0, 0.6, 0, 6, 8, [1, 0.6, 0.25], 4, 0.02, 0.5) }
  on_vspawn({ v }) { v.gfx = { spin: 0, tail: 0, gun: 0, rec: 0, y: 0 }; this.fx.ring(v.x, v.y + 0.2, v.z, 5, 0.9, v.team >= 0 ? TC[v.team] : [1, 1, 1], 1.4) }

  // ---------- камера ----------
  camera(dt) {
    const S = this.sim, p = S.player, W = S.world, c = this.cp, cam = this.cam
    this.trauma = Math.max(0, this.trauma - dt * 1.5); this.kick = damp(this.kick, 0, 9, dt)
    let fov = 68, tx, ty, tz, yaw, pitch, scope = 0, fp = false, boom = 0
    if (this.shot) { // повтор: камеру ведёт показ
      const s = this.shot; c.x = s.x; c.y = s.y; c.z = s.z; c.yaw = s.yaw; c.pitch = s.pitch; fov = s.fov; this.fov = s.fov
    } else if (this.menu && this.stage) { // витрина арсенала: камера стоит, оружие висит перед боем
      const u = U.uSun.value, b = Math.atan2(u.x, u.z) + 2.25, x = Math.sin(b) * 78, z = Math.cos(b) * 78; tx = x; tz = z; ty = W.height(x, z) + 17; this.first = true
      c.x = tx; c.y = ty; c.z = tz; c.yaw = Math.atan2(x, z); c.pitch = -0.16; fov = 46; this.fov = 46
    } else if (this.menu && this.hero && this.hero.alive) { // победитель танцует
      const h = this.hero; this.cine += dt * 0.3; const q = this.cine, D = this.w < this.h ? 6 : 4.4, h1 = W.raycast(h.x, h.y + 1.3, h.z, Math.sin(q), 0.12, Math.cos(q), D + 0.3), d = h1 ? Math.max(1.6, h1.t - 0.3) : D
      this.hd = this.hd ? damp(this.hd, d, 5, dt) : d; c.x = h.x + Math.sin(q) * this.hd; c.z = h.z + Math.cos(q) * this.hd; c.y = Math.max(h.y + 1.5, W.height(c.x, c.z) + 0.4); c.yaw = q + (this.w > this.h * 2 ? 0.72 : this.w > this.h ? 0.5 : 0); c.pitch = Math.atan2(h.y + 1.05 - c.y, this.hd) - (this.w > this.h ? 0 : 0.24); fov = 52
    } else if (this.menu) { // облёт поля боя
      this.cine += dt * 0.035; const q = this.cine, r = 62 + 26 * Math.sin(q * 1.7), x = Math.sin(q) * r, z = Math.cos(q) * r, y = Math.max(W.height(x, z) + 7, 13 + 6 * Math.sin(q * 2.3)), lx = -Math.sin(q + 0.5) * 14, lz = -Math.cos(q + 0.5) * 14
      tx = x; ty = y; tz = z; yaw = Math.atan2(-(lx - x), -(lz - z)); pitch = Math.atan2(4 - y, Math.hypot(lx - x, lz - z)) * 0.8; fov = 58
      if (this.first) { this.first = false } c.x = tx; c.y = damp(c.y, ty, 1.5, dt); c.z = tz; c.yaw = yaw; c.pitch = pitch
    } else if (p && !p.alive && this.watch?.alive) { // камера за спиной товарища
      const a = this.watch, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), hy = a.y + (a.mode === 'veh' ? 3 : 1.6), D = a.mode === 'veh' ? 9 : a.mode === 'drop' ? 7 : 4.6
      const h = W.raycast(a.x, hy, a.z, -fx * 0.96, 0.28, -fz * 0.96, D + 0.3), d = h ? Math.max(0.6, h.t - 0.3) : D
      const k = this.wcut === a ? 6 : 60; this.wcut = a
      c.x = damp(c.x, a.x - fx * d * 0.96, k, dt); c.z = damp(c.z, a.z - fz * d * 0.96, k, dt); c.y = damp(c.y, Math.max(hy + d * 0.28, W.height(c.x, c.z) + 0.5), k, dt)
      c.yaw = Math.atan2(-(a.x - c.x), -(a.z - c.z)); c.pitch = Math.atan2(hy - 0.3 - c.y, Math.hypot(a.x - c.x, a.z - c.z)); fov = 68; this.first = false
    } else if (p && (p.alive || this.death)) {
      if (!p.alive) {
        const D = this.death; D.t += dt; const r = this.rags.find((g) => g.t < 6 && g.team === p.team && Math.hypot(g.d.p[0] - p.x, g.d.p[2] - p.z) < 25), bx = r ? r.d.p[0] : p.x, by = r ? r.d.p[1] : p.y, bz = r ? r.d.p[2] : p.z
        const q = c.yaw + dt * 0.25; let dist = 4.6; const ex = bx + Math.sin(q) * dist, ez = bz + Math.cos(q) * dist; const h = W.raycast(bx, by + 0.8, bz, (ex - bx) / dist, 0.3, (ez - bz) / dist, dist); if (h) dist = Math.max(1, h.t - 0.3)
        c.x = damp(c.x, bx + Math.sin(q) * dist, 4, dt); c.z = damp(c.z, bz + Math.cos(q) * dist, 4, dt); c.y = damp(c.y, Math.max(by + 1.9, W.height(c.x, c.z) + 0.5), 4, dt); c.yaw = Math.atan2(-(bx - c.x), -(bz - c.z)); c.pitch = Math.atan2(by + 0.4 - c.y, Math.hypot(bx - c.x, bz - c.z)); fov = 60
        yaw = c.yaw; pitch = c.pitch
      } else if (p.drone && p.drone.alive) { // камера летит за дроном
        const g = p.drone; yaw = p.yaw; pitch = p.pitch; const cp = Math.cos(pitch), bx = Math.sin(yaw) * cp, by = -Math.sin(pitch), bz = Math.cos(yaw) * cp
        const h = W.raycast(g.x, g.y + 0.35, g.z, bx, by, bz, 1.9), d = h ? Math.max(0.2, h.t - 0.2) : 1.6
        c.x = g.x + bx * d; c.y = g.y + 0.35 + by * d; c.z = g.z + bz * d; c.yaw = yaw; c.pitch = pitch; fov = 86 + this.opt.fovAdj; this.boom = 9; this.first = false
      } else {
        yaw = p.yaw; pitch = p.pitch; const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), fx = -sy * cp, fy = sp, fz = -cy * cp
        let px = p.x, py, pz = p.z, side = 0, up = 0, back = 0
        if (p.mode === 'veh') { const v = p.veh, k = RIDECAM[v.kind]; py = v.y + k[0]; back = k[1]; up = k[2]; if (v.kind === 'nest') side = 0.45; if (p.in.ads && v.kind !== 'tank') back *= v.kind === 'nest' ? 0.55 : 0.85; fov = 72 + this.opt.fovAdj + Math.min(12, Math.hypot(v.vx, v.vz) * 0.45); if (v.kind === 'tank' && p.in.ads) { py = v.y + 3.6; px = v.x - sy * 1.1; pz = v.z - cy * 1.1; back = 0; up = 0; fov = 28; scope = 1; this.boom = 0 } } else if (p.mode === 'drop') { py = p.y + 1.5; back = p.chute ? 6.4 : 5; up = p.chute ? 1.5 : 0.6; side = 0.4; fov = (p.chute ? 74 : 86) + this.opt.fovAdj } else {
          const g = S.wep(p).d, eye = S.eyeY(p) - (p.slide > 0 ? 0.42 : 0); this.pvy = this.pvy === null || Math.abs(this.pvy - eye) > 1.2 ? eye : damp(this.pvy, eye, 20, dt); py = this.pvy
          fp = this.fp || (g.scope && p.ads > 0.55); scope = g.scope ? smooth(0.55, 0.9, p.ads) : 0
          const base = (fp ? 76 : 70) + this.opt.fovAdj, zm = fp ? g.zoom : Math.min(g.zoom, 1.9); fov = (2 * Math.atan(Math.tan((base * D2R) / 2) / lerp(1, zm, smooth(0, 1, p.ads)))) / D2R + (p.sprint ? 7 : 0) + (p.slide > 0 ? 8 : 0)
          if (p.mode === 'foot') { px += p.lx; pz += p.lz }
          // при наклоне камера встаёт за то плечо, в чью сторону выглядываешь
          this.sh = damp(this.sh ?? 1, Math.abs(p.lean) > 0.3 ? Math.sign(p.lean) : this.shoulder ?? 1, 11, dt)
          if (!fp) { side = lerp(0.62, 0.7, p.ads) * this.sh * (1 - 0.3 * Math.abs(p.lean)); up = lerp(lerp(0.22, 0.16, p.ads), 0.85, p.pr); back = lerp(p.sprint ? 3.1 : 2.75, 1.95, p.ads); if (p.emote) { back = 3.6; side = 0; up = 0.1; fov = 60 } } else py += -0.05 + 0.02 * p.ads
        }
        // подъём и плечо с проверкой стен
        const ox = side * cy, oz = -side * sy; let k = 1
        const L = Math.hypot(side, up); if (L > 0.05) { const h = W.raycast(px, py, pz, ox / L, up / L, oz / L, L + 0.25); if (h) k = Math.max(0, (h.t - 0.25) / L) }
        const ax = px + ox * k, ay = py + up * k, az = pz + oz * k; boom = back
        if (back) { const h = W.raycast(ax, ay, az, -fx, -fy, -fz, back + 0.35); if (h) boom = Math.max(0.12, h.t - 0.3) }
        this.boom = this.first ? boom : boom < (this.boom || 0) ? damp(this.boom, boom, 30, dt) : damp(this.boom || 0, boom, 7, dt)
        c.x = ax - fx * this.boom; c.y = ay - fy * this.boom; c.z = az - fz * this.boom; const gh = W.height(c.x, c.z) + 0.25; if (c.y < gh) c.y = gh
        // вертолёт, правая кнопка: камера плавно уезжает под нос, оттуда целиться
        const inHeli = p.mode === 'veh' && p.veh.kind === 'heli'
        this.nose = inHeli ? damp(this.nose || 0, p.in.ads ? 1 : 0, 11, dt) : 0
        if (this.nose > 0.002) {
          const v = p.veh, hx = -Math.sin(v.yaw), hz = -Math.cos(v.yaw), L2 = v.d.hz + 0.9
          c.x = lerp(c.x, v.x + hx * L2, this.nose); c.y = lerp(c.y, Math.max(v.y + 0.35, W.height(v.x + hx * L2, v.z + hz * L2) + 0.3), this.nose); c.z = lerp(c.z, v.z + hz * L2, this.nose); fov = lerp(fov, 58 + this.opt.fovAdj, this.nose)
        }
        c.yaw = yaw; c.pitch = pitch; this.first = false
      }
    } else { this.menu = true; return this.camera(dt) }
    this.isFp = fp && p && p.alive; this.scope = scope
    this.fov = damp(this.fov, fov, 14, dt); if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix() }
    const T = this.trauma * this.trauma, t = this.time * 31
    cam.position.set(c.x, c.y, c.z); cam.rotation.set(c.pitch + T * 0.06 * Math.sin(t * 1.1) + this.kick * 0.012, c.yaw + T * 0.05 * Math.sin(t * 1.37 + 2), T * 0.07 * Math.sin(t * 0.93 + 4) + (p && p.alive && p.mode === 'foot' && !this.menu ? clamp(-(p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) * 0.0022, -0.02, 0.02) + (p.slide > 0 ? 0.05 : 0) - p.lean * (this.isFp ? 0.12 : 0.065) : 0), 'YXZ')
    cam.updateMatrixWorld(); cam.getWorldDirection(this.dir)
  }
  // Что под перекрестием
  aim() {
    const S = this.sim, p = S.player, L = this.look; if (!p || !p.alive || this.menu) { L.foe = null; return }
    const c = this.cam.position, d = this.dir, skip = p.mode === 'veh' ? (this.nose > 0.5 ? 0.3 : p.veh.kind === 'tank' && p.in.ads ? 3.6 : RIDECAM[p.veh.kind][1] + 1.3) : this.isFp ? 0 : (this.boom || 0) * 0.9 + 0.2
    const x = c.x + d.x * skip, y = c.y + d.y * skip, z = c.z + d.z * skip; let t = 320
    const h = S.world.raycast(x, y, z, d.x, d.y, d.z, t); if (h) t = h.t
    const v = S.veh.ray(x, y, z, d.x, d.y, d.z, t, p.veh); if (v) t = v.t; const vv = v && v.v
    const a = S.hitActor(x, y, z, d.x, d.y, d.z, t, p, -1, 0); if (a) t = a.t
    L.foe = a ? a.a : vv && vv.driver && vv.driver !== p ? vv.driver : null; L.head = a ? a.head : false; L.x = x + d.x * t; L.y = y + d.y * t; L.z = z + d.z * t; L.d = t + skip
    p.aim = p.aim || {}; p.aim.x = L.x; p.aim.y = L.y; p.aim.z = L.z
    if (L.foe && L.foe.team !== p.team) L.foe.spotted = Math.max(L.foe.spotted, 1.2)
  }

  // ---------- кадр ----------
  frame(dt, realDt) {
    const S = this.sim, W = S.world, q = this.q, cam = this.cam, p = S.player, U_ = U
    this.time += dt; const t = this.time; U_.uTime.value = t; setTime(t)
    // время суток идёт вместе с боем
    const set = { day: 0.06, dusk: 0.45, night: 0.93 }[this.opt.daytime]
    if (this.fixTod !== undefined || set !== undefined) this.tod = this.fixTod ?? set; else { const left = S.mode === 'range' ? 1 : S.mode === 'waves' ? 1 - S.wave / 11 : S.mode === 'assault' ? 1 - S.sector / 3 : Math.min(S.tickets[0], S.tickets[1]) / S.opt.tickets, prog = S.mode === 'range' ? 0 : Math.max(1 - left, S.mode === 'waves' ? 0 : (S.time - (S.t0 || 0)) / 560); this.tod = damp(this.tod, S.over >= 0 ? 1 : lerp(0.05, 1, sat(prog * 1.15)), 0.35, dt) }
    this.env.set(this.tod)
    if (this.opt.weather === 'rain' || this.opt.weather === 'fog') this.overcast(this.opt.weather, dt, t)
    this.sand = damp(this.sand || 0, S.storm ? 1 : 0, 1.2, dt)
    if (this.sand > 0.01) this.storm(this.sand, dt)
    this.camera(dt)
    const cp = cam.position; U_.uCam.value.copy(cp)
    const fp = this.isFp, focus = { x: cp.x + this.dir.x * 12, z: cp.z + this.dir.z * 12 }
    this.st.update(cam, focus, t)
    // --- бойцы ---
    const sol = this.sol, pk = this.pack, fx = this.fx; sol.begin(); pk.begin(); this.can.m.count = 0
    const sway = this.sway; if (p && p.alive) { const dy = wrap(p.yaw - (this.oy ?? p.yaw)), dp = p.pitch - (this.op ?? p.pitch); this.oy = p.yaw; this.op = p.pitch; sway.x = damp(sway.x, clamp(dy * 1.2, -0.06, 0.06), 9, dt); sway.y = damp(sway.y, clamp(-dp * 1.2, -0.05, 0.05), 9, dt) }
    const grass = this.grassA || (this.grassA = []); grass.length = 0
    for (const a of S.actors) {
      if (!a.alive || (a.mode === 'veh' && (!a.veh.d.ride || a.veh.flip))) continue
      const an = this.an(a), dx = a.x - cp.x, dz = a.z - cp.z, d2 = dx * dx + dz * dz, pl = a === p, beh = dx * this.dir.x + dz * this.dir.z < -4 && d2 > 900
      an.fw = Math.max(0, (an.fw || 0) - dt)
      if (!pl && (beh || d2 > (q.view * 1.1) ** 2)) { an.P[0] = a.x; continue }
      const own = pl && fp && !this.menu && a.mode === 'foot'
      pose(a, an, dt, W, own ? FPC(cp, cam.rotation, sway) : null, d2 < 1600)
      if (pl && !this.menu && !own && a.mode === 'foot' && (this.boom || 9) < 0.75) continue
      if (d2 < 120 && a.mode === 'foot') grass.push({ x: a.x, y: a.y, z: a.z, r: a.pr > 0.5 ? 2.2 : 0.75 })
      if (!(own && this.scope > 0.5)) { writeBones(sol.data, a.idx, an.P, an, own); sol.add(a.idx, a.team, a.tint, an.flash + (a.prot > 0 && a.mode === 'foot' ? 0.5 : 0), head(a), pl ? this.opt.skin : 0) }
      if (a.shield && a.mode === 'foot') this.shieldOf(a, own)
      if (a.boost > 0 && R() < dt * 30 * fx.k) fx.sparks(a.x, a.y + rr(0.2, 1.2), a.z, -a.vx * 0.1, 0.4, -a.vz * 0.1, 1, 2, RING.boost, 3, 0.02, 0.35, 0.6, -2)
      const w = a.w[a.cur]
      if (!an.hideW && !(own && this.scope > 0.5) && !(a.emote && w.d.kind === 'melee')) {
        const sk = pl ? this.opt.wskin[w.id] || 0 : 0; pk.add(w.id, an.W, a.team, 1, sk); if (an.dual) pk.add(w.id, an.W2, a.team, 1, sk)
        const g = GUNS[w.id]; if (w.d.sight) this.attach(w.d.sight > 1 ? 'att_opt' : 'att_dot', an.W, g.sight, a.team); if (w.d.silenced) this.attach('att_q', an.W, g.muzzle, a.team)
        if (g.spinGeo) { an.sp = (an.sp || 0) + a.spin * dt * 28; if (!this.spinMat) this.spinMat = new THREE.Matrix4(); GUNS.cyclone_b ||= { geo: g.spinGeo }; pk.add('cyclone_b', this.spinMat.fromArray(an.W).multiply(RZ.makeRotationZ(an.sp)).elements, a.team, 1, sk) }
        if (d2 < 900 && a.mode === 'foot' && !a.emote && w.d.slot !== 0 && !own) { // основное оружие за спиной
          const o = sol.data, k = a.idx * 192 + 12; BK.set(o[k], o[k + 1], o[k + 2], o[k + 3], o[k + 4], o[k + 5], o[k + 6], o[k + 7], o[k + 8], o[k + 9], o[k + 10], o[k + 11], 0, 0, 0, 1).multiply(BACK); pk.add(a.w[0].id, BK.elements, a.team, 1, pl ? this.opt.wskin[a.w[0].id] || 0 : 0) }
        if (w.id === 'arc' && a.in.fire && w.mag > 0 && a.reload <= 0) fx.light(an.mz[0], an.mz[1], an.mz[2], 7, GCOL.arc, 3, 0.05)
      }
      if (an.nade) pk.put('n_' + an.nade, an.P[24], an.P[25] + 0.03, an.P[26], t, 0, 0, 1, a.team)
      if (a.mode === 'drop' && a.chute) { const s = a.chute; this.can.add(a.x, a.y + 0.1, a.z, a.yaw, -0.06 * a.in.mz, Math.sin(a.y * 0.22 + a.id) * 0.1 - a.in.mx * 0.2, 0.35 + 0.65 * s, 0.4 + 0.6 * s, a.team) }
      if (a.slide > 0 && R() < dt * 22 * fx.k) fx.smoke(a.x, a.y + 0.1, a.z, 0, 0.5, 0, 0.18, 0.8, 0.8, DUST.dirt, 0.32, 0, 2, 0.1)
      if (a.burn > 0 && R() < dt * 16) fx.p(0, a.x + rr(-0.2, 0.2), a.y + rr(0.4, 1.4), a.z + rr(-0.2, 0.2), 0, 1.6, 0, 0.2, 0.35, 0.5, 0.05, 0.05, 0.05, 0.7, 1.1, 1, 1)
      if (a.stun > 0.3 && R() < dt * 10) fx.sparks(a.x, a.y + rr(0.6, 1.7), a.z, 0, 0.3, 0, 2, 3, NCOL.emp, 4, 0.012, 0.25)
      fx.shade(a.x, W.height(a.x, a.z), a.z, 0.62, 0.55 * sat(1 - (a.y - W.height(a.x, a.z)) / 5))
    }
    for (const r of this.rags) {
      if (r.t > 11) continue; r.t += dt; r.d.step(dt, W); const o = r.d.p; if (!this.near(o[0], o[2], q.view)) continue
      r.d.write(sol.data, r.row, Math.max(0, r.t - 9) * 0.35); sol.add(r.row, r.team, r.tint, r.t < 0.12 ? 1 : -Math.min(1.6, r.t * 1.1), r.va, r.skin); fx.shade(o[0], W.height(o[0], o[2]), o[2], 0.8, 0.45)
      if (r.t < r.burn && R() < dt * 18) fx.p(0, o[0] + rr(-0.3, 0.3), o[1] + 0.2, o[2] + rr(-0.3, 0.3), 0, 1.6, 0, 0.2, 0.35, 0.5, 0.05, 0.05, 0.05, 0.7, 1.1, 1, 1)
    }
    sol.end()
    // --- техника ---
    this.rides.wrecks = this.wrecks; for (let i = this.wrecks.length - 1; i >= 0; i--) { const w = this.wrecks[i]; w.t += dt; if (w.t > 11) { this.wrecks.splice(i, 1); continue } w.vy -= 17 * dt; w.h = Math.max(0, w.h + w.vy * dt); const v = w.v; if (v.kind === 'heli') { v.gv = (v.gv || 0) - 12 * dt; v.y = Math.max(W.height(v.x, v.z) + 0.1, v.y + v.gv * dt) } if (R() < dt * 14 * fx.k) fx.smoke(v.x + rr(-0.8, 0.8), v.y + 1.4, v.z + rr(-0.8, 0.8), 0, 2.6, 0, 0.7, 0.9, 2.8, [0.04, 0.036, 0.036], 0.6, R() < 0.4 ? 1 : 0.1, 0.5, 0.5) }
    this.rides.train = S.train; this.rides.update(dt, cp, q.view * 1.2)
    for (const v of S.veh.list) {
      if (!v.alive) continue; const sp = Math.hypot(v.vx, v.vz), nr = this.near(v.x, v.z, 110)
      if (v.d.ground) { v.gfx.tr = (v.gfx.tr || 0) + sp * dt; if (v.gfx.tr > 0.85 && v.ground) { v.gfx.tr = 0; const c = Math.cos(v.yaw), s = Math.sin(v.yaw), o = v.kind === 'moto' ? 0 : v.d.wx; for (const e of o ? [-o, o] : [0]) this.land.mark(v.x + e * c + 1.2 * s, v.z - e * s + 1.2 * c, v.kind === 'tank' ? 0.32 : v.kind === 'apc' ? 0.24 : v.kind === 'moto' ? 0.1 : 0.18, 0.12, 0.85, v.yaw, 0.5) } if (nr && v.ground && sp > 3 && R() < dt * sp * 1.6 * fx.k) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), o = R() < 0.5 ? 0.9 : -0.9; fx.smoke(v.x + o * c + 1.8 * s, v.y + 0.3, v.z - o * s + 1.8 * c, -v.vx * 0.15, 0.8, -v.vz * 0.15, 0.35, 1.3, rr(0.9, 1.7), DUST.dirt, 0.34, 0, 1.6, 0.1) } } else if (v.kind === 'heli' && v.rotor > 0.5 && nr) { const h = W.height(v.x, v.z), al = v.y - h; if (al < 11 && R() < dt * 26 * fx.k) { const a = R() * TAU; fx.smoke(v.x + Math.cos(a) * 3.4, h + 0.3, v.z + Math.sin(a) * 3.4, Math.cos(a) * 8, 0.5, Math.sin(a) * 8, 0.5, 1.5, 1.1, DUST.dirt, 0.3 * (1 - al / 11), 0, 1.6, 0.1) } }
      if (v.hp < v.d.hp * 0.45 && R() < dt * 12 * fx.k) fx.smoke(v.x, v.y + 1.6, v.z, 0, 2, 0, 0.5, 0.9, 1.8, [0.05, 0.05, 0.05], 0.5, v.hp < v.d.hp * 0.25 ? 0.9 : 0, 0.6, 0.4)
      if (v.driver && U_.uNight.value > 0.35 && nr && v.d.ground) { // фары: пятно света впереди и два луча
        const s = Math.sin(v.yaw), c = Math.cos(v.yaw), nt = U_.uNight.value, fx0 = v.x - s * v.d.hz, fz0 = v.z - c * v.d.hz
        fx.light(v.x - s * 7, v.y + 1.4, v.z - c * 7, 12, [1, 0.9, 0.7], 2.4 * nt, 0.03); fx.light(v.x - s * 15, v.y + 1.4, v.z - c * 15, 10, [1, 0.9, 0.7], 1.3 * nt, 0.03)
        for (const e of [-0.7, 0.7]) { const x = fx0 + e * c * v.d.hx * 0.8, z = fz0 - e * s * v.d.hx * 0.8; fx.glow(x, v.y + 1.1, z, 0.35, 0.03, [1, 0.92, 0.7], 3 * nt); for (let i = 0; i < 3; i++) { const p = i * 3.4, q = p + 3.4; fx.line(x - s * p, v.y + 1.1 - p * 0.07, z - c * p, x - s * q, v.y + 1.1 - q * 0.07, z - c * q, 0.14 + i * 0.22, 1, 0.9, 0.65, (0.11 - i * 0.032) * nt) } }
      }
      if (v.tailOff && v.alive && R() < dt * 16 * fx.k) fx.smoke(v.x + Math.sin(v.yaw) * 5.8, v.y + 2.4, v.z + Math.cos(v.yaw) * 5.8, rr(-0.5, 0.5), rr(0.2, 0.9), rr(-0.5, 0.5), 0.35, 0.9, 1.6, [0.07, 0.07, 0.075], 0.6, 0, 0.8, 0.4)
      fx.shade(v.x, W.height(v.x, v.z), v.z, v.d.hx * 1.5, 0.6 * sat(1 - (v.y - W.height(v.x, v.z)) / 16), v.yaw, v.d.hz / v.d.hx); if (this.near(v.x, v.z, 14)) grass.push({ x: v.x, y: v.y, z: v.z, r: 2.6 })
    }
    this.drops(t)
    this.can.update(dt)
    this.shots(dt, t)
    this.gadgets(dt, t)
    if (this.menu && this.stage) this.showcase(dt, t)
    else if (this.pad) this.pad.visible = false
    for (const d of S.drops) if (this.near(d.x, d.z, 60)) { const b = Math.sin(t * 2 + d.yaw) * 0.05; pk.put(d.id, d.x, d.y + 0.42 + b, d.z, 0, d.yaw + t * 0.9, 0.35, 1.15, 0); fx.glowNow = 1; if (this.near(d.x, d.z, 30)) fx.p(1, d.x, d.y + 0.45, d.z, 0, 0, 0, 0.36, 0, 0.03, 0.5, 0.55, 0.3, 0.5, 0, 0, 0) }
    pk.end()
    this.zones.update(dt, cam); this.air.update(dt, fx, W)
    this.birds.update(dt, t, cam.position, Math.min(150, q.view))
    // светящиеся плафоны фонарей ночью
    const nt = U_.uNight.value; if (nt > 0.1) for (const l of W.lamps) if (this.near(l.x, l.z, 120)) {
      fx.p(1, l.x, l.y - 0.1, l.z, 0, 0, 0, 1.6, 0, 0.03, 1.4 * nt, 0.8 * nt, 0.32 * nt, 1, 0, 0, 0)
      if (this.near(l.x, l.z, 42)) { fx.light(l.x, l.y - 0.8, l.z, 13, [1, 0.66, 0.3], 2.2 * nt, 0.03); fx.line(l.x, l.y - 0.2, l.z, l.x, l.y - 4.4, l.z, 0.75, 1, 0.66, 0.3, 0.05 * nt) }
    }
    fx.update(dt, cam, S, focus, t)
    this.land.update(this.pipe.r, cam, focus, grass)
    this.render(dt, focus, realDt)
  }
  shots(dt, t) {
    const S = this.sim, fx = this.fx, pk = this.pack
    for (const b of S.bullets) {
      if (!b.gi) { b.gi = 1; b.gx = b.gy = b.gz = 0; if (b.a && !b.veh) { const m = this.an(b.a).mz, d = Math.hypot(m[0] - b.ox, m[1] - b.oy, m[2] - b.oz); if (d < 2.6) { b.gx = m[0] - b.ox; b.gy = m[1] - b.oy; b.gz = m[2] - b.oz } } b.k3 = b.k3 ?? R() }
      const tr = Math.hypot(b.x - b.ox, b.y - b.oy, b.z - b.oz), o = Math.max(0, 1 - tr / 16), x = b.x + b.gx * o, y = b.y + b.gy * o, z = b.z + b.gz * o, c = TC[b.team], v = Math.hypot(b.vx, b.vy, b.vz) || 1, ux = b.vx / v, uy = b.vy / v, uz = b.vz / v
      if (b.kind === 'bullet') {
        if (b.w.pellets === 1 && b.k3 > 0.8 && b.w.rpm > 800 && b.a !== S.player) continue
        const L = Math.min(tr, b.w.dmg > 100 ? 14 : 8), o2 = Math.max(0, 1 - Math.max(0, tr - L) / 16), k = (b.w.quiet ? 0.5 : b.w.pellets > 1 ? 1.3 : 2) * (1 + U.uNight.value); if (L > 0.2) fx.line(b.x - ux * L + b.gx * o2, b.y - uy * L + b.gy * o2, b.z - uz * L + b.gz * o2, x, y, z, b.w.dmg > 100 ? 0.07 : b.w.dmg > 40 ? 0.03 : 0.02, c[0] * k + 0.25, c[1] * k + 0.2, c[2] * k, 1)
      } else if (b.kind === 'rocket') { pk.put('rocket', x, y, z, Math.asin(uy), Math.atan2(-ux, -uz), t * 9, 1.1, b.team); fx.glow(x - ux * 0.3, y - uy * 0.3, z - uz * 0.3, 0.55, 0.03, FIRE, 5); if (R() < dt * 60 * fx.k) fx.smoke(x - ux * 0.5, y - uy * 0.5, z - uz * 0.5, 0, 0.2, 0, 0.16, 0.55, 1.5, [0.5, 0.48, 0.47], 0.42, 0.7, 1, 0.1); fx.light(x, y, z, 10, FIRE, 3, 0.05) } else if (b.kind === 'lob') { pk.put('n_frag', x, y, z, t * 12, 0, 0, 1.2, b.team); fx.line(x - ux * 1.6, y - uy * 1.6, z - uz * 1.6, x, y, z, 0.03, 1, 0.7, 0.2, 0.8) } else if (b.kind === 'plasma') { fx.glow(x, y, z, 0.42, 0.03, GCOL.nova, 3.5); fx.line(x - ux * 1.5, y - uy * 1.5, z - uz * 1.5, x, y, z, 0.11, 1.6, 0.4, 2.2, 1); if (R() < dt * 30) fx.p(1, x, y, z, rr(-0.5, 0.5), rr(-0.5, 0.5), rr(-0.5, 0.5), 0.09, 0, 0.4, 1.7, 0.4, 2.2, 1, 0, 1, 0) } else if (b.kind === 'flame') { const u = b.t / b.life; if ((b.seed * 7 + ((t * 60) | 0)) % (this.q.level ? 2 : 3) < 1.2) fx.p(0, x, y, z, b.vx * 0.3, b.vy * 0.3 + 0.6, b.vz * 0.3, 0.07 + u * 0.55, 0.7, 0.2 + u * 0.16, 0.06, 0.05, 0.05, 0.75 * (1 - u * 0.6), 1.45 - u * 0.5, 2, 2) } else if (b.kind === 'stick') { pk.put('boltp', x, y, z, Math.asin(uy), Math.atan2(-ux, -uz), 0, 1.25, b.team); const bl = b.stuck ? 0.5 + 0.5 * Math.sin(b.t * 40) : 0.4; fx.glow(x, y, z, 0.3, 0.03, [0.25, 1, 0.5], 1 + bl * 4) }
    }
    for (const n of S.nades) { pk.put('n_' + n.k, n.x, n.y, n.z, n.rest || n.stuck ? 0.3 : t * 11 + n.spin, n.spin, 0, 1.25, n.team); const c = NCOL[n.k], b = n.k === 'frag' ? 0.4 + 0.6 * (Math.sin(n.t * n.t * 9) > 0 ? 1 : 0) : 0.7; fx.glow(n.x, n.y, n.z, 0.32, 0.03, c, 2 * b); if (!n.rest && !n.stuck) { const v = Math.hypot(n.vx, n.vy, n.vz) || 1; fx.line(n.x - n.vx / v * 1.2, n.y - n.vy / v * 1.2, n.z - n.vz / v * 1.2, n.x, n.y, n.z, 0.035, c[0], c[1], c[2], 0.8) } }
    for (let i = this.arcs.length - 1; i >= 0; i--) { const a = this.arcs[i]; a.t -= dt; if (a.t <= 0) { this.arcs.splice(i, 1); continue } let [x, y, z] = this.an(a.a).mz; const c = GCOL.arc; for (let k = 0; k < a.pts.length; k += 3) { fx.bolt(x, y, z, a.pts[k], a.pts[k + 1], a.pts[k + 2], 0.05, c, 2.6); if (this.q.level) fx.bolt(x, y, z, a.pts[k], a.pts[k + 1], a.pts[k + 2], 0.02, c, 1.6, 0.3); x = a.pts[k]; y = a.pts[k + 1]; z = a.pts[k + 2]; fx.light(x, y, z, 7, c, 4, 0.04) } }
    const p = S.player; if (p && p.alive && p.charge > 0) { const m = this.an(p).mz, k = p.charge / S.wep(p).d.charge; fx.glow(m[0], m[1], m[2], 0.1 + 0.3 * k, 0.03, GCOL.needle, 4 * k) }
    if (this.marker && (this.marker.t -= dt) > 0) { const m = this.marker, c = m.team >= 0 ? TC[m.team] : [1, 1, 1]; fx.line(m.x, m.y, m.z, m.x, m.y + 60, m.z, 0.06, c[0], c[1], c[2], 0.7 + 0.3 * Math.sin(t * 25), 1) }
    // подготовка броска: дуга полёта
    if (p && p.alive && p.cook > 0 && p.mode === 'foot' && !this.menu) { const d = this.dirOf(p), v = 19; let x = p.x + d.x * 0.5, y = S.eyeY(p) + 0.1, z = p.z + d.z * 0.5, vx = d.x * v + p.vx * 0.5, vy = (d.y + 0.18) * v, vz = d.z * v + p.vz * 0.5; const c = NCOL[p.nk]; for (let i = 0; i < 26; i++) { const s = 0.05, X = x + vx * s, Y = y + vy * s, Z = z + vz * s; vy -= 17 * s; if (i > 1 && i % 2) fx.line(x, y, z, X, Y, Z, 0.03 + i * 0.0016, c[0] * 1.6 + 0.5, c[1] * 1.6 + 0.5, c[2] * 1.6 + 0.5, 1, 1); x = X; y = Y; z = Z; if (y < S.world.ground(x, z, y + 0.5)) { fx.line(x - 0.3, y + 0.05, z, x + 0.3, y + 0.05, z, 0.05, c[0], c[1], c[2], 1, 1); fx.line(x, y + 0.05, z - 0.3, x, y + 0.05, z + 0.3, 0.05, c[0], c[1], c[2], 1, 1); break } } }
  }
  // Витрина: оружие, граната или танцор перед камерой
  showcase(dt, t) {
    const s = this.stage, cam = this.cam, wide = this.w > this.h, M = SM, fx = this.fx
    s.yaw = (s.yaw ?? 1.1) + (s.drag ? 0 : dt * (s.kind === 'gun' ? 0.45 : 0.25)); s.k = Math.min(1, (s.k ?? 0) + dt * 3.2); const e = 1 - (1 - s.k) ** 3
    if (!this.pad) { const g = new Geo(); g.cyl(0.78, 0.7, 0.07, 40, { y: -0.035, c: [0.05, 0.05, 0.06], metal: 0.4 }); g.torus(0.78, 0.014, { axis: 'y', ts: 48, c: [1, 1, 1], em: 2.4, team: 1 }); const b = g.build(); b.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1, 0]), 4)); this.pad = new THREE.InstancedMesh(b, this.st.mat, 1); this.pad.frustumCulled = false; this.scene.add(this.pad); this.own.push(this.pad) }
    const emote = s.kind === 'emote' || s.kind === 'suit', dist = emote ? (wide ? 4.6 : 6) : 3, ox = wide ? (emote ? 1.05 : 0.66) * (dist / 3) * Math.min(1, cam.aspect / 1.78) : 0, oy = wide ? (this.h < 480 && !emote ? 0.44 : s.kind === 'gun' ? 0.46 : 0.16) : 0.62 * (dist / 3)
    cam.updateMatrixWorld(); const l = (x, y, z) => this.v3.set(x, y, z).applyMatrix4(cam.matrixWorld)
    let v = l(ox - 1.3, oy + 1.4, -dist + 1.6); fx.light(v.x, v.y, v.z, 5, [1, 0.95, 0.85], emote ? 3.4 : 2.4, 0.03); v = l(ox + 1.5, oy + 0.4, -dist - 0.9); fx.light(v.x, v.y, v.z, 5, TC[1], 3.2, 0.03)
    this.pad.visible = emote
    if (!emote) {
      const G = GUNS[s.id], n = s.id.startsWith('n_'), L = G.muzzle ? Math.abs(G.muzzle[2] - (G.stock || 0)) : 1, cz = G.muzzle ? (G.muzzle[2] + (G.stock || 0)) / 2 : 0, k = (n ? 5 : Math.min(1.45, 1.25 / Math.max(0.5, L))) * lerp(0.8, 1, e) * (wide ? 1 : 0.8)
      M.copy(cam.matrixWorld).multiply(S1.makeTranslation(ox, oy + Math.sin(t * 1.3) * 0.015, -dist)).multiply(S1.makeRotationFromEuler(SE.set(0.16 + (s.pitch || 0), s.yaw - (1 - e) * 1.4, 0, 'XYZ'))).multiply(S1.makeScale(k, k, k)).multiply(S1.makeTranslation(0, G.melee ? -0.38 : n ? 0 : -0.02, -cz)); const fin = (s.paint ?? this.opt.wskin[s.id]) || 0; this.pack.add(s.id, M.elements, 0, 1, fin)
      const md = this.opt.mods?.[s.id]; if (md && WEAPONS[s.id]) { const d = moded(WEAPONS[s.id], md); if (d.sight) this.attach(d.sight > 1 ? 'att_opt' : 'att_dot', M.elements, G.sight, 0); if (d.silenced) this.attach('att_q', M.elements, G.muzzle, 0) }
      if (s.id === 'twins') this.pack.add(s.id, M.multiply(S1.makeTranslation(0.16, 0.07, 0.05)).elements, 0, 1, fin)
      if (G.spinGeo) { GUNS.cyclone_b ||= { geo: G.spinGeo }; this.pack.add('cyclone_b', M.multiply(S1.makeRotationZ(t * 3)).elements, 0, 1, fin) }
    } else {
      v = l(ox, wide ? -0.95 : -0.35, -dist); const a = s.a || (s.a = dummy()), an = s.an || (s.an = makeAnim()), y = v.y
      const move = s.kind === 'emote' ? s.id : null; if (a.emote !== move) { a.emote = move; a.emoteT = 0 } a.emoteT += dt; a.x = v.x; a.y = y; a.z = v.z; a.yaw = cam.rotation.y + Math.PI + s.yaw - 1.1; pose(a, an, dt, { ground: () => y, push() {}, height: () => y }, null, true)
      const row = this.rowRag - 1; writeBones(this.sol.data, row, an.P, an, false); this.sol.add(row, 0, 0.4, 0, 2 + 16 * (CLASS_IDS.indexOf(this.opt.cls) + 1), s.skin ?? this.opt.skin); this.sol.end(); if (!an.hideW) this.pack.add('lynx', an.W, 0, 1, this.opt.wskin.lynx || 0)
      this.pad.setMatrixAt(0, M.makeTranslation(a.x, y, a.z)); this.pad.instanceMatrix.needsUpdate = true
    }
  }
  dirOf(p) { return this.sim.aimDir(p, TD) }
  // щит: в мире перед бойцом, от первого лица у левого края экрана
  shieldOf(a, own) {
    if (own) { const c = this.cam; c.updateMatrixWorld(); SM.copy(c.matrixWorld).multiply(S1.makeTranslation(-0.5, -0.6, -0.78)).multiply(S1.makeRotationY(0.35)).multiply(S1.makeScale(0.62, 0.62, 0.62)); this.pack.add('g_shield', SM.elements, a.team); return }
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw)
    this.pack.put('g_shield', a.x - s * 0.52 - c * 0.1, a.y + lerp(1.02, 0.68, a.cr), a.z - c * 0.52 + s * 0.1, 0, a.yaw, 0, 1, a.team)
  }
  gadgets(dt, t) {
    const S = this.sim, pk = this.pack, fx = this.fx, W = S.world
    for (const g of S.gadgets) {
      if (!this.near(g.x, g.z, 170)) continue
      if (g.kind === 'turret') {
        pk.put('g_tbase', g.x, g.y, g.z, 0, 0, 0, 1.15, g.team); pk.put('g_thead', g.x, g.y + 1, g.z, g.pitch, g.yaw, 0, 1.15, g.team)
        fx.shade(g.x, W.height(g.x, g.z), g.z, 0.8, 0.5)
        if (g.hp < g.max * 0.45 && R() < dt * 9 * fx.k) fx.smoke(g.x, g.y + 1.1, g.z, 0, 1, 0, 0.14, 0.4, 1.2, [0.06, 0.06, 0.06], 0.5, 0, 0.5, 0.3)
        continue
      }
      const own = g.owner === S.player, s = own ? 1.1 : 1.6, cy = Math.cos(g.yaw), sy = Math.sin(g.yaw)
      pk.put(g.kind === 'bomb' ? 'g_bomb' : 'g_recon', g.x, g.y, g.z, g.kind === 'bomb' ? g.pitch * 0.6 : -0.08, g.yaw, Math.sin(t * 3 + g.gid) * 0.05, s, g.team)
      for (let k = 0; k < 4; k++) { const [x, z] = ROTORS[k]; pk.put('g_rotor', g.x + (x * cy + z * sy) * s, g.y + 0.065 * s, g.z + (-x * sy + z * cy) * s, 0, t * 43 + k * 1.3, 0, s, g.team) }
      fx.shade(g.x, W.height(g.x, g.z), g.z, 0.5 * s, 0.35 * sat(1 - (g.y - W.height(g.x, g.z)) / 14))
      if (!own) { const c = TC[g.team]; fx.glow(g.x, g.y - 0.12, g.z, 0.5, 0.03, c, 1.6) }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; const k = r.t / r.life
      if (k >= 1) { this.rings.splice(i, 1); continue }
      const rad = r.r * (1 - (1 - k) ** 3), n = 44, a = 1 - k
      for (let j = 0; j < n; j++) { const p = (j / n) * TAU, q = ((j + 1) / n) * TAU, x0 = r.x + Math.cos(p) * rad, z0 = r.z + Math.sin(p) * rad, x1 = r.x + Math.cos(q) * rad, z1 = r.z + Math.sin(q) * rad; fx.line(x0, W.ground(x0, z0, r.y + 2) + 0.2, z0, x1, W.ground(x1, z1, r.y + 2) + 0.2, z1, 0.09, r.c[0] * 2, r.c[1] * 2, r.c[2] * 2, a, 1) }
    }
  }
  ring(x, y, z, r, c, life = 0.9) { if (this.near(x, z, 130)) this.rings.push({ x, y, z, r, c, life, t: 0 }) }
  on_heal({ a, list, r }) { this.ring(a.x, a.y, a.z, r, RING.heal, 1.3); for (const o of list) if (this.near(o.x, o.z, 60)) { this.fx.sparks(o.x, o.y + 0.5, o.z, 0, 1, 0, 16, 2.4, RING.heal, 3, 0.03, 1.1, 0.4, 0.5); this.fx.light(o.x, o.y + 1.2, o.z, 4, RING.heal, 3, 0.8) } }
  on_supply({ a }) { this.ring(a.x, a.y, a.z, 8, RING.supply); if (this.near(a.x, a.z, 60)) this.fx.sparks(a.x, a.y + 0.6, a.z, 0, 1, 0, 14, 4, RING.supply, 3, 0.03, 0.8, 0.9) }
  on_boost({ a }) { this.ring(a.x, a.y, a.z, 2.6, RING.boost, 0.5); if (this.near(a.x, a.z, 60)) this.fx.light(a.x, a.y + 1, a.z, 5, RING.boost, 4, 0.5) }
  on_dash({ a }) { if (!this.near(a.x, a.z, 60)) return; this.dust(a.x, a.y, a.z, 6, 2); const c = TC[a.team]; this.fx.line(a.x, a.y + 1, a.z, a.x + a.dvx * 0.17, a.y + 1, a.z + a.dvz * 0.17, 0.22, c[0] * 2, c[1] * 2, c[2] * 2, 0.8, 1) }
  on_scan({ g, r }) { this.ring(g.x, this.sim.world.height(g.x, g.z), g.z, r, TC[g.team], 0.6) }
  on_deploy({ x, y, z }) { if (this.near(x, z, 60)) this.dust(x, y, z, 6, 1.4) }
  on_gshot({ x, y, z, dx, dy, dz }) { if (this.near(x, z, 110)) this.muzzle(x, y, z, VGUN.turret, dx, dy, dz, [1, 0.72, 0.32], false) }
  on_gadgetHit({ x, y, z }) { if (this.near(x, z, 60)) this.fx.sparks(x, y, z, 0, 0.5, 0, 4, 5, [1, 0.6, 0.25], 3, 0.015, 0.3) }
  on_gadgetBreak({ x, y, z }) { if (!this.near(x, z, 110)) return; this.fx.sparks(x, y, z, 0, 0.7, 0, 22, 8, [1, 0.6, 0.25], 4, 0.02, 0.7); this.fx.smoke(x, y, z, 0, 1.4, 0, 0.5, 1.2, 1.4, [0.06, 0.06, 0.07], 0.6, 0, 0.8, 0.4); this.fx.light(x, y, z, 8, [1, 0.6, 0.25], 6, 0.3) }
  on_gadgetGone({ g }) { if (g.kind === 'recon' && this.near(g.x, g.z, 90)) this.fx.smoke(g.x, g.y, g.z, 0, 0.4, 0, 0.3, 0.8, 0.8, [0.4, 0.4, 0.45], 0.4, 0, 1, 0) }
  on_shieldBreak({ a }) { if (this.near(a.x, a.z, 60)) this.fx.sparks(a.x, a.y + 1.1, a.z, 0, 0.5, 0, 24, 7, TC[a.team], 3, 0.025, 0.7) }
  render(dt, focus, realDt) {
    const q = this.q, P = this.pipe, S = this.sim, p = S.player, f = P.fx, F = this.fx3
    // тени: дальние редко, ближние каждый кадр
    this.shT -= dt
    const shadows = this.opt.shadows
    if (shadows && q.shFar && (this.shTod < 0 || (this.shT <= 0 && (this.st.farDirty || Math.abs(this.tod - this.shTod) > (q.level ? 0.008 : 0.03))))) { this.shT = q.level ? 0.6 : 2.5; this.shTod = this.tod; if (this.st.farDirty) this.st.fillFar(); P.shadow(this.scene, 1, 0, 5, 0, 300, 2) }
    if (shadows && q.shNear) { const h = this.isFp || (p && p.mode === 'foot') ? 30 : 46; P.shadow(this.scene, 0, focus.x, S.world.height(focus.x, focus.z), focus.z, h, 1) }
    F.hurt = damp(F.hurt, 0, 3, dt); F.stun = damp(F.stun, 0, 1.1, dt); F.flash = damp(F.flash, 0, 7, dt)
    const alive = p && p.alive && !this.menu
    f.hurt = this.menu ? 0 : F.hurt; f.stun = this.menu ? 0 : F.stun; f.flash = this.menu ? 0 : F.flash; f.low = damp(f.low, alive ? sat(1 - p.hp / 45) : 0, 6, dt); f.desat = damp(f.desat, this.death && p && !p.alive && !this.menu && !this.watch ? 0.75 : 0, 4, dt)
    const s = this.v3.copy(this.cam.position).addScaledVector(U.uSun.value, 100).project(this.cam), front = this.dir.dot(U.uSun.value)
    P.render(this.scene, this.cam, { x: s.x * 0.5 + 0.5, y: s.y * 0.5 + 0.5 }, front > 0 ? front * 0.5 * (this.env.isMoon ? 0.25 : 1) : 0, this.time); void realDt
  }
  // Точка мира на экране: {x, y в пикселях, z>0 если за спиной}
  project(x, y, z, o) { const v = this.v3.set(x, y, z).project(this.cam); o.x = (v.x * 0.5 + 0.5) * this.w; o.y = (0.5 - v.y * 0.5) * this.h; o.behind = v.z > 1; return o }
}
const RING = { heal: [0.2, 1, 0.3], supply: [1, 0.7, 0.15], boost: [0.2, 0.9, 1] }
const SM = new THREE.Matrix4(), S1 = new THREE.Matrix4(), SE = new THREE.Euler()
const dummy = () => ({ id: 1, idx: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, mode: 'foot', chute: 0, cr: 0, ads: 0, slide: 0, ground: true, sprint: false, sneak: false, reload: 0, reloadMax: 1, swap: 0, cook: 0, throwT: 0, fireT: 0, shotT: -9, emote: null, emoteT: 0, veh: null, cur: 0, stun: 0, in: {}, w: [{ id: 'lynx', d: WEAPONS.lynx, mag: 30, res: 90 }] })
const TD = { x: 0, y: 0, z: 0 }, RZ = new THREE.Matrix4(), BK = new THREE.Matrix4()
const BACK = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2 - 0.05, 0, 0.5, 'YXZ')).setPosition(0.1, -0.24, 0.3)
const FC = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, sx: 0, sy: 0 }
// голова 1..3 и приметы класса одним числом
const head = (a) => 1 + (a.id % 3) + 16 * (CLASS_IDS.indexOf(a.cls) + 1)
const FPC = (p, r, s) => { FC.x = p.x; FC.y = p.y; FC.z = p.z; FC.yaw = r.y; FC.pitch = r.x; FC.sx = s.x; FC.sy = s.y; return FC }
