// Проигрыватель: положение в пространстве, двигатели, музыка меню и танцев.
import { RECIPES, LOOPS, SR } from './synth.js'
import { clamp, damp, sat, wrap } from '../core/math.js'

export class Audio3 {
  constructor() { this.vol = 0.8; this.musicOn = true; this.b = {}; this.voices = 0; this.loops = {}; this.last = {}; this.mode = null; this.cam = { x: 0, y: 0, z: 0, yaw: 0 } }
  // включается только после первого нажатия, так требуют браузеры
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return
    try { this.ctx = new C({ latencyHint: 'interactive' }) } catch { return }
    const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18
    this.out = c.createGain(); this.out.gain.value = this.vol; const lim = c.createDynamicsCompressor(), trim = c.createGain(); trim.gain.value = 0.72; lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; comp.connect(trim); trim.connect(lim); lim.connect(this.out); this.out.connect(c.destination); this.sfx = c.createGain(); this.sfx.connect(comp); this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(comp)
    // эхо от холмов
    const d = c.createDelay(1), f = c.createBiquadFilter(), g = c.createGain(), w = c.createGain(); d.delayTime.value = 0.29; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.3; w.gain.value = 0.32; this.echo = c.createGain(); this.echo.connect(d); d.connect(f); f.connect(g); g.connect(d); f.connect(w); w.connect(comp)
    this.queue = Object.keys(RECIPES); this.build(6)
  }
  make(n) { if (this.b[n]) return this.b[n]; const f = RECIPES[n] || LOOPS[n]; if (!f || !this.ctx) return null; const d = f(), b = this.ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return (this.b[n] = b) }
  build(ms) { const t = performance.now(); while (this.queue.length && performance.now() - t < ms) this.make(this.queue.shift()) }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05) }
  play(n, g = 1, rate = 1, pan = 0, lp = 0, echo = 0, delay = 0) {
    const c = this.ctx; if (!c || c.state !== 'running' || g < 0.012 || this.voices > 38) return
    const b = this.make(n); if (!b) return
    const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = rate; a.gain.value = g; let e = s
    if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; e.connect(f); e = f }
    e.connect(a); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); a.connect(p); p.connect(this.sfx) } else a.connect(this.sfx)
    if (echo) { const x = c.createGain(); x.gain.value = echo; a.connect(x); x.connect(this.echo) }
    this.voices++; s.onended = () => { this.voices-- }; s.start(c.currentTime + delay)
  }
  at(n, x, y, z, g = 1, ref = 14, rate = 1, echo = 0, max = 170) {
    if (!this.ctx) return; const k = this.cam, dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, y - k.y, dz); if (d > max) return
    const v = g * (ref / (ref + d)) ** 1.35, an = wrap(Math.atan2(-dx, -dz) - k.yaw); this.play(n, v, rate, d < 1.5 ? 0 : -Math.sin(an) * sat(d / 6) * 0.8, d > 24 ? Math.max(480, 14000 * Math.exp(-d / 42)) : 0, echo * sat(d / 25 + 0.25), d / 420)
  }
  // не чаще заданного
  gate(k, t) { const n = performance.now(); if (n - (this.last[k] || 0) < t) return false; this.last[k] = n; return true }
  events(list, sim) {
    if (!this.ctx) return; const P = sim.player, r = (k = 0.06) => 1 + (Math.random() - 0.5) * 2 * k
    for (const e of list) {
      const a = e.a, me = a && a === P
      switch (e.type) {
        case 'shot': { if (e.w.kind === 'flame' || e.w.kind === 'arc') break; const sid = { viper: 'lynx', ion: 'nova', titan: 'taurus' }[e.w.id] || e.w.id, vol = e.w.silenced ? 0.45 : 1; if (me) this.play(sid, 0.5 * vol, r(0.03), e.w.dual ? (e.side ? 0.25 : -0.25) : 0, 0, e.w.quiet ? 0 : 0.5); else if (e.w.quiet || this.gate('s' + a.id, 55)) this.at(sid, a.x, a.y + 1.4, a.z, (e.w.quiet ? 0.16 : 0.62) * vol, 13, r(), 0.7); break }
        case 'vshot': { const id = { acannon: 'coax', hmg: 'mg', pgun: 'hgun', scannon: 'cannon' }[e.w.id] || e.w.id || (e.w.dmg > 200 ? 'cannon' : 'hgun'); if (id === 'hrocket') this.at('comet', e.x, e.y, e.z, 0.6, 16, r()); else this.at(id, e.x, e.y, e.z, id === 'cannon' ? 1.1 : 0.6, id === 'cannon' ? 26 : 15, r(), 0.8) } break
        case 'explosion': this.at(e.kind === 'plasma' ? 'pop' : e.r > 7.5 ? 'boomBig' : 'boom', e.x, e.y, e.z, e.kind === 'plasma' ? 0.4 : 1.15, e.r > 7.5 ? 32 : 22, r(0.1), 0.9, 300); break
        case 'impact': if (!this.gate('i', 26)) break; if (e.melee) { this.at('slash', e.x, e.y, e.z, 0.5); break } if (e.mat === 'metal' && Math.random() < 0.5) this.at('ric', e.x, e.y, e.z, 0.28, 8, r(0.2), 0, 50); else this.at(e.mat === 'water' ? 'splash' : 'thud', e.x, e.y, e.z, 0.32, 7, r(0.2), 0, 45); break
        case 'step': { const w = sim.world, g = me ? 0.17 : 0.24; if (!e.quiet || me) this.at(w.wheatAt(a.x, a.z) > 0.3 ? 'grass' : w.roadAt(a.x, a.z) > 0.4 ? 'stone' : 'dirt', a.x, a.y, a.z, g * (e.quiet ? 0.3 : 1), me ? 20 : 6, r(0.12), 0, 30) } break
        case 'land': this.at('land', a.x, a.y, a.z, me ? 0.5 : 0.35, me ? 20 : 7, r(), 0, 40); break; case 'jump': if (me) this.play('jump', 0.3, r()); break; case 'slide': this.at('slide', a.x, a.y, a.z, 0.4, me ? 20 : 7, r(), 0, 40); break
        case 'chute': this.at('chute', a.x, a.y, a.z, me ? 0.7 : 0.35, me ? 20 : 10, r(), 0, 90); break
        case 'reload': if (me) { this.play('mag1', 0.5, 1); if (!e.a.w[a.cur].d.shells) this.play('mag2', 0.55, 1, 0, 0, 0, a.reloadMax * 0.66) } else this.at('mag1', a.x, a.y + 1, a.z, 0.25, 5, 1, 0, 22); break
        case 'shell': if (me) this.play('shell', 0.5, r()); break; case 'dry': if (me) this.play('dry', 0.5); break; case 'switch': if (me) this.play('swap', 0.4, r()); break; case 'pin': if (me) this.play('pin', 0.45); break; case 'charge': if (me) this.play('charge', 0.34); else this.at('charge', a.x, a.y, a.z, 0.4, 8, 1, 0, 50); break
        case 'heal': this.at('cap', a.x, a.y + 1, a.z, 0.55, 16, 1.5); break; case 'supply': this.at('ammo', a.x, a.y + 1, a.z, 0.8, 14, 0.9); break; case 'boost': this.at('chute', a.x, a.y + 1, a.z, 0.7, 14, 1.9); break
        case 'dash': this.at('swing', a.x, a.y + 1, a.z, 0.8, 14, 0.6); break; case 'deploy': this.at('enter', e.x, e.y, e.z, 0.9, 16, 0.8); break; case 'gshot': if (this.gate('ts', 60)) this.at('wasp', e.x, e.y, e.z, 0.4, 12, r(0.04) * 0.85); break
        case 'tail': this.at('crash', e.v.x, e.v.y + 2, e.v.z, 0.9, 20, 1.4); break; case 'gadgetBreak': this.at('crumble', e.x, e.y, e.z, 0.7, 12, 1.5); break; case 'scan': if (this.gate('scan', 300)) this.at('ric', e.g.x, e.g.y, e.g.z, 0.3, 30, 0.45); break
        case 'shield': this.at('mag2', a.x, a.y + 1, a.z, 0.7, 10, 0.65); break; case 'shieldBreak': this.at('emp', a.x, a.y + 1, a.z, 0.8, 14, 1.3); break; case 'deny': if (me) this.play('dry', 0.6); break
        case 'throw': this.at('throw', a.x, a.y, a.z, 0.5, me ? 20 : 6, r(), 0, 25); break; case 'bounce': this.at('bounce', e.x, e.y, e.z, Math.min(0.6, e.v * 0.09), 8, r(0.15), 0, 40); break; case 'swing': this.at('swing', a.x, a.y + 1, a.z, 0.45, me ? 20 : 6, r(0.1), 0, 25); break
        case 'hurt': if (e.by === P && P && e.a !== P && !e.quiet) { if (this.gate('hit', 40)) this.play(e.head ? 'head' : 'hit', e.head ? 0.5 : 0.36, r(0.04)) } else if (e.a === P && !e.quiet && this.gate('hurt', 90)) this.play('hurt', 0.55, r(0.1)); break
        case 'kill': if (e.by === P && P && e.a !== P) this.play('kill', 0.5); break; case 'whiz': if (this.gate('whiz', 70)) this.at('whiz', e.x, e.y, e.z, 0.6, 6, r(0.2)); break
        case 'break': { const d = e.p.def, wood = d.mat === 'wood' || d.mat === 'hay'; if (this.gate('br', 45)) this.at(wood ? 'wood' : 'crumble', e.p.x, e.p.y + 1, e.p.z, wood ? 0.5 : 0.62, 11, r(0.15), 0, 90) } break; case 'collapse': this.at('collapse', e.b.x, e.b.y, e.b.z, 1.1, 24, 1, 0.4, 200); break
        case 'rail': this.at('needle', a.x, a.y + 1.4, a.z, me ? 0.6 : 0.55, me ? 30 : 14, r(0.03), 0.8); break; case 'smoke': this.at('throw', e.x, e.y, e.z, 0.8, 12, 0.6); break; case 'molotov': this.at('pop', e.x, e.y, e.z, 0.8, 14, 0.7, 0.4); break; case 'emp': this.at('emp', e.x, e.y, e.z, 0.9, 18, 1, 0.6); break; case 'hole': this.at('hole', e.x, e.y, e.z, 1, 18, 1, 0.3); break
        case 'strike': if (e.kind === 'air') this.at('jet', e.x, e.y + 30, e.z, 1.2, 60, 1, 0.3, 500); break; case 'laserOn': this.at('laser', e.s.x, 5, e.s.z, 1, 30, 1, 0.4, 400); break
        case 'wave': this.play('lose', 0.55); break; case 'waveClear': this.play('cap', 0.7); this.play('reward', 0.5); break
      case 'train': this.at('horn', e.x, e.y, e.z, 1.2, 60, 1, 0.5, 520); break
      case 'airdrop': this.at('jet', e.x, 60, e.z, 1.2, 80, 0.8, 0.5, 600); this.play('reward', 0.4); break; case 'raid': case 'storm': case 'convoy': this.play('lose', 0.6); break; case 'supertank': this.at('boomBig', e.v.x, e.v.y, e.v.z, 0.9, 40, 0.6, 0.4, 500); break; case 'crateLand': this.at('land', e.c.x, e.c.y, e.c.z, 0.9, 18, 0.6); break; case 'loot': if (me) this.play('reward', 0.6); break
      case 'reward': if (me) this.play('reward', 0.5); break; case 'sector': this.play('cap', 0.7); this.play('reward', 0.6); break; case 'flag': if (P && e.owner >= 0) this.play(e.owner === P.team ? 'cap' : 'lose', 0.42); break; case 'ammo': if (me) this.play('ammo', 0.5); break
        case 'enter': case 'leave': this.at('enter', a.x, a.y, a.z, 0.6, me ? 20 : 8, r(), 0, 40); break; case 'crash': this.at('crash', e.x, e.y, e.z, Math.min(0.9, 0.2 + e.f * 0.05), 12, r(0.15), 0.2, 90); break; case 'vland': this.at('land', e.v.x, e.v.y, e.v.z, 0.7, 12, 0.7); break; case 'stick': this.at('bounce', e.x, e.y, e.z, 0.5, 8, 0.8); break
      }
    }
  }
  // постоянные звуки: громкость и высота задаются каждый кадр
  loop(k, n, g, rate, pan = 0) {
    const c = this.ctx; let L = this.loops[k]
    if (!L) { if (g < 0.01) return; const b = this.make(n); if (!b) return; L = this.loops[k] = { s: c.createBufferSource(), g: c.createGain(), p: c.createStereoPanner ? c.createStereoPanner() : null }; L.s.buffer = b; L.s.loop = true; L.g.gain.value = 0; L.s.connect(L.g); if (L.p) { L.g.connect(L.p); L.p.connect(this.sfx) } else L.g.connect(this.sfx); L.s.start() }
    const t = c.currentTime; L.g.gain.setTargetAtTime(g, t, 0.06); L.s.playbackRate.setTargetAtTime(rate, t, 0.08); if (L.p) L.p.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.06); L.on = g
    if (g < 0.004) { L.dead = (L.dead || 0) + 1; if (L.dead > 90) { L.s.stop(); L.g.disconnect(); delete this.loops[k] } } else L.dead = 0
  }
  frame(dt, sim, view) {
    if (!this.ctx || this.ctx.state !== 'running') return
    if (this.queue.length) this.build(3)
    const c = view.cam.position, k = this.cam, P = sim.player; k.x = c.x; k.y = c.y; k.z = c.z; k.yaw = view.cam.rotation.y
    const near = (x, y, z, ref) => { const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, y - k.y, dz); return [(ref / (ref + d)) ** 1.5 * (d > 130 ? 0 : 1), -Math.sin(wrap(Math.atan2(-dx, -dz) - k.yaw)) * sat(d / 6) * 0.7] }
    for (const v of sim.veh.list) { if (v.d.fixed) continue; const [g, p] = near(v.x, v.y, v.z, v.d.air ? 24 : 12), sp = Math.hypot(v.vx, v.vz), on = v.alive && (v.driver || v.rotor > 0.1); const [name, vol, rate] = v.kind === 'heli' ? ['heliL', 0.55 * v.rotor, 0.6 + 0.5 * v.rotor] : v.kind === 'plane' ? ['buggyL', 0.5 * v.rotor, 1.1 + sp / v.d.max] : v.kind === 'moto' ? ['buggyL', 0.24, 1.25 + sp / v.d.max * 1.3] : v.kind === 'quad' ? ['buggyL', 0.28, 1 + sp / v.d.max] : v.kind === 'boat' ? ['buggyL', 0.34, 0.55 + sp / v.d.max * 0.8] : [v.kind === 'buggy' ? 'buggyL' : 'tankL', 0.32, (v.kind === 'apc' ? 0.9 : 0.7) + sp / v.d.max * 0.9]; this.loop('v' + v.id, name, on ? g * vol : 0, rate, p) }
    const R = sim.train; if (R?.on && this.gate('chug', 190)) this.at('chug', 196, 3, R.z, 0.9, 20, 0.95 + Math.random() * 0.1)
    let fl = 0, ar = 0, sp = 0, fp = 0, ap = 0; for (const a of sim.actors) { if (!a.alive || a.mode === 'veh') continue; const w = a.w[a.cur]; if (!w) continue; const f = a.in.fire && w.mag > 0 && a.reload <= 0; if (w.id === 'salamander' && f) { const [g, p] = near(a.x, a.y, a.z, 9); if (g > fl) { fl = g; fp = p } } if (w.id === 'arc' && f) { const [g, p] = near(a.x, a.y, a.z, 9); if (g > ar) { ar = g; ap = p } } if (w.id === 'cyclone' && a.spin > 0.05) sp = Math.max(sp, near(a.x, a.y, a.z, 7)[0] * a.spin) }
    const live = new Set(); for (const g of sim.gadgets) if (g.kind !== 'turret') { const k = 'g' + g.gid, [v, p] = near(g.x, g.y, g.z, 9); live.add(k); this.loop(k, 'heliL', v * 0.3, g.kind === 'bomb' ? 2.9 : 2.4, p) }
    for (const k in this.loops) if (k[0] === 'g' && !live.has(k)) this.loop(k, 'heliL', 0, 2.4)
    this.loop('flame', 'flameL', fl * 0.6, 1, fp); this.loop('arc', 'arcL', ar * 0.32, 1, ap); this.loop('spin', 'spinL', sp * 0.16, 0.5 + sp, 0)
    let fi = 0; for (const f of sim.fires) if (f.big) fi = Math.max(fi, near(f.x, f.y, f.z, 7)[0]); this.loop('fire', 'fireL', fi * 0.45, 1)
    const fall = P && P.alive && P.mode === 'drop' && !view.menu ? sat(-P.vy / 40) : 0; this.loop('fall', 'fallL', fall * 0.55 + (P && P.alive && P.mode === 'veh' ? sat(Math.hypot(P.vx, P.vz) / 40) * 0.12 : 0), 0.8 + fall * 0.6)
    this.loop('wind', 'windL', 0.07, 1); this.loop('rain', 'rainL', view.opt.weather === 'rain' ? 0.16 : 0, 1); this.loop('night', 'nightL', view.tod > 0.6 ? 0.018 : 0, 1)
    if (!view.menu && Math.random() < dt * 0.13) this.play('thunder', 0.09 + Math.random() * 0.12, 0.7 + Math.random() * 0.5, Math.random() * 1.4 - 0.7) // далёкая канонада
    this.music(dt)
  }
  hush() { for (const k in this.loops) this.loops[k].g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05) }

  // ---------- музыка ----------
  setMusic(m) { if (m !== this.mode) { this.mode = m; this.step = 0; this.nextT = 0 } }
  music(dt) {
    const c = this.ctx; if (!c) return; const on = this.mode && (this.musicOn || this.mode !== 'menu'); this.mg = damp(this.mg || 0, on ? (this.mode === 'menu' ? 0.85 : 0.78) : 0, 3, dt); this.mus.gain.value = this.mg
    if (!on || c.state !== 'running') return
    const M = SONGS[this.mode] || SONGS.beat; if (!this.nextT || this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.06
    while (this.nextT < c.currentTime + 0.14) { M.play(this, this.step, this.nextT); this.nextT += 60 / (M.bpm(this.step)) / 4; this.step++ }
  }
  note(f, t, len, type, g, cut = 0, q = 1, dec = 0.8) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; let e = o; if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(Math.max(80, cut * 0.25), t + len * dec); o.connect(b); e = b } a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g * 1.9, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0008, t + len); e.connect(a); a.connect(this.mus); o.start(t); o.stop(t + len + 0.02) }
  kick(t, g = 0.9) { const c = this.ctx, o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); a.gain.setValueAtTime(g * 0.6, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(a); a.connect(this.mus); o.start(t); o.stop(t + 0.26) }
  hat(t, g, n = 'whiz', r = 2.2) { const c = this.ctx, b = this.make(n); if (!b) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a); a.connect(this.mus); s.start(t) }
}
const mt = (n) => 440 * 2 ** ((n - 69) / 12)
const CH = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]]
const HOP = [76, 0, 74, 72, 71, 0, 72, 74, 76, 76, 74, 72, 71, 0, 68, 0, 69, 0, 71, 72, 74, 0, 72, 71, 72, 71, 69, 68, 69, 0, 69, 0], SIR = [62, 0, 0, 63, 62, 0, 58, 0, 60, 0, 0, 62, 60, 0, 57, 0, 58, 0, 60, 58, 57, 0, 55, 0, 57, 58, 57, 55, 54, 0, 50, 0]
const SONGS = {
  menu: { bpm: () => 84, play(A, s, t) { const b = CH[(s >> 5) % 4], i = s % 16, sec = (s >> 6) % 4; if (i === 0 || (sec && i === 10)) A.kick(t, 0.75); if (sec > 1 && i === 8) A.hat(t, 0.28, 'whiz', 0.5); if (i % 4 === 0) A.note(mt(b[0] - 12), t, 0.55, 'sawtooth', 0.3, 260, 3); if (s % 32 === 0) for (const n of [b[0], b[1], b[2]]) A.note(mt(n - 12), t, 5.4, 'sawtooth', 0.085, 620, 0.7, 1); if (sec > 0 && (i === 6 || i === 14)) A.note(mt(b[1 + ((s >> 4) % 3)]), t, 0.9, 'triangle', 0.13, 900, 1) } },
  beat: { bpm: () => 126, play(A, s, t) { const i = s % 16, b = CH[(s >> 4) % 4]; if (i % 4 === 0) A.kick(t); if (i % 8 === 4) A.hat(t, 0.6, 'whiz', 0.9); if (i % 4 === 2) A.hat(t, 0.3); A.note(mt(b[0] - 12 + (i % 4 === 3 ? 12 : 0)), t, 0.12, 'sawtooth', i % 4 ? 0.3 : 0.1, 900, 6); if ([0, 3, 6, 10, 12].includes(i)) A.note(mt(b[1 + (i % 3)] + 12), t, 0.2, 'square', 0.13, 3200, 3) } },
  hopak: { bpm: () => 148, play(A, s, t) { const i = s % 4, n = HOP[(s >> 1) % 32], bs = [45, 40, 45, 40, 38, 45, 40, 45][(s >> 3) % 8]; if (i === 0) { A.kick(t, 0.55); A.note(mt(bs), t, 0.18, 'triangle', 0.34) } if (i === 2) { for (const k of [57, 60, 64]) A.note(mt(k), t, 0.09, 'sawtooth', 0.09, 1800); A.hat(t, 0.24, 'whiz', 1.4) } if (n && s % 2 === 0) { A.note(mt(n), t, 0.17, 'sawtooth', 0.3, 3800, 2); A.note(mt(n + 12), t, 0.1, 'square', 0.08, 4000) } } },
  sirtaki: { bpm: (s) => Math.min(168, 92 + s * 0.42), play(A, s, t) { const n = SIR[s % 32], i = s % 8; if (n) { A.note(mt(n + 12), t, 0.22, 'sawtooth', 0.3, 4200, 3); A.note(mt(n + 12.06), t + 0.006, 0.2, 'triangle', 0.24) } if (i === 0) { A.note(mt([43, 41, 39, 38][(s >> 3) % 4]), t, 0.3, 'triangle', 0.4); A.kick(t, 0.4) } if (i === 4 || i === 6) for (const k of [55, 58, 62]) A.note(mt(k), t, 0.1, 'sawtooth', 0.08, 2000) } },
}
export const DANCE = { hopak: 'hopak', sirtaki: 'sirtaki', robot: 'beat', spin: 'beat', shuffle: 'beat', cheer: 'beat', flip: 'beat' }
