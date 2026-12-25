// Экраны вне боя: загрузка, меню, арсенал, высадка, пауза, итоги.
import { WEAPONS, PRIMARIES, SECONDARIES, MELEES, GRENADES } from '../sim/weapons.js'
import { EMOTE_LIST } from '../gfx/anim.js'
import { LANGS } from './i18n.js'
import { paintMap, esc, XH } from './hud.js'
import { SKINS } from '../gfx/skins.js'
import { CLASS_IDS } from '../sim/classes.js'
import { clamp } from '../core/math.js'
import { lockedAt, skinLockedAt, levelOf, xpFor } from '../core/progress.js'
import { canSight, canSilence } from '../sim/weapons.js'
import { BINDS, canBind, keyName, boundTo } from './input.js'

const LN = { ru: 'Русский', uk: 'Українська', en: 'English', el: 'Ελληνικά' }
const TABS = ['class', 'primary', 'secondary', 'melee', 'grenades', 'emotes', 'skins'], SETS = { class: CLASS_IDS, primary: PRIMARIES, secondary: SECONDARIES, melee: MELEES, grenades: Object.keys(GRENADES), emotes: EMOTE_LIST, skins: SKINS.map((s) => String(s.id)) }, SLOT = { primary: 'p', secondary: 's', melee: 'm' }
// ловкачу не положены основное оружие и обычный ближний бой; у штурмовика второй слот тоже основной
const tabsFor = (cls) => (cls === 'blade' ? TABS.filter((k) => k !== 'primary' && k !== 'melee') : TABS)
const slotOf = (tab, cls) => (tab === 'secondary' && cls === 'assault' ? 'p2' : SLOT[tab])
const sw = (s) => `linear-gradient(135deg, ${s.sw[0]} 0 55%, ${s.sw[1]} 55% 100%)`

export class Ui {
  constructor(app) {
    this.app = app; const r = this.root = document.createElement('div'); r.className = 'nf-ui'; app.root.appendChild(r)
    this.bd = document.createElement('div'); this.bd.className = 'nf-board'; app.root.appendChild(this.bd); this.rot = document.createElement('div'); this.rot.className = 'nf-rot'; app.root.appendChild(this.rot)
    r.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) { app.audio.start(); app.audio.play(b.dataset.a === 'play' || b.dataset.a === 'deploy' ? 'uiOk' : 'ui', 0.35); this.act(b.dataset.a, b.dataset.v, b) } })
    r.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (b && b !== this.hov && e.pointerType === 'mouse') app.audio.play('tick', 0.12); this.hov = b })
    r.addEventListener('input', (e) => { const k = e.target.dataset.s; if (k) { app.set(k, +e.target.value); e.target.style.setProperty('--v', this.pc(e.target)); const o = e.target.nextElementSibling; if (o) o.textContent = this.fmt(k, +e.target.value) } })
    // вращение модели пальцем или мышью
    r.addEventListener('pointerdown', (e) => { if (!e.target.classList.contains('spin')) return; const s = app.view.stage; if (!s) return; s.drag = true; let x = e.clientX, y = e.clientY; const mv = (q) => { s.yaw += (q.clientX - x) * 0.01; s.pitch = clamp((s.pitch || 0) + (q.clientY - y) * 0.006, -0.7, 0.9); x = q.clientX; y = q.clientY }, up = () => { s.drag = false; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up) })
    this.tab = 'class'; this.stack = []
  }
  destroy() { this.root.remove(); this.bd.remove(); this.rot.remove() }
  pc(i) { return ((i.value - i.min) / (i.max - i.min)) * 100 + '%' }
  // ---------- переключение ----------
  screen(n, back) { if (back !== undefined) this.from = back; this.name = n; this.root.dataset.n = n || ''; this.root.innerHTML = n ? this['s_' + n]() : ''; const v = this.app.view; if (v) v.stage = n === 'armory' ? this.stage() : null; if (n === 'deploy') this.mapInit(); if (this.app.syncMusic) this.app.syncMusic(); this.rot.textContent = this.app.t('rotate'); const f = this.root.querySelector('[autofocus]'); if (f && !this.app.touch) f.focus({ preventScroll: true }) }
  redraw() { if (this.name) this.screen(this.name) }
  act(a, v, b) {
    const A = this.app
    switch (a) {
      case 'play': A.play(); break; case 'range': A.range(); break; case 'replay': A.replay(); break; case 'rpStop': A.endReplay(); break; case 'watch': A.watchNext(); break; case 'exit': A.onExit && A.onExit(); break
      case 'go': this.screen(v, this.name === 'deploy' || this.name === 'pause' || this.name === 'menu' ? this.name : this.from); if (v === 'armory') A.stageView(true); break
      case 'back': this.back(); break; case 'resume': A.resume(); break; case 'quit': A.toMenu(); break; case 'again': A.again(); break
      case 'lang': A.setLang(v); break; case 'tab': this.tab = v; this.sel = null; this.peek = null; this.redraw(); break
      case 'stab': this.stab = v; this.redraw(); break; case 'reset': A.resetSettings(); this.redraw(); break
      case 'bind': this.binding = this.binding === v ? null : v; this.redraw(); break
      case 'binds': this.binding = null; A.set('binds', {}); this.redraw(); break
      case 'skin': if (!skinLockedAt(A.cfg, +v)) { this.peek = null; this.paint(+v) } else { this.peek = +v; const y = A.view.stage?.yaw; this.redraw(); if (A.view.stage && y !== undefined) A.view.stage.yaw = y } break; case 'mod': { const [k, n] = v.split(':'), id = this.current(), L = A.cfg.load; L.mods = { ...L.mods, [id]: { ...L.mods?.[id], [k]: +n } }; A.save(); A.applyCfg(); const y = A.view.stage?.yaw; this.redraw(); if (A.view.stage && y !== undefined) A.view.stage.yaw = y; break } case 'cls': A.cfg.load.cls = v; A.save(); A.applyCfg(); this.redraw(); break;
      case 'item': this.item(v); break; case 'set': A.set(b.dataset.k, isNaN(+v) ? v : +v); this.redraw(); break; case 'deploy': A.deploy(); break
    }
  }
  back() { this.binding = null; const f = this.from || 'menu'; if (this.name === 'armory') this.app.stageView(false); this.screen(f); }
  // новая клавиша для действия: если она занята, действия меняются клавишами
  assign(code) {
    const A = this.app, act = this.binding; this.binding = null
    if (code !== 'Escape' && canBind(code)) {
      const binds = { ...A.cfg.binds }, now = (a) => binds[a] || BINDS.find((b) => b[0] === a)[1], other = BINDS.find(([a]) => a !== act && now(a) === code)
      if (other) binds[other[0]] = now(act)
      binds[act] = code; A.set('binds', binds)
    }
    this.redraw()
  }
  key(e) {
    if (this.binding && this.name === 'controls') { e.preventDefault(); this.assign(e.code); return }
    if (e.code === 'Escape') { if (['armory', 'settings', 'controls'].includes(this.name)) this.back(); else if (this.name === 'pause') this.app.resume(); e.preventDefault() } else if ((e.code === 'Space' || e.code === 'Enter') && this.name === 'deploy' && !(e.target && e.target.dataset && e.target.dataset.a && e.target.dataset.a !== 'deploy')) { e.preventDefault(); this.app.deploy() }
  }
  // раскраска выбранного оружия
  paint(n) { const A = this.app; A.cfg.wskin = { ...A.cfg.wskin, [this.current()]: n }; A.save(); A.applyCfg(); const y = A.view.stage?.yaw; this.redraw(); if (A.view.stage && y !== undefined) A.view.stage.yaw = y }
  item(v) {
    const A = this.app, L = A.cfg.load; this.sel = v; this.peek = null
    // закрытое можно рассмотреть, но не взять
    if (this.tab === 'skins' ? skinLockedAt(A.cfg, +v) : lockedAt(A.cfg, v)) { this.redraw(); return }
    if (this.tab === 'skins') { A.cfg.skin = +v; A.save(); A.applyCfg(); const y = A.view.stage?.yaw; this.redraw(); if (A.view.stage && y !== undefined) A.view.stage.yaw = y; return }
    const slot = slotOf(this.tab, L.cls)
    if (this.tab === 'class') L.cls = v; else if (slot) L[slot] = v; else if (this.tab === 'grenades') { if (!L.g.includes(v)) L.g = [L.g[1], v]; } A.save(); A.applyCfg(); const y = A.view.stage?.yaw; this.redraw(); if (A.view.stage && y !== undefined && (this.tab === 'emotes' || this.tab === 'class')) A.view.stage.yaw = y
  }
  current() { if (this.tab === 'skins') return this.sel || String(this.app.cfg.skin); const L = this.app.cfg.load, slot = slotOf(this.tab, L.cls); if (this.tab === 'class') return L.cls; return this.sel || (slot ? L[slot] : this.tab === 'grenades' ? L.g[1] : 'hopak') }
  stage() { const id = this.current(); return this.tab === 'skins' || this.tab === 'class' ? { kind: 'suit', id, skin: this.tab === 'skins' ? +id : undefined, yaw: 0.45 } : this.tab === 'emotes' ? { kind: 'emote', id, yaw: 1.1 } : { kind: 'gun', id: this.tab === 'grenades' ? 'n_' + id : id, paint: this.peek ?? undefined, yaw: 1.15 } }

  // ---------- экраны ----------
  langs() { const t = this.app.t; return `<div class="langs" role="group" aria-label="${t('language')}">${LANGS.map((l) => `<button data-a="lang" data-v="${l}" class="${l === t.lang ? 's' : ''}" lang="${l}" title="${LN[l]}">${l === 'uk' ? 'UA' : l.toUpperCase()}</button>`).join('')}</div>` }
  s_load() { return `<div class="load"><h1 class="ttl" style="--f:0%">NEON FRONT</h1><p>${this.app.t('loading')}</p></div>` }
  progress(k) { const e = this.root.querySelector('.load .ttl'); if (e) e.style.setProperty('--f', k * 100 + '%') }
  s_nogl() { return `<div class="load"><h1 class="ttl" style="--f:50%">NEON FRONT</h1><p>${this.app.t('noGL')}</p>${this.app.onExit ? `<button class="big" data-a="exit">${this.app.t('back')}</button>` : ''}</div>` }
  // уровень и полоска до следующего
  rank() {
    const A = this.app, t = A.t, xp = A.cfg.xp || 0, l = levelOf(xp), k = (xp - xpFor(l)) / (xpFor(l + 1) - xpFor(l))
    return A.cfg.unlockAll ? '' : `<div class="rank"><b>${t('level', l)}</b><i><u style="transform:scaleX(${k.toFixed(3)})"></u></i><span>${t('toNext', xpFor(l + 1) - xp)}</span></div>`
  }
  s_menu() {
    const t = this.app.t
    return `<div class="shade"></div><header>${this.app.onExit ? `<button data-a="exit" class="lnk">${t('back')}</button>` : '<span></span>'}${this.langs()}</header>
    <div class="menu"><div class="front"><h1 class="ttl">NEON FRONT</h1><i class="line"></i></div>
    <div class="live"><span class="a"><b></b> ${t('lime')}</span><span class="tag">${t('tag')}</span><span class="b">${t('violet')} <b></b></span></div>
    ${this.rank()}
    <div class="mode">${this.seg('mode', [['assault', t('m_assault')], ['royale', t('m_royale')], ['waves', t('m_waves')], ['conquest', t('m_conquest')]])}<p>${t('d_' + this.app.cfg.mode)}</p></div>
    <nav><button class="big" data-a="play" autofocus>${t('play')}</button><button data-a="range">${t('range')}</button><button data-a="go" data-v="armory">${t('armory')}</button><button data-a="go" data-v="controls">${t('controls')}</button><button data-a="go" data-v="settings">${t('settings')}</button></nav></div>`
  }
  s_armory() {
    const t = this.app.t, id = this.current(), L = this.app.cfg.load, tb = this.tab, w = WEAPONS[id], slot = slotOf(tb, L.cls), on = (k) => (slot ? L[slot] === k : tb === 'grenades' ? L.g.includes(k) : k === id), ic = (k) => this.app.icons[tb === 'grenades' ? 'n_' + k : k]
    const chip = (s, on) => `<button data-a="skin" data-v="${s.id}" class="${on ? 's' : ''}${skinLockedAt(this.app.cfg, s.id) ? ' lock' : ''}" style="--sw:${sw(s)}" aria-label="${t('skin_' + s.key)}" title="${t('skin_' + s.key)}"></button>`
    const cur = slot ? this.peek ?? (this.app.cfg.wskin[id] || 0) : -1, finish = cur >= 0 ? `<div class="finish"><p>${t('finish')}: <b>${t('skin_' + SKINS.find((s) => s.id === cur).key)}</b></p>${skinLockedAt(this.app.cfg, cur) ? `<p class="need">${t('needLevel', skinLockedAt(this.app.cfg, cur))}</p>` : ''}<div class="chips">${SKINS.map((s) => chip(s, s.id === cur)).join('')}</div></div>` : ''
    const skinName = (k) => t('skin_' + SKINS.find((s) => String(s.id) === k).key), nm = tb === 'class' ? (k) => t('cl_' + k) : tb === 'skins' ? skinName : tb === 'emotes' ? t.em : tb === 'grenades' ? t.g : t.w, desc = tb === 'class' ? t('cd_' + id) : tb === 'skins' ? t('skinNote') : tb === 'emotes' ? '' : tb === 'grenades' ? t.gd(id) : t.wd(id)
    const lk = tb === 'skins' ? skinLockedAt(this.app.cfg, +id) : lockedAt(this.app.cfg, id), md = (L.mods && L.mods[id]) || {}
    const mseg = (k, opts) => `<div class="seg">${opts.map((n, i) => `<button data-a="mod" data-v="${k}:${i}" class="${(md[k] || 0) === i ? 's' : ''}">${t(n)}</button>`).join('')}</div>`
    const mods = w && !lk && slot ? `${canSight(w) ? mseg('s', ['sg_0', 'sg_1', 'sg_2']) : ''}${canSilence(w) ? mseg('q', ['sup_0', 'sup_1']) : ''}` : ''
    let bars = ''
    if (w) { const dps = w.dmg * w.pellets, S = [['sDmg', clamp(dps / 130, 0.06, 1)], ['sRate', clamp(Math.sqrt(w.rpm / 1500), 0.08, 1)], ['sRange', w.kind === 'melee' ? 0.04 : w.range ? clamp(w.range / 200, 0.05, 1) : clamp((w.fall[0] + w.fall[1]) / 330, 0.06, 1)], ['sMove', clamp((w.move - 0.6) / 0.56, 0.08, 1)]]; bars = `<dl>${S.map(([k, v]) => `<div><dt>${t(k)}</dt><dd><i style="transform:scaleX(${v.toFixed(3)})"></i></dd></div>`).join('')}${w.mag ? `<div><dt>${t('sMag')}</dt><dd class="n">${w.mag}</dd></div>` : ''}</dl>` }
    return `<div class="shade side"></div><div class="spin"></div><header><button class="lnk" data-a="back">${t('back')}</button></header>
    <section class="rack"><div class="tabs">${tabsFor(L.cls).map((k) => `<button data-a="tab" data-v="${k}" class="${k === tb ? 's' : ''}">${t(k === 'secondary' && L.cls === 'assault' ? 'second' : k)}</button>`).join('')}</div>${tb === 'grenades' ? `<p class="note">${t('pick2')}</p>` : ''}
    <div class="grid ${tb}">${SETS[tb].map((k) => `<button data-a="item" data-v="${k}" class="${on(k) ? 'on' : ''}${k === id ? ' s' : ''}${(tb === 'skins' ? skinLockedAt(this.app.cfg, +k) : lockedAt(this.app.cfg, k)) ? ' lock' : ''}" data-lv="${(tb === 'skins' ? skinLockedAt(this.app.cfg, +k) : lockedAt(this.app.cfg, k)) || ''}">${tb === 'skins' ? `<i class="sw" style="--sw:${sw(SKINS.find((s) => String(s.id) === k))}"></i>` : ic(k) ? `<img src="${ic(k)}" alt="">` : ''}<span>${nm(k)}</span>${tb === 'class' ? `<small>${t('ab_' + k)}</small>` : ''}</button>`).join('')}</div></section>
    <section class="info"><h2>${nm(id)}</h2>${lk ? `<p class="need">${t('needLevel', lk)}</p>` : ''}${w ? `<p class="cls">${t.cls(w.cls)}</p>` : tb === 'class' ? `<p class="cls">${t('ab_' + id)}</p>` : ''}${desc ? `<p>${desc}</p>` : ''}${mods}${bars}${finish}</section>`
  }
  seg(k, opts) { const v = this.app.cfg[k]; return `<div class="seg">${opts.map(([o, n]) => `<button data-a="set" data-k="${k}" data-v="${o}" class="${v === o ? 's' : ''}">${n}</button>`).join('')}</div>` }
  fmt(k, v) { return k === 'fov' ? v + '°' : k === 'sens' || k === 'sensAds' ? '×' + v.toFixed(2) : Math.round(v * 100) + '%' }
  s_settings() {
    const t = this.app.t, c = this.app.cfg, tab = this.stab || 'ctl', bo = [[1, t('on')], [0, t('off')]], row = (n, h) => `<div class="row"><span>${t(n)}</span>${h}</div>`
    const sl = (k, a, b, s) => `<div class="sld"><input type="range" data-s="${k}" min="${a}" max="${b}" step="${s}" value="${c[k]}" aria-label="${t(k)}" style="--v:${((c[k] - a) / (b - a)) * 100}%"><output>${this.fmt(k, c[k])}</output></div>`
    const body = tab === 'ctl' ? [
      row('sens', sl('sens', 0.2, 3, 0.05)), row('sensAds', sl('sensAds', 0.2, 3, 0.05)),
      this.app.touch ? row('autofire', this.seg('autofire', bo)) : row('adsToggle', this.seg('adsToggle', [[0, t('hold')], [1, t('toggle')]])),
      this.app.touch ? '' : row('tankAim', this.seg('tankAim', [['wheel', t('aimWheel')], ['rmb', t('aimRmb')]])),
      this.app.touch ? '' : row('full', this.seg('full', bo)), row('invert', this.seg('invert', bo)), row('compass', this.seg('compass', bo)),
    ] : tab === 'gfx' ? [
      row('quality', this.seg('quality', [[-1, t('qAuto')], ...[0, 1, 2, 3].map((i) => [i, t('q' + i)])])),
      row('res', sl('res', 0.5, 1, 0.05)), row('autoRes', this.seg('autoRes', bo)), row('fov', sl('fov', 60, 95, 1)),
      row('grass', this.seg('grass', [0, 1, 2].map((i) => [i, t('grass' + i)]))), row('shadows', this.seg('shadows', bo)), row('bloom', this.seg('bloom', bo)),
      row('shake', sl('shake', 0, 1, 0.05)), row('fps', this.seg('fps', bo)),
      this.app.sim && this.app.sim.player ? `<p class="note">${t('reloadNote')}</p>` : '',
    ] : [
      row('difficulty', this.seg('difficulty', [0, 1, 2].map((i) => [i, t('d' + i)]))),
      row('unlockAll', this.seg('unlockAll', [[0, t('prog_on')], [1, t('prog_all')]])),
      row('weather', this.seg('weather', ['auto', 'clear', 'rain', 'fog'].map((i) => [i, t('w_' + i)]))),
      row('daytime', this.seg('daytime', ['auto', 'day', 'dusk', 'night'].map((i) => [i, t('dt_' + i)]))),
      row('volume', sl('volume', 0, 1, 0.05)), row('music', this.seg('music', bo)),
      row('xh', `<div class="seg dots">${XH.map((col, i) => `<button data-a="set" data-k="xh" data-v="${i}" class="${c.xh === i ? 's' : ''}" style="--c:${col}" aria-label="${t('xh')} ${i + 1}"></button>`).join('')}</div>`),
      row('language', this.langs()),
    ]
    return `<div class="shade full"></div><div class="sheet set"><h2>${t('settings')}</h2><div class="tabs">${['ctl', 'gfx', 'game'].map((k) => `<button data-a="stab" data-v="${k}" class="${k === tab ? 's' : ''}">${t('stab_' + k)}</button>`).join('')}</div>${body.join('')}<div class="foot"><button class="lnk" data-a="back">${t('back')}</button><button class="lnk dim" data-a="reset">${t('reset')}</button></div></div>`
  }
  s_controls() {
    const t = this.app.t, B = this.app.cfg.binds || {}
    const name = (c) => keyName(c, t('space')), code = (a) => boundTo(B, a)
    const own = BINDS.map(([a, , n]) => `<li><button class="bind${this.binding === a ? ' w' : ''}" data-a="bind" data-v="${a}">${this.binding === a ? '…' : name(code(a))}</button><span>${t(n)}</span></li>`)
    const fixed = [[t('mLMB'), 'kFire'], [t('mRMB'), 'kAds'], ['1 2 3, ' + t('mWheel'), 'kWeap'], [name(code('jump')) + ', ' + name(code('crouch')), 'kHeli'], ['W S, ' + t('mouse'), 'kPlane'], ['Tab', 'kScore'], ['Esc', 'kPause']].map(([k, n]) => `<li><kbd>${k}</kbd><span>${t(n)}</span></li>`)
    return `<div class="shade full"></div><div class="sheet wide"><h2>${t('controls')}</h2><p>${t(this.app.cfg.mode === 'assault' ? 'howtoA' : this.app.cfg.mode === 'waves' ? 'howtoW' : this.app.cfg.mode === 'royale' ? 'howtoR' : 'howto')} ${t('howVeh')}</p><p>${t('howRw')}</p>${this.app.touch ? `<p>${t('touchHelp')}</p>` : `<p class="hint">${t(this.binding ? 'bindWait' : 'bindHint')}</p><ul class="keys">${own.join('')}${fixed.join('')}</ul>`}<div class="foot"><button class="lnk" data-a="back">${t('back')}</button>${this.app.touch ? '' : `<button class="lnk dim" data-a="binds">${t('reset')}</button>`}</div></div>`
  }
  s_pause() { const t = this.app.t; return `<div class="shade full"></div><div class="sheet slim"><h2>${t('paused')}</h2><button class="big" data-a="resume" autofocus>${t('resume')}</button><button data-a="go" data-v="controls">${t('controls')}</button><button data-a="go" data-v="settings">${t('settings')}</button><button data-a="quit">${t('quit')}</button></div>` }
  s_deploy() {
    const t = this.app.t, d = this.app.lastDeath, L = this.app.cfg.load, ic = (k) => (this.app.icons[k] ? `<img src="${this.app.icons[k]}" alt="">` : '')
    return `<div class="shade full"></div><div class="drop"><div class="mapw"><canvas></canvas></div><div class="side"><h2>${d && d.by ? t('killedBy', esc(d.by.name)) : t('diedSelf')}</h2>${d && t.how(d.how) ? `<p class="how">${ic(d.how) || ic('n_' + d.how)}<span>${t.how(d.how)}</span></p>` : ''}<p class="q">${t('where')} <b></b></p>
    <div class="classes">${CLASS_IDS.map((k) => `<button data-a="cls" data-v="${k}" class="${k === L.cls ? 's' : ''}" title="${t('ab_' + k)}">${t('cl_' + k)}</button>`).join('')}</div>
    <button class="kit" data-a="go" data-v="armory" title="${t('change')}">${ic(L.cls === 'blade' ? L.s : L.p)}<span>${t('change')}</span></button><button class="big" data-a="deploy" autofocus>${t('deploy')}</button></div></div>`
  }
  s_spectate() {
    const A = this.app, t = A.t, w = A.view.watch
    return `<div class="rp"><div><h2>${t('out')}</h2><p>${w ? t('watching', esc(w.name)) : ''}</p></div><button data-a="watch" autofocus>${t('watchNext')}</button><button class="rp-quit" data-a="quit">${t('quit')}</button></div>`
  }
  s_replay() {
    const A = this.app, t = A.t, b = A.rec.best
    return `<div class="rp"><i></i><i></i><div><h2>${t('bestKill')}</h2><p>${t('rpDist', b.dist)}${b.head ? ' ' + t('rsHead') : ''}${b.chain > 1 ? ' ' + t('rpChain', b.chain) : ''}</p></div><button data-a="rpStop">${t('rpStop')}</button></div>`
  }
  s_end() { const t = this.app.t, S = this.app.sim, w = S.over === S.player.team; return `<div class="shade"></div><div class="end"><h1 class="${w ? 'w' : 'l'}">${t(w ? 'win' : 'lose')}</h1>${S.mode === 'assault' ? `<p class="why">${t(S.over === 0 ? 'endTaken' : 'endStopped')}</p>` : S.mode === 'royale' ? `<p class="why">${t(S.over === S.player.team ? 'endLast' : 'endOut')}</p>` : S.mode === 'waves' ? `<p class="why">${t('endWaves', S.over === 0 ? S.wave : Math.max(0, S.wave - (S.waveT > 0 ? 0 : 1)))}</p>` : ''}${this.gained()}${this.table(5)}<nav>${this.app.rec.ready ? `<button data-a="replay">${t('bestKill')}</button>` : ''}<button class="big" data-a="again" autofocus>${t('again')}</button><button data-a="quit">${t('quit')}</button></nav></div>` }
  gained() {
    const g = this.app.gain, t = this.app.t
    return g && !this.app.cfg.unlockAll ? `<p class="xp">${t('gotXp', g.xp)}${g.up ? ` <b>${t('levelUp', g.level)}</b>` : ''}${g.opened.length ? ` ${t('opened', g.opened.map((k) => t.w(k)).join(', '))}` : ''}</p>` : ''
  }
  table(max = 99) {
    const S = this.app.sim, P = S.player, t = this.app.t, col = (k) => { const all = S.actors.filter((a) => a.team === k).sort((a, b) => b.score - a.score || b.kills - a.kills); let L = all.slice(0, max); if (P && P.team === k && !L.includes(P)) L = [...L.slice(0, max - 1), P]; return `<table class="t${k}"><caption><span>${t(k ? 'violet' : 'lime')}</span><b>${S.mode === 'waves' ? '' : k && S.mode === 'assault' ? '∞' : Math.ceil(S.tickets[k])}</b></caption><thead><tr><th>${t('fighter')}</th><th>${t('kills')}</th><th>${t('deaths')}</th><th>${t('caps')}</th><th>${t('score')}</th></tr></thead><tbody>${L.map((a) => `<tr class="${a === P ? 'me' : ''}${a.alive ? '' : ' dead'}"><td>${a === P ? t('you') : esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.caps}</td><td>${a.score}</td></tr>`).join('')}</tbody></table>` }
    return `<div class="tbl">${col(0)}${col(1)}</div>`
  }
  board(d) { if (d !== !!this.bon) { this.bon = d; this.bd.classList.toggle('on', d) } if (d) { this.bd.innerHTML = this.table(); this.bT = 0.5 } }

  // ---------- карта высадки ----------
  mapInit() {
    const c = this.root.querySelector('.mapw canvas'), S = this.app.sim, P = S.player; this.mc = c
    if (this.dsel === undefined || (this.dsel >= 0 && !S.spawnFlags(P.team).includes(S.flags[this.dsel]))) this.dsel = this.bestDrop()
    c.addEventListener('pointerdown', (e) => { const r = c.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 512 - 256, z = ((e.clientY - r.top) / r.height) * 512 - 256; let b = -1, bd = Math.hypot(x - S.bases[P.team].x, z - S.bases[P.team].z); for (const f of S.spawnFlags(P.team)) { const q = Math.hypot(x - f.x, z - f.z); if (q < bd) { bd = q; b = f.i } } this.dsel = b; this.app.audio.play('ui', 0.35) })
  }
  bestDrop() { const S = this.app.sim, t = S.player.team; let b = -1, bs = -1e9; for (const f of S.spawnFlags(t)) { const s = (f.contested ? 60 : 0) - Math.abs(f.z + (t ? -1 : 1) * 30) * 0.2; if (s > bs) { bs = s; b = f.i } } return b }
  tick(dt) {
    const A = this.app, S = A.sim, R = this.root
    if (this.bon && (this.bT -= dt) < 0) { this.bT = 0.5; this.bd.innerHTML = this.table() }
    if (!S) return
    if (this.name === 'menu') { const [a, b] = S.tickets, as = S.mode === 'assault', waves = S.mode === 'waves', f = waves ? 0.5 : as ? 0.32 + 0.14 * S.sector : clamp(a / (a + b || 1), 0.04, 0.96); this.f = this.f === undefined ? 0.5 : this.f + (0.5 + (f - 0.5) * 2.2 - this.f) * Math.min(1, dt * 1.6); this.f = clamp(this.f, 0.06, 0.94); const e = R.querySelector('.front'); if (e) { e.style.setProperty('--f', (this.f * 100).toFixed(2) + '%'); const q = R.querySelectorAll('.live b'); q.forEach((x) => { x.style.display = waves ? 'none' : '' }); if (q[0].textContent !== '' + Math.ceil(a)) q[0].textContent = Math.ceil(a); const w = as ? '∞' : '' + Math.ceil(b); if (q[1].textContent !== w) q[1].textContent = w } }
    if (this.name === 'deploy' && this.mc) {
      const P = S.player; if (this.dsel >= 0 && !S.spawnFlags(P.team).includes(S.flags[this.dsel])) this.dsel = this.bestDrop()
      const c = this.mc, n = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (n > 8) { if (c.width !== n) c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; paintMap(x, A.hud.map, S, P, 0, 0, n, n / 520, this.dsel) }
      const q = R.querySelector('.q b'); q.textContent = this.dsel < 0 ? A.t('base') : S.flags[this.dsel].id; const b = R.querySelector('[data-a=deploy]'), w = Math.ceil(P.respawn), s = w > 0 ? `${A.t('deploy')} ${w}` : A.t('deploy'); if (b.textContent !== s) { b.textContent = s; b.classList.toggle('wait', w > 0) }
    }
  }
}
