// Боевой интерфейс: холст для меток и прицела, HTML для цифр.
import { isActive } from '../sim/assault.js'
import { recent } from '../sim/range.js'
import { CLASSES, SHIELD_HP } from '../sim/classes.js'
import { clamp, damp, lerp, sat, wrap, TAU } from '../core/math.js'
import { GRENADES, WEAPONS } from '../sim/weapons.js'
import { EMOTE_LIST } from '../gfx/anim.js'

export const LIME = '#c6ff3d', VIO = '#a08bff', INK = '#f6f3ea', WARN = '#ff5a3c'
export const XH = [INK, LIME, '#4ff0ff', '#ff5ad1', '#ffd23d']
const COL = [LIME, VIO], F1 = '"Unbounded Variable",Unbounded,"Arial Black",sans-serif', F2 = '"Inter Variable",Inter,system-ui,sans-serif'
const el = (c, p, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; p.appendChild(e); return e }

// Карта сверху: рельеф, поля, дороги, дома
export function drawMap(sim, n = 512) {
  const W = sim.world, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), m = 256, im = x.createImageData(m, m), D = im.data, s = 512 / m
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const X = -256 + (i + 0.5) * s, Z = -256 + (j + 0.5) * s, h = W.height(X, Z), l = clamp(0.62 + (h - W.height(X + 3, Z + 3)) * 0.1 + h * 0.012, 0.25, 1.3), r = W.roadAt(X, Z), w = W.wheatAt(X, Z), o = (j * m + i) * 4
    let R = 92, G = 98, B = 72; if (h < -1.2) { R = 48; G = 78; B = 112 } else { R = lerp(R, 196, w * 0.8); G = lerp(G, 158, w * 0.8); B = lerp(B, 66, w * 0.8); R = lerp(R, 186, r); G = lerp(G, 172, r); B = lerp(B, 146, r) } D[o] = R * l; D[o + 1] = G * l; D[o + 2] = B * l; D[o + 3] = 255
  }
  const t = document.createElement('canvas'); t.width = t.height = m; t.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, n, n)
  const k = n / 512, P = (X) => (X + 256) * k
  for (const b of W.buildings) { x.save(); x.translate(P(b.x), P(b.z)); x.rotate(-b.yaw); x.fillStyle = 'rgba(240,232,214,.82)'; x.fillRect((-b.w / 2) * k, (-b.d / 2) * k, b.w * k, b.d * k); x.restore() }
  x.fillStyle = 'rgba(240,232,214,.5)'; for (const p of W.panels) if (['container', 'silo'].includes(p.type)) { x.save(); x.translate(P(p.x), P(p.z)); x.rotate(-p.yaw); const w = p.type === 'silo' ? 5 : 2.4, d = p.type === 'silo' ? 5 : 6; x.fillRect((-w / 2) * k, (-d / 2) * k, w * k, d * k); x.restore() }
  return c
}

export class Hud {
  constructor(app) {
    this.app = app; const r = this.root = el('nf-hud', app.root)
    this.cv = document.createElement('canvas'); this.cv.className = 'nf-hc'; r.appendChild(this.cv); this.x = this.cv.getContext('2d'); this.sc = el('nf-scope', r, '<i></i>')
    this.top = el('nf-top', r, `<b class="t0"></b><i class="b0"><u></u></i><span class="fl">${'ABCDE'.split('').map((l) => `<em data-f="${l}"><s></s><q>${l}</q></em>`).join('')}</span><i class="b1"><u></u></i><b class="t1"></b>`)
    this.wv = el('nf-wave', r, '')
    this.feed = el('nf-feed', r); this.msg = el('nf-msg', r); this.pops = el('nf-pops', r); this.cap = el('nf-cap', r, '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><circle class="p" cx="32" cy="32" r="28" pathLength="100"/></svg><b></b><span></span>')
    this.hp = el('nf-hp', r, '<div class="st"></div><b></b><i><u></u><s></s></i>'); this.am = el('nf-am', r, '<div class="sl"></div><div class="nm"></div><div class="cn"><b></b><span></span></div><div class="nd"></div>'); this.ab = el('nf-ab', r, '<kbd>Z</kbd><span></span><em></em><i><u></u></i>'); this.dr = el('nf-drone', r, '<p></p>'); this.pr = el('nf-pr', r); this.str = el('nf-str', r); this.vh = el('nf-vh', r); this.wh = el('nf-wh', r); this.hint = el('nf-hint', r)
    this.hits = []; this.dmgN = []; this.arcs = []; this.hitT = 0; this.killT = 0; this.spread = 10; this.hpShow = 100; this.cache = {}; this.wheelOn = false; this.wx = this.wy = 0; this.map = null; this.big = false; this.pt = 0
  }
  destroy() { this.root.remove() }
  reset(sim) { this.map = drawMap(sim); this.feed.innerHTML = this.pops.innerHTML = this.msg.innerHTML = ''; this.hits = []; this.dmgN = []; this.arcs = []; this.cache = {}; this.hitT = this.killT = 0; this.big = false; this.wheel(false); this.capA = 0 }
  show(v) { this.root.classList.toggle('on', v) }
  resize(w, h) { this.w = w; this.h = h; const d = this.d = Math.min(this.app.touch ? 1.5 : 2, devicePixelRatio || 1); this.cv.width = w * d; this.cv.height = h * d; this.s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35); this.app.root.style.setProperty('--mm', Math.round(162 * this.s) + 'px') }
  // пишет в HTML только при изменении
  set(k, v, fn) { if (this.cache[k] !== v) { this.cache[k] = v; fn(v) } }

  // ---------- события ----------
  events(list) {
    const S = this.app.sim, P = S.player, t = this.app.t; if (!P) return
    for (const e of list) switch (e.type) {
      case 'hurt': if (e.by === P && e.a !== P) { if (!e.quiet) { this.hitT = 1; this.hitHead = e.head } this.number(e.a, e.dmg, e.head) } else if (e.a === P && e.by && e.by !== P) this.arc(e.by); break
      case 'vhurt': if (e.by === P) { this.hitT = 0.8; this.hitHead = false } else if (e.v.driver === P && e.by) this.arc(e.by); break
      case 'kill': this.killLine(e); if (e.by === P && e.a !== P) { this.killT = 1; this.killHead = e.head; this.pop(e.how === 'back' ? t('backstab') : t('kill') + (e.head ? ' · ' + t('headshot') : ''), 100 + (e.head ? 25 : 0), true); if (P.streak > 1) this.set('stk', P.streak, () => {}) } break
      case 'vkill': if (e.by === P) this.pop(t('vkill'), 150, true); break
      case 'tail': if (e.v.driver === P) this.say(t('tailHit'), '', WARN, 2.4); else if (e.by === P) this.pop(t('tailGot'), 60, true); break
      case 'stunt': if (e.a === P) this.pop(t('stunt'), e.n); break
      case 'capture': if (e.a === P) this.pop(t('capBonus'), 200); break
      case 'shieldBreak': if (e.a === P) this.say(t('broken'), '', WARN, 2); break; case 'deny': if (e.a === P) this.say(t('deny'), '', WARN, 1.5); break
      case 'reward': if (e.a === P) this.say(t('streak', e.n), t('ready', t('rw_' + e.kind)), LIME, 3); break
      case 'sector': this.say(t('sectorTaken', e.flags.map((f) => f.id).join(', ')), t('reinf', e.bonus), LIME, 4); break
      case 'wave': this.say(t('waveN', e.n), '', WARN, 2.5); break
      case 'waveClear': this.say(t('waveClear'), t('waveRest'), LIME, 4); break
      case 'airdrop': this.say(t(e.kind === 'tank' ? 'dropTank' : 'dropArms'), t('dropSub'), LIME, 4); break
      case 'supertank': this.say(t('tankDown'), t('tankSub'), LIME, 3.5); break
      case 'loot': if (e.a === P) this.say(t('looted', WEAPONS[e.id].name), '', LIME, 3); break
      case 'zone': this.say(t('zoneNow'), '', WARN, 2.5); break
      case 'raid': this.say(t('raid'), t('raidSub'), WARN, 3.5); break
      case 'storm': this.say(t('storm'), t('stormSub'), WARN, 3.5); break
      case 'convoy': this.say(t('convoy'), t('convoySub'), WARN, 4); break
      case 'convoyKill': this.say(t('convoyHit'), '', e.by.team === P.team ? LIME : WARN, 2.4); break
      case 'lastChance': this.say(t('lastChance'), '', WARN, 3); break
      case 'flag': { const own = P.team; if (e.owner >= 0) this.say(t(e.owner === own ? 'taken' : 'lost', e.f.id), '', COL[e.owner], 2.2); else if (e.was >= 0) this.say(t(e.was === own ? 'losing' : 'neutral', e.f.id), '', e.was === own ? WARN : INK, 1.8) } break
      case 'ammo': if (e.a === P) this.pop(t('resupplied'), 0); break
      case 'strike': if (e.team !== P.team && P.alive && Math.hypot(e.x - P.x, e.z - P.z) < 26) this.say(t('rw_' + e.kind), t('incoming'), WARN, 2.4); break
      case 'dry': if (e.a === P && !S.wep(P).res) this.say(t('noAmmo'), '', WARN, 1.6); break
    }
  }
  number(a, d, head) { let n = this.dmgN.find((q) => q.a === a && q.t < 0.35); if (n) { n.v += d; n.t = 0; n.head ||= head } else this.dmgN.push(n = { a, v: d, t: 0, head, ox: (Math.random() - 0.5) * 24 }); n.x = a.x; n.y = a.y + 1.95; n.z = a.z }
  arc(by) { const o = this.arcs.find((q) => q.by === by); if (o) o.t = 1; else this.arcs.push({ by, t: 1 }) }
  pop(s, n, big) { const e = el('p' + (big ? ' k' : ''), this.pops, `${n ? `<b>+${n}</b>` : ''}<span>${s}</span>`); while (this.pops.children.length > 4) this.pops.firstChild.remove(); setTimeout(() => e.classList.add('x'), 1500); setTimeout(() => e.remove(), 1900) }
  say(a, b, c, s) { this.msg.innerHTML = ''; const e = el('m', this.msg, `<b>${a}</b>${b ? `<span>${b}</span>` : ''}`); e.style.color = c; clearTimeout(this.mt); this.mt = setTimeout(() => { e.classList.add('x'); setTimeout(() => e.remove(), 350) }, s * 1000) }
  killLine({ a, by, how, head }) {
    const P = this.app.sim.player, t = this.app.t, me = a === P || by === P, nm = (o) => (o === P ? t('you') : esc(o.name)), ic = this.app.icons[how] || this.app.icons['n_' + how]
    const e = el('k' + (me ? ' me' : ''), this.feed, `${by && by !== a ? `<b class="c${by.team}">${nm(by)}</b>` : ''}<i>${ic ? `<img src="${ic}" alt="${t.how(how)}">` : t.how(how)}${head ? '<u></u>' : ''}</i><b class="c${a.team}">${nm(a)}</b>`)
    while (this.feed.children.length > (this.app.touch ? 3 : 6)) this.feed.firstChild.remove(); setTimeout(() => e.classList.add('x'), 5200); setTimeout(() => e.remove(), 5600)
  }

  // ---------- колесо жестов ----------
  wheel(d) {
    if (d === this.wheelOn) return; const p = this.app.sim && this.app.sim.player
    if (d) { if (!p || !p.alive || p.mode !== 'foot') return; this.wheelOn = true; this.wx = this.wy = 0; this.sel = -1; const t = this.app.t, n = EMOTE_LIST.length; this.wh.innerHTML = EMOTE_LIST.map((e, i) => { const a = (i / n) * TAU - Math.PI / 2; return `<button data-e="${i}" style="left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 38}%">${t.em(e)}</button>` }).join('') + `<b></b>`; this.wh.classList.add('on') } else { this.wheelOn = false; this.wh.classList.remove('on'); if (this.sel >= 0) this.app.emote(EMOTE_LIST[this.sel]); this.sel = -1 }
  }
  wheelMove(x, y) { if (!this.wheelOn) return false; this.wx = clamp(this.wx + x, -120, 120); this.wy = clamp(this.wy + y, -120, 120); if (Math.hypot(this.wx, this.wy) > 26) { const n = EMOTE_LIST.length, i = Math.round(((Math.atan2(this.wy, this.wx) + Math.PI / 2) / TAU) * n + n) % n; if (i !== this.sel) { this.sel = i; this.wh.querySelectorAll('button').forEach((b, k) => b.classList.toggle('s', k === i)); this.wh.querySelector('b').textContent = this.app.t.em(EMOTE_LIST[i]) } } return true }
  wheelAt(x, y) { this.wx = this.wy = 0; if (Math.hypot(x, y) > this.wh.offsetWidth * 0.62) { this.sel = -1; this.wh.querySelectorAll('button').forEach((b) => b.classList.remove('s')); this.wh.querySelector('b').textContent = '' } else this.wheelMove(x, y) } // палец прямо на круге; мимо круга значит отмена
  bigMap() { this.big = !this.big }

  // ---------- кадр ----------
  frame(dt) {
    const A = this.app, S = A.sim, V = A.view, P = S.player, x = this.x, d = this.d, t = A.t; if (!P) return
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, this.w, this.h)
    this.numbers(S, P, t, dt)
    if (P.alive) this.markers(S, V, P, x); else this.arcs.length = 0
    this.damage(V, x, dt, P); if (P.alive && !this.big) { this.crosshair(S, V, P, x, dt); this.minimap(S, P, x); if (this.app.cfg.compass) this.compass(S, V, P, x) } if (this.big && P.alive) this.mapBig(S, P, x)
    this.hints(S, P, t)
  }
  ability(P, t) {
    const C = CLASSES[P.cls], show = P.alive && P.mode === 'foot'
    let k = 1, n = '', live = false
    if (P.cls === 'blade') { n = P.charges + ' / 2'; k = P.charges >= 2 ? 1 : P.chargeT / C.cd; live = P.charges > 0 } else if (P.cls === 'shield') { k = P.cd > 0 ? 1 - P.cd / 14 : P.shieldHp / SHIELD_HP; live = P.shield; n = P.cd > 0 ? Math.ceil(P.cd) + '' : '' } else if (P.drone) { k = 1 - P.drone.t / P.drone.life; live = true } else if (P.boost > 0) { k = P.boost / 7; live = true } else if (P.cd > 0) { k = 1 - P.cd / C.cd; n = Math.ceil(P.cd) + '' }
    this.set('ab', show ? P.cls + t.lang : '', (v) => { this.ab.classList.toggle('on', !!v); this.ab.querySelector('span').textContent = t('ab_' + P.cls) })
    this.set('abkey', this.app.keyLabel('ability'), (v) => { this.ab.querySelector('kbd').textContent = v })
    this.set('abk', Math.round(k * 50) + '|' + n + live, () => { this.ab.querySelector('u').style.transform = `scaleX(${clamp(k, 0, 1).toFixed(2)})`; this.ab.querySelector('em').textContent = n; this.ab.classList.toggle('live', live); this.ab.classList.toggle('wait', !live && k < 1) })
    this.set('dr', P.drone ? t.lang : '', (v) => { this.dr.classList.toggle('on', !!v); this.dr.firstChild.textContent = t(this.app.touch ? 'droneTouch' : 'droneOn') })
  }
  numbers(S, P, t, dt) {
    this.ability(P, t)
    const A = this.app, Q = (s, r = this.root) => r.querySelector(s), as = S.mode === 'assault'
    const waves = S.mode === 'waves', range = S.mode === 'range', royale = S.mode === 'royale'
    this.top.classList.toggle('royale', royale)
    this.top.classList.toggle('off', range)
    if (range) {
      const h = S.rs, sum = Math.round(recent(S))
      this.set('wv', 'r' + (h ? h.n + ':' + Math.round(h.dmg) : '') + ':' + sum + t.lang, () => { this.wv.style.display = 'flex'; this.wv.innerHTML = `<b>${t('range')}</b><span>${h ? t('rsHit', Math.round(h.dmg), Math.round(h.d)) + (h.head ? ' ' + t('rsHead') : '') : t('rsNone')}</span><span>${t('rsSum', sum)}</span>` })
    } else if (royale) {
      const z = S.zone, sec = Math.ceil(Math.max(0, z.t)), out = P.alive && Math.hypot(P.x - z.x, P.z - z.z) > z.r
      this.set('wv', 'z' + z.shrink + ':' + z.phase + ':' + (isFinite(sec) ? sec : '') + out + t.lang, () => { this.wv.style.display = 'flex'; this.wv.innerHTML = `<b>${!isFinite(z.t) ? t('zoneLast') : z.shrink ? t('zoneNow') : t('zoneNext', sec)}</b>${out ? `<span class="warn">${t('zoneOut')}</span>` : ''}` })
    } else
    // в выживании вместо сил сторон: волна, враги и жизни
    this.set('wv', waves ? S.wave + ':' + S.left + ':' + S.lives + ':' + Math.ceil(Math.max(0, S.waveT)) + t.lang : '', (v) => { this.wv.style.display = v ? 'flex' : 'none'; if (v) this.wv.innerHTML = `<b>${S.waveT > 0 ? t('nextWave', S.wave + 1, Math.ceil(S.waveT)) : t('waveN', S.wave)}</b>${S.waveT > 0 ? '' : `<span>${t('foes', S.left)}</span>`}<span>${t('lives', Math.max(0, S.lives))}</span>` })
    this.top.classList.toggle('solo', waves)
    for (const i of [0, 1]) { this.set('t' + i, i && as ? '∞' : Math.ceil(S.tickets[i]), (v) => { Q('.t' + i, this.top).textContent = v; Q('.b' + i + ' u', this.top).style.transform = `scaleX(${v === '∞' ? 1 : sat(v / S.max[i])})` }) }
    for (const f of S.flags) this.set('f' + f.i, f.owner + ':' + Math.round(f.p * 20) + (f.contested ? 'c' : '') + (isActive(S, f) ? '' : 'x'), () => { const e = this.top.querySelectorAll('em')[f.i]; e.className = (f.owner < 0 ? 'n' : 'o' + f.owner) + (f.contested ? ' c' : '') + (isActive(S, f) ? '' : ' x'); e.parentNode.classList.toggle('as', as); const s = e.firstChild; s.style.transform = `scaleY(${Math.abs(f.p)})`; s.style.background = f.p >= 0 ? LIME : VIO })
    const hp = Math.max(0, Math.ceil(P.hp)); this.hpShow = P.hp < this.hpShow ? damp(this.hpShow, P.hp, 4, dt) : P.hp
    this.set('hp', hp, (v) => { Q('b', this.hp).textContent = v; Q('u', this.hp).style.transform = `scaleX(${v / 100})`; this.hp.classList.toggle('low', v < 35) }); this.set('hps', Math.round(this.hpShow), (v) => { Q('s', this.hp).style.transform = `scaleX(${v / 100})` })
    this.set('st', P.mode !== 'foot' ? P.mode : P.slide > 0 ? 'slide' : P.crouch ? 'crouch' : P.sneak ? 'sneak' : P.sprint ? 'sprint' : 'stand', (v) => { this.hp.dataset.st = v })
    const veh = P.mode === 'veh' ? P.veh : null; this.set('veh', veh ? veh.kind : '', (v) => { this.root.classList.toggle('inv', !!v) })
    if (veh) { const v = veh, sp = Math.round(Math.hypot(v.vx, v.vz) * 3.6); this.set('vh', `${v.kind}${Math.round(v.hp / 8)}|${sp}|${v.d.air ? Math.round(v.y - S.world.height(v.x, v.z)) : ''}|${v.salvo}|${t.lang}`, () => { this.vh.innerHTML = `<b>${t(v.kind)}</b><i><u style="transform:scaleX(${sat(v.hp / v.d.hp)})"></u></i><span><q>${sp}</q> ${t('kmh')}</span>${v.d.air ? `<span><q>${Math.max(0, Math.round(v.y - S.world.height(v.x, v.z)))}</q> ${t('mt')}</span><span class="ro">${'<s></s>'.repeat(v.salvo)}</span>` : ''}` }) } else if (P.w.length) {
      const g = P.w[P.cur], w = g.d; this.set('wn', w.id + t.lang + !!A.icons[w.id], () => { Q('.nm', this.am).innerHTML = `${A.icons[w.id] ? `<img src="${A.icons[w.id]}" alt="">` : ''}<span>${t.w(w.id)}</span>` })
      this.set('mag', w.mag ? g.mag : -1, (v) => { Q('.cn b', this.am).textContent = v < 0 ? '' : v; this.am.classList.toggle('lo', v >= 0 && v <= w.mag * 0.25 && w.mag > 1 || v === 0) }); this.set('res', w.mag ? g.res : -1, (v) => { Q('.cn span', this.am).textContent = v < 0 ? '∞' : v })
      this.set('nd', P.nk + P.nade[P.nk] + t.lang + !!A.icons['n_' + P.nk], () => { const L = Object.keys(P.nade).filter((k) => P.nade[k] > 0 || k === P.nk); Q('.nd', this.am).innerHTML = L.map((k) => `<span class="${k === P.nk ? 's' : ''}">${A.icons['n_' + k] ? `<img src="${A.icons['n_' + k]}" alt="">` : ''}<b>${P.nade[k]}</b></span>`).join('') + `<em>${t.g(P.nk)}</em>` })
      this.set('sl', P.cur, (v) => { Q('.sl', this.am).innerHTML = P.w.map((q, i) => `<i class="${i === v ? 's' : ''}">${i + 1}</i>`).join('') })
    }
    this.set('str', P.rewards.length ? A.nextStrike() + P.rewards.length + t.lang : '', (v) => { this.str.classList.toggle('on', !!v); if (v) this.str.innerHTML = `${A.touch ? '' : `<kbd>${A.keyLabel('strike')}</kbd>`}<span>${t('rw_' + A.nextStrike())}</span>${P.rewards.length > 1 ? `<b>+${P.rewards.length - 1}</b>` : ''}` })
    this.sc.style.opacity = V0(A.view.scope); this.sc.style.display = A.view.scope > 0.01 ? 'block' : 'none'
    // точка захвата под ногами
    let F = null; if (P.alive && P.mode !== 'drop') for (const f of S.flags) if (isActive(S, f) && (f.x - P.x) ** 2 + (f.z - P.z) ** 2 < f.r * f.r) F = f
    this.set('capon', F ? F.id : '', (v) => { this.cap.classList.toggle('on', !!v); if (v) Q('b', this.cap).textContent = v })
    if (F) { const mine = P.team ? -F.p : F.p, st = F.contested ? 'contested' : F.owner === P.team && mine > 0.98 ? 'defended' : 'capturing'; this.set('capst', F.id + st + t.lang, () => { Q('span', this.cap).textContent = t('pt_' + F.id) + ': ' + t(st).toLowerCase() }); this.set('capp', Math.round(Math.abs(F.p) * 100) + (F.p > 0 ? 'a' : 'b') + st, () => { const c = Q('.p', this.cap); c.style.strokeDasharray = `${Math.abs(F.p) * 100} 100`; c.style.stroke = F.p >= 0 ? LIME : VIO; this.cap.classList.toggle('c', st === 'contested') }) }
    // подсказка действия
    this.pt -= dt; if (this.pt <= 0) { this.pt = 0.12; let u = A.useInfo(); A.touchUse(u); if (u && u.quiet) u = null; this.set('pr', u ? u.text + (u.icon || '') : '', (v) => { this.pr.classList.toggle('on', !!v); if (u) this.pr.innerHTML = `${A.touch ? '' : `<kbd>${u.key || A.keyLabel('use')}</kbd>`}${u.icon ? `<img src="${u.icon}" alt="">` : ''}<span>${u.text}</span>` }) }
  }
  hints(S, P, t) { // короткие подсказки в первый бой
    const A = this.app; let s = ''; if (P.drone) s = ''; else if (P.alive && P.mode === 'drop' && P.first && !P.chute) s = t(this.app.touch ? 'hintDropT' : 'hintDrop'); else if (P.alive && P.mode === 'foot' && S.time - S.t0 < 60 && S.time - P.landT > 1 && S.time - P.lastHurt > 4 && S.time - P.shotT > 4 && !P.caps && !S.flags.some((f) => (f.x - P.x) ** 2 + (f.z - P.z) ** 2 < f.r * f.r)) { let b = null, bd = 1e9; for (const f of S.flags) if (f.owner !== P.team && isActive(S, f)) { const q = Math.hypot(f.x - P.x, f.z - P.z); if (q < bd) { bd = q; b = f } } if (b) s = t('hintGo', b.id) } else if (P.alive && P.mode === 'veh' && P.veh.kind === 'heli' && !A.touch && S.time - A.vehT < 9) s = `${t('kHeli')}: ${t('space')}, C`; this.set('hint', s, (v) => { this.hint.textContent = v; this.hint.classList.toggle('on', !!v) })
  }
  txt(s, X, Y, c, size, w = 600, f = F2, al = 'center') { const x = this.x; x.font = `${w} ${size}px ${f}`; x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = 'rgba(8,8,12,.55)'; x.lineJoin = 'round'; x.strokeText(s, X, Y); x.fillStyle = c; x.fillText(s, X, Y) }
  markers(S, V, P, x) {
    const o = OUT, s = this.s, cx = this.w / 2, cy = this.h / 2, scoped = V.scope > 0.5
    if (!scoped) for (const f of S.flags) { // точки видны сквозь всё, у края экрана прижимаются
      if (!isActive(S, f)) continue; V.project(f.x, f.y + 6.5, f.z, o); const D = Math.hypot(f.x - P.x, f.z - P.z); if (D < f.r) continue; let X = o.x, Y = o.y; const m = 46 * s; if (o.behind) { X = this.w - X; Y = this.h } if (o.behind || X < m || X > this.w - m || Y < m * 1.9 || Y > this.h - m) { const dx = X - cx, dy = (o.behind ? Math.abs(Y - cy) + 60 : Y - cy), k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (dy > 0 ? cy - m * 2.4 : cy - m * 1.9) / Math.max(1, Math.abs(dy))); if (o.behind || k < 1) { X = cx + dx * k; Y = cy + dy * k } }
      const c = f.owner < 0 ? INK : COL[f.owner], r = 13 * s, near = Math.hypot(X - cx, Y - cy) < 90 * s; x.globalAlpha = near ? 0.4 : 0.95; x.beginPath(); x.moveTo(X, Y - r * 1.25); x.lineTo(X + r * 1.25, Y); x.lineTo(X, Y + r * 1.25); x.lineTo(X - r * 1.25, Y); x.closePath(); x.fillStyle = f.owner < 0 ? 'rgba(10,10,14,.6)' : c; x.fill(); x.strokeStyle = c; x.lineWidth = 1.6; x.stroke(); if (f.contested && (S.time * 3) % 1 < 0.5) { x.strokeStyle = WARN; x.lineWidth = 3; x.stroke() }
      x.font = `800 ${11.5 * s}px ${F1}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = f.owner < 0 ? INK : '#0b0b10'; x.fillText(f.id, X, Y + 0.5); if (!near) this.txt(Math.round(D) + '', X, Y + r * 2, INK, 10.5 * s, 600); x.globalAlpha = 1 }
    // тир: сколько метров до каждой мишени
    if (!scoped && S.mode === 'range') for (const a of S.actors) {
      if (!a.dummy || !a.alive) continue
      V.project(a.x, a.y + 2.25, a.z, o); if (!o.behind) this.txt(this.app.t('mtr', Math.round(Math.hypot(a.x - P.x, a.z - P.z))), o.x, o.y, INK, 11 * s, 700)
    }
    // отряд: уголки над своими и ромб в точке приказа
    const sq = S.squad
    if (!scoped && sq) {
      x.fillStyle = '#c8ff3d'
      for (const a of sq.list) { if (!a.alive) continue; V.project(a.x, a.y + 2.35, a.z, o); if (o.behind) continue; const r = 6 * s; x.beginPath(); x.moveTo(o.x - r, o.y - r); x.lineTo(o.x, o.y); x.lineTo(o.x + r, o.y - r); x.lineTo(o.x, o.y - r * 0.35); x.closePath(); x.fill() }
      if (sq.type !== 'follow') { V.project(sq.x, S.world.height(sq.x, sq.z) + 2.5, sq.z, o); if (!o.behind) this.txt(this.app.t('sq_' + sq.type), o.x, o.y, '#c8ff3d', 11 * s, 800) }
    }
    // аирдроп: ромб с расстоянием
    const SV = S.veh.super
    if (!scoped) for (const c of SV.alive && !SV.driver ? [...S.crates, SV] : S.crates) {
      V.project(c.x, c.y + 2.5, c.z, o); const D = Math.hypot(c.x - P.x, c.z - P.z); if (o.behind || D < 6 || o.x < 0 || o.x > this.w) continue
      const r = 9 * s; x.globalAlpha = 0.95; x.strokeStyle = '#ffb619'; x.lineWidth = 2 * s; x.beginPath(); x.moveTo(o.x, o.y - r); x.lineTo(o.x + r, o.y); x.lineTo(o.x, o.y + r); x.lineTo(o.x - r, o.y); x.closePath(); x.stroke(); x.font = `800 ${10 * s}px ${F1}`; x.textAlign = 'center'; this.txt(Math.round(D) + '', o.x, o.y + r + 9 * s, '#ffb619')
    }
    x.globalAlpha = 1
    const L = V.look
    // дроны и турели: вражеские отмечены красным
    for (const g of S.gadgets) {
      if (g === P.drone) continue
      const foe = g.team !== P.team, D = Math.hypot(g.x - P.x, g.z - P.z)
      if (D > (foe ? 70 : 40)) continue
      V.project(g.x, g.y + (g.kind === 'turret' ? 1.7 : 0.6), g.z, o); if (o.behind) continue
      x.globalAlpha = 0.9; x.fillStyle = foe ? WARN : LIME; x.beginPath(); x.moveTo(o.x, o.y - 6 * s); x.lineTo(o.x + 6 * s, o.y); x.lineTo(o.x, o.y + 6 * s); x.lineTo(o.x - 6 * s, o.y); x.closePath(); x.fill(); x.globalAlpha = 1
    }
    for (const a of S.actors) {
      if (!a.alive || a === P || a.mode === 'veh') continue; const D = Math.hypot(a.x - P.x, a.y - P.y, a.z - P.z), foe = a.team !== P.team
      if (foe ? !(a === L.foe && D < 130) && !(a.spotted > 0 && D < 110 && a.mode === 'foot') : D > 60) continue
      V.project(a.x, a.y + (a.mode === 'drop' ? 2.6 : S.heightOf(a) + 0.42), a.z, o); if (o.behind || o.x < -20 || o.x > this.w + 20) continue
      if (!foe) { x.globalAlpha = clamp(1.15 - D / 60, 0.25, 0.9); x.fillStyle = LIME; x.beginPath(); x.moveTo(o.x - 4 * s, o.y - 3 * s); x.lineTo(o.x + 4 * s, o.y - 3 * s); x.lineTo(o.x, o.y + 3 * s); x.fill(); if (D < 22) this.txt(a.name, o.x, o.y - 12 * s, INK, 10.5 * s, 500); x.globalAlpha = 1 } else if (a === L.foe) { this.txt(a.name, o.x, o.y - 14 * s, VIO, 11.5 * s, 600); const w = 44 * s; x.fillStyle = 'rgba(8,8,12,.6)'; x.fillRect(o.x - w / 2, o.y - 5 * s, w, 3.5 * s); x.fillStyle = VIO; x.fillRect(o.x - w / 2, o.y - 5 * s, (w * a.hp) / 100, 3.5 * s) } else if (!scoped) { x.globalAlpha = Math.min(0.9, a.spotted); x.fillStyle = VIO; x.beginPath(); x.moveTo(o.x - 4.5 * s, o.y - 4 * s); x.lineTo(o.x + 4.5 * s, o.y - 4 * s); x.lineTo(o.x, o.y + 3.5 * s); x.fill(); x.globalAlpha = 1 }
    }
    for (const v of S.veh.list) if (v.alive && (v.driver ? v.team !== P.team : v.team === P.team) && v.driver !== P && P.mode !== 'drop') { const D = Math.hypot(v.x - P.x, v.z - P.z); if (D > (v.driver ? 140 : 45) || D < 6 || scoped) continue; V.project(v.x, v.y + (v.kind === 'heli' ? 4 : v.kind === 'nest' || v.kind === 'moto' ? 2.4 : 3.4), v.z, o); if (o.behind) continue; const c = COL[v.team]; x.globalAlpha = 0.85; vicon(x, v.kind, o.x, o.y, 9 * s, c); if (v.driver) { const w = 34 * s; x.fillStyle = 'rgba(8,8,12,.6)'; x.fillRect(o.x - w / 2, o.y + 12 * s, w, 3 * s); x.fillStyle = c; x.fillRect(o.x - w / 2, o.y + 12 * s, (w * v.hp) / v.d.hp, 3 * s) } x.globalAlpha = 1 }
    // граната рядом
    for (const g of S.nades) if (g.team !== P.team && Math.hypot(g.x - P.x, g.z - P.z) < 8) { V.project(g.x, g.y + 0.5, g.z, o); if (!o.behind) this.txt('!', o.x, o.y, WARN, 24 * s, 800, F1) }
  }
  damage(V, x, dt, P) {
    for (let i = this.dmgN.length - 1; i >= 0; i--) { const n = this.dmgN[i]; n.t += dt; if (n.t > 0.9) { this.dmgN.splice(i, 1); continue } V.project(n.x, n.y + n.t * 0.7, n.z, OUT); if (OUT.behind) continue; const u = n.t < 0.1 ? 1.5 - n.t * 5 : 1; x.globalAlpha = Math.min(1, (0.9 - n.t) * 3); this.txt(Math.max(1, Math.round(n.v)) + '', OUT.x + n.ox * this.s, OUT.y, n.head ? '#ffd23d' : INK, (n.head ? 19 : 15) * this.s * u, 800, F1); x.globalAlpha = 1 }
    const cx = this.w / 2, cy = this.h / 2, R = 96 * this.s
    for (let i = this.arcs.length - 1; i >= 0; i--) { const a = this.arcs[i]; a.t -= dt * 0.7; if (a.t <= 0) { this.arcs.splice(i, 1); continue } const an = -wrap(Math.atan2(-(a.by.x - P.x), -(a.by.z - P.z)) - P.yaw) - Math.PI / 2; x.strokeStyle = `rgba(255,74,48,${Math.min(0.9, a.t * 1.4)})`; x.lineWidth = 6 * this.s; x.beginPath(); x.arc(cx, cy, R, an - 0.24, an + 0.24); x.stroke() }
  }
  crosshair(S, V, P, x, dt) {
    const cx = this.w / 2, cy = this.h / 2, s = this.s, foe = V.look.foe && V.look.foe.team !== P.team, c = foe ? '#ff6a4d' : XH[this.app.cfg.xh] || INK
    this.hitT = Math.max(0, this.hitT - dt * 5.5); this.killT = Math.max(0, this.killT - dt * 2.6)
    if (P.mode === 'drop' && !P.chute) return
    if (V.scope < 0.5 && !P.emote) {
      const w = P.mode === 'veh' ? null : S.wep(P).d; x.lineCap = 'round'
      if (P.mode === 'veh') { const v = P.veh; x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 15 * s, 0, TAU); x.stroke(); x.fillStyle = c; x.fillRect(cx - 1.5, cy - 1.5, 3, 3); if (v.kind === 'plane') { const D = 120, cp = Math.cos(v.pitch); V.project(v.x - Math.sin(v.yaw) * cp * D, v.y + 1.1 + Math.sin(v.pitch) * D, v.z - Math.cos(v.yaw) * cp * D, OUT); if (!OUT.behind) { x.strokeStyle = LIME; x.beginPath(); x.moveTo(OUT.x - 12 * s, OUT.y); x.lineTo(OUT.x - 4 * s, OUT.y); x.moveTo(OUT.x + 4 * s, OUT.y); x.lineTo(OUT.x + 12 * s, OUT.y); x.moveTo(OUT.x, OUT.y - 8 * s); x.lineTo(OUT.x, OUT.y - 3 * s); x.stroke(); x.beginPath(); x.arc(OUT.x, OUT.y, 4 * s, 0, TAU); x.stroke() } } else if (v.kind === 'tank') { // куда реально смотрит ствол
        const ta = v.yaw + v.ty, D = Math.min(120, V.look.d); V.project(v.x - Math.sin(ta) * Math.cos(v.tp) * D, v.y + v.d.gunY + Math.sin(v.tp) * D, v.z - Math.cos(ta) * Math.cos(v.tp) * D, OUT); if (!OUT.behind) { x.beginPath(); x.arc(OUT.x, OUT.y, 5 * s, 0, TAU); x.strokeStyle = LIME; x.stroke() } const u = 1 - sat(v.fireT / 2.5); if (u < 1) { x.strokeStyle = LIME; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 21 * s, -Math.PI / 2, -Math.PI / 2 + TAU * u); x.stroke() } } } else if (w.kind === 'melee') { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, 2.4 * s, 0, TAU); x.fill() } else {
        const px = Math.tan((S.spreadOf(P) * Math.PI) / 180) / Math.tan((V.fov * Math.PI) / 360) * (this.h / 2); this.spread = damp(this.spread, clamp(px, 3, 110), 22, dt); const r = this.spread, l = 7 * s
        for (const [lw, st] of [[4.2, 'rgba(8,8,12,.45)'], [2, c]]) { x.strokeStyle = st; x.lineWidth = lw; if (w.cls === 'sg' || w.kind === 'flame') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.arc(cx, cy, Math.max(12, r), a - 0.34, a + 0.34); x.stroke() } } else { x.beginPath(); x.moveTo(cx - r - l, cy); x.lineTo(cx - r, cy); x.moveTo(cx + r, cy); x.lineTo(cx + r + l, cy); x.moveTo(cx, cy + r); x.lineTo(cx, cy + r + l); if (P.ads < 0.5) { x.moveTo(cx, cy - r - l); x.lineTo(cx, cy - r) } x.stroke() } }
        x.fillStyle = c; x.beginPath(); x.arc(cx, cy, 1.5 * s, 0, TAU); x.fill()
        const ring = (u, col) => { x.strokeStyle = 'rgba(8,8,12,.4)'; x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, 25 * s, 0, TAU); x.stroke(); x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 25 * s, -Math.PI / 2, -Math.PI / 2 + TAU * u); x.stroke() }
        if (P.reload > 0) ring(1 - P.reload / P.reloadMax, INK); else if (P.charge > 0) ring(P.charge / w.charge, '#4ff0ff'); else if (P.cook > 0 && P.nk === 'frag') ring(1 - P.cook / GRENADES.frag.fuse, WARN); else if (w.spin && P.spin > 0.02 && P.spin < 1) ring(P.spin, '#ffa62b') }
    }
    if (this.hitT > 0) { const k = this.hitT, r0 = (7 + (1 - k) * 5) * s, r1 = r0 + 8 * s; x.strokeStyle = this.hitHead ? '#ffd23d' : '#fff'; x.globalAlpha = k; x.lineWidth = 2.4; x.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { x.moveTo(cx + a * r0, cy + b * r0); x.lineTo(cx + a * r1, cy + b * r1) } x.stroke(); x.globalAlpha = 1 }
    if (this.killT > 0) { const k = this.killT, r = (17 + (1 - k) * 20) * s; x.strokeStyle = this.killHead ? '#ffd23d' : WARN; x.globalAlpha = k; x.lineWidth = 3; x.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { x.moveTo(cx + a * r, cy + b * r); x.lineTo(cx + a * (r + 9 * s), cy + b * (r + 9 * s)) } x.stroke(); x.globalAlpha = 1 }
  }
  // полоса сверху: куда смотришь, где цели и что сейчас делать
  compass(S, V, P, x) {
    if (S.mode === 'range' || P.mode === 'drop' || V.scope > 0.5) return
    const t = this.app.t, s = this.s, cx = this.w / 2, W = Math.min(this.w * (this.app.touch ? 0.34 : 0.36), 470 * s), y = (this.wv.style.display === 'flex' ? 104 : 80) * Math.max(0.8, s), SPAN = Math.PI * 0.62
    const yaw = V.cp.yaw, at = (b) => { const r = wrap(b - yaw); return [cx - (clamp(r, -SPAN, SPAN) / SPAN) * (W / 2), Math.abs(r) > SPAN] }
    const g = x.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0); g.addColorStop(0, 'rgba(10,11,14,0)'); g.addColorStop(0.18, 'rgba(10,11,14,.5)'); g.addColorStop(0.82, 'rgba(10,11,14,.5)'); g.addColorStop(1, 'rgba(10,11,14,0)')
    x.fillStyle = g; x.fillRect(cx - W / 2, y - 9 * s, W, 18 * s)
    x.strokeStyle = 'rgba(246,243,234,.45)'; x.lineWidth = 1; x.beginPath()
    for (let i = 0; i < 24; i++) { const [X, off] = at((i * TAU) / 24); if (!off && i % 6) { x.moveTo(X, y - (i % 3 ? 2 : 5) * s); x.lineTo(X, y + (i % 3 ? 2 : 5) * s) } }
    x.stroke()
    const dirs = t('dirs').split(',')
    for (let i = 0; i < 4; i++) { const [X, off] = at((-i * TAU) / 4); if (!off) this.txt(dirs[i], X, y, i ? INK : WARN, 11 * s, 800) }
    // что отметить и что сейчас главное
    const marks = [], dist = (o) => Math.hypot(o.x - P.x, o.z - P.z)
    let goal = null, text = ''
    if (S.mode === 'royale') {
      const Z = S.zone, c = { x: isFinite(Z.t) ? Z.nx : Z.x, z: isFinite(Z.t) ? Z.nz : Z.z }, out = Math.hypot(P.x - Z.x, P.z - Z.z) - Z.r, far = dist(c) - (isFinite(Z.t) ? Z.nr : Z.r)
      marks.push({ ...c, label: '○', col: '#5ad1ff' })
      if (out > 0) { goal = c; text = t('goIn', Math.round(out)) } else if (far > 0) { goal = c; text = t('goNext', Math.round(far)) } else text = t('goHunt')
    } else {
      const list = S.flags.filter((f) => isActive(S, f))
      for (const f of list) marks.push({ x: f.x, z: f.z, label: f.id, col: f.owner < 0 ? INK : COL[f.owner], f })
      const need = list.filter((f) => f.owner !== P.team || f.contested).sort((a, b) => dist(a) - dist(b))[0] || list.sort((a, b) => dist(a) - dist(b))[0]
      if (need) { goal = need; const inside = dist(need) < need.r; text = t(S.mode === 'waves' || (need.owner === P.team) ? 'goHold' : inside ? 'goStay' : 'goTake', need.id) + (inside ? '' : ' · ' + t('mtr', Math.round(dist(need)))) }
    }
    for (const c of S.crates) marks.push({ x: c.x, z: c.z, label: '▣', col: '#ffd23d' })
    if (S.squad) marks.push({ x: S.squad.x, z: S.squad.z, label: '◆', col: LIME })
    for (const m of marks) {
      const [X, off] = at(Math.atan2(-(m.x - P.x), -(m.z - P.z))), main = goal && Math.abs(goal.x - m.x) < 0.1 && Math.abs(goal.z - m.z) < 0.1, r = (main ? 9 : 7) * s
      x.globalAlpha = off ? 0.6 : 1; x.beginPath(); x.moveTo(X, y - r); x.lineTo(X + r, y); x.lineTo(X, y + r); x.lineTo(X - r, y); x.closePath(); x.fillStyle = m.col; x.fill()
      if (main) { x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.stroke() }
      x.fillStyle = '#0b0b10'; x.font = `800 ${9.5 * s}px ${F1}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m.label, X, y + 0.5); x.globalAlpha = 1
    }
    x.fillStyle = INK; x.beginPath(); x.moveTo(cx - 4 * s, y - 14 * s); x.lineTo(cx + 4 * s, y - 14 * s); x.lineTo(cx, y - 9 * s); x.fill()
    if (text) this.txt(text, cx, y + 19 * s, INK, 12.5 * s, 700)
  }
  minimap(S, P, x) {
    const s = this.s, T = this.app.touch, R = (T ? 74 : 88) * s, cx = R + (T ? 14 : 24) * s + (this.app.safeL || 0), cy = R + (T ? 12 : 24) * s, z = R / 62, M = this.map, k = M.width / 512
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fillStyle = 'rgba(10,11,14,.72)'; x.fill(); x.clip(); x.translate(cx, cy); x.rotate(P.yaw); x.globalAlpha = 0.86; const V = 62 * 1.45; x.drawImage(M, (P.x - V + 256) * k, (P.z - V + 256) * k, V * 2 * k, V * 2 * k, -V * z, -V * z, V * 2 * z, V * 2 * z); x.globalAlpha = 1
    const c = Math.cos(P.yaw), n = Math.sin(P.yaw); x.restore()
    const pt = (X, Z, clampR) => { let dx = (X - P.x) * z, dz = (Z - P.z) * z; let a = dx * c - dz * n, b = dx * n + dz * c; const l = Math.hypot(a, b), m = R - 9 * s; if (l > m) { if (!clampR) return null; a *= m / l; b *= m / l } return [cx + a, cy + b] }
    if (S.mode === 'royale') { // круг сейчас и тот, куда он сожмётся
      const Z = S.zone, ring = (X, Zz, r, col, w) => { let dx = (X - P.x) * z, dz = (Zz - P.z) * z; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip(); x.beginPath(); x.arc(cx + dx * c - dz * n, cy + dx * n + dz * c, Math.max(0, r * z), 0, TAU); x.strokeStyle = col; x.lineWidth = w; x.stroke(); x.restore() }
      ring(Z.x, Z.z, Z.r, '#5ad1ff', 2.4); if (isFinite(Z.t)) ring(Z.nx, Z.nz, Z.nr, '#fff', 1.2)
    } else
    for (const f of S.flags) { const q = pt(f.x, f.z, true), r = 7.5 * s; x.globalAlpha = isActive(S, f) ? 1 : 0.35; x.fillStyle = f.owner < 0 ? '#2a2b31' : COL[f.owner]; x.beginPath(); x.arc(q[0], q[1], r, 0, TAU); x.fill(); x.strokeStyle = f.contested ? WARN : 'rgba(8,8,12,.7)'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = f.owner < 0 ? INK : '#0b0b10'; x.font = `800 ${7.5 * s}px ${F1}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f.id, q[0], q[1] + 0.5); x.globalAlpha = 1 }
    for (const v of S.veh.list) if (v.alive && v.driver !== P && (v.team === P.team || v.driver)) { const q = pt(v.x, v.z); if (q) vicon(x, v.kind, q[0], q[1], 5.5 * s, v.driver || v.team === P.team ? COL[v.team] : INK) }
    for (const a of S.actors) { if (!a.alive || a === P || a.mode === 'veh') continue; const foe = a.team !== P.team; if (foe && a.spotted <= 0) continue; const q = pt(a.x, a.z); if (!q) continue; x.fillStyle = COL[a.team]; x.globalAlpha = foe ? Math.min(1, a.spotted) : 1; x.beginPath(); x.arc(q[0], q[1], 3 * s, 0, TAU); x.fill(); x.globalAlpha = 1 }
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy - 7 * s); x.lineTo(cx + 4.6 * s, cy + 5 * s); x.lineTo(cx, cy + 2.4 * s); x.lineTo(cx - 4.6 * s, cy + 5 * s); x.fill(); x.strokeStyle = 'rgba(246,243,234,.26)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke()
  }
  mapBig(S, P, x) { const n = Math.min(this.w, this.h) * 0.82, X = (this.w - n) / 2, Y = (this.h - n) / 2; x.fillStyle = 'rgba(7,7,10,.7)'; x.fillRect(0, 0, this.w, this.h); paintMap(x, this.map, S, P, X, Y, n, this.s) }
}
const OUT = { x: 0, y: 0, behind: false }, V0 = (v) => (v > 0.01 ? v.toFixed(2) : 0)
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export function vicon(x, k, X, Y, r, c) { // значки техники
  x.fillStyle = c; x.strokeStyle = 'rgba(8,8,12,.6)'; x.lineWidth = 1; x.beginPath()
  if (k === 'plane') { x.rect(X - r * 0.18, Y - r * 1.1, r * 0.36, r * 2.2); x.rect(X - r * 1.15, Y - r * 0.3, r * 2.3, r * 0.4); x.rect(X - r * 0.55, Y + r * 0.7, r * 1.1, r * 0.3); x.fill() } else if (k === 'nest') { x.arc(X, Y, r * 0.6, 0, TAU); x.rect(X - r * 0.12, Y - r * 1.1, r * 0.24, r); x.fill() } else if (k === 'moto' || k === 'quad') { x.ellipse(X, Y, r * (k === 'moto' ? 0.35 : 0.6), r * 0.85, 0, 0, TAU); x.fill() } else if (k === 'heli') { x.ellipse(X, Y, r * 0.55, r * 0.8, 0, 0, TAU); x.rect(X - r * 0.12, Y + r * 0.6, r * 0.24, r * 0.9); x.fill(); x.fillRect(X - r * 1.2, Y - r * 0.12, r * 2.4, r * 0.24); x.fillRect(X - r * 0.12, Y - r * 1.2, r * 0.24, r * 2.4) } else if (k === 'tank') { x.rect(X - r, Y - r * 0.35, r * 2, r * 0.9); x.rect(X - r * 0.5, Y - r * 0.95, r, r * 0.6); x.rect(X + r * 0.4, Y - r * 0.8, r, r * 0.22); x.fill() } else { x.moveTo(X - r, Y + r * 0.3); x.lineTo(X - r * 0.8, Y - r * 0.2); x.lineTo(X - r * 0.35, Y - r * 0.8); x.lineTo(X + r * 0.4, Y - r * 0.8); x.lineTo(X + r, Y); x.lineTo(X + r, Y + r * 0.3); x.fill(); x.beginPath(); x.arc(X - r * 0.55, Y + r * 0.4, r * 0.34, 0, TAU); x.arc(X + r * 0.55, Y + r * 0.4, r * 0.34, 0, TAU); x.fill() }
}
// Общая карта: и по клавише M, и на экране высадки
export function paintMap(x, M, S, P, X, Y, n, s, sel) {
  const k = n / 512, C = (v) => (v + 256) * k; x.save(); x.beginPath(); x.rect(X, Y, n, n); x.clip(); x.drawImage(M, X, Y, n, n)
  if (S.mode === 'royale') { const Z = S.zone; x.strokeStyle = '#5ad1ff'; x.lineWidth = 2.5; x.beginPath(); x.arc(X + C(Z.x), Y + C(Z.z), Z.r * k, 0, TAU); x.stroke(); if (isFinite(Z.t)) { x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.beginPath(); x.arc(X + C(Z.nx), Y + C(Z.nz), Z.nr * k, 0, TAU); x.stroke() } } else
  for (const f of S.flags) { const c = f.owner < 0 ? INK : COL[f.owner], dim = isActive(S, f) || S.spawnFlags(P.team).includes(f) ? 1 : 0.35; x.strokeStyle = c; x.globalAlpha = 0.6 * dim; x.lineWidth = 2; x.beginPath(); x.arc(X + C(f.x), Y + C(f.z), f.r * k, 0, TAU); x.stroke(); x.globalAlpha = dim; const r = 13 * s; x.fillStyle = f.owner < 0 ? 'rgba(20,21,26,.9)' : c; x.beginPath(); x.arc(X + C(f.x), Y + C(f.z), r, 0, TAU); x.fill(); if (sel === f.i) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(X + C(f.x), Y + C(f.z), r + 5, 0, TAU); x.stroke() } if (f.contested) { x.strokeStyle = WARN; x.lineWidth = 3; x.stroke() } x.fillStyle = f.owner < 0 ? INK : '#0b0b10'; x.font = `800 ${11 * s}px ${F1}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f.id, X + C(f.x), Y + C(f.z) + 0.5); x.globalAlpha = 1 }
  S.bases.forEach((b, i) => { x.fillStyle = COL[i]; const q = 11 * s, bx = X + C(b.x), by = Y + C(b.z); x.fillRect(bx - q, by - q, q * 2, q * 2); if (sel === -1 && i === P.team) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(bx - q - 4, by - q - 4, q * 2 + 8, q * 2 + 8) } })
  for (const v of S.veh.list) if (v.alive && (v.team === P.team || v.driver)) vicon(x, v.kind, X + C(v.x), Y + C(v.z), 7 * s, COL[v.team])
  for (const a of S.actors) { if (!a.alive || a === P || a.mode === 'veh' || (a.team !== P.team && a.spotted <= 0)) continue; x.fillStyle = COL[a.team]; x.beginPath(); x.arc(X + C(a.x), Y + C(a.z), 3 * s, 0, TAU); x.fill() }
  if (P.alive) { x.save(); x.translate(X + C(P.x), Y + C(P.z)); x.rotate(-P.yaw); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(0, 3); x.lineTo(-6, 7); x.fill(); x.restore() }
  x.restore()
}
