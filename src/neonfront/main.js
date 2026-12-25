// NEON FRONT. Точка входа: собирает бой, картинку, звук и интерфейс.
import { restartRoyale } from './sim/royale.js'
import { activeFlags, isActive } from './sim/assault.js'
import { LINE, place, nextGun } from './sim/range.js'
import { giveOrder } from './sim/squad.js'
import { Replay } from './core/replay.js'
import { levelOf, sanitize, openedBetween, WIN_XP } from './core/progress.js'
import { Sim } from './sim/sim.js'
import { View } from './view/view.js'
import { LEVELS, detect, Governor } from './core/quality.js'
import { Audio3, DANCE } from './audio/audio.js'
import { Input, bindMap, keyName, boundTo } from './ui/input.js'
import { Touch } from './ui/touch.js'
import { Hud } from './ui/hud.js'
import { Ui } from './ui/ui.js'
import { makeT, LANGS } from './ui/i18n.js'
import { ICON_IDS, makeIcon } from './ui/icons.js'
import { WEAPONS, GRENADES } from './sim/weapons.js'
import { EMOTE_LIST } from './gfx/anim.js'
import { skinOk } from './gfx/skins.js'
import { CLASSES } from './sim/classes.js'
import './ui/style.css'

const KEY = 'neon-front', TICKETS = 250
const SET = { quality: -1, difficulty: 1, unlockAll: 0, weather: 'auto', daytime: 'auto', sens: 1, sensAds: 1, adsToggle: 0, tankAim: 'wheel', compass: 1, full: 1, volume: 0.8, music: 1, autofire: 1, invert: 0, res: 1, autoRes: 1, fov: 70, grass: 2, shadows: 1, bloom: 1, shake: 1, fps: 0, xh: 0, binds: {} }
const DEF = { ...SET, mode: 'assault', skin: 0, wskin: {}, xp: 0, load: { cls: 'assault', p: 'lynx', p2: 'wasp', s: 'spark', m: 'blade', g: ['frag', 'smoke'] } }
const nap = () => new Promise((r) => { let d = 0; const f = () => { if (!d) { d = 1; r() } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120) })

class App {
  // опыт за бой: набранные очки и прибавка за победу
  award() {
    const S = this.sim, P = S.player; if (!P || this.paid === S || S.mode === 'range') return S.mode === 'range' ? null : this.gain
    this.paid = S
    const was = levelOf(this.cfg.xp || 0), xp = P.score + (S.over === P.team ? WIN_XP : 0)
    this.cfg.xp = (this.cfg.xp || 0) + xp; this.save()
    const now = levelOf(this.cfg.xp)
    return (this.gain = { xp, level: now, up: now > was, opened: openedBetween(was, now) })
  }

  constructor(el, o) {
    this.host = el; this.onExit = o.onExit; this.dev = detect(); this.touch = o.touch ?? this.dev.touch; this.cfg = this.read(); this.state = 'load'; this.icons = {}; this.scaleT = 1
    const L = o.lang || this.cfg.lang || (navigator.languages || [navigator.language]).map((l) => l.slice(0, 2)).find((l) => LANGS.includes(l)) || 'en'; this.t = makeT(L)
    this.root = document.createElement('div'); this.root.className = 'nf' + (this.touch ? ' touch' : ''); this.root.lang = this.t.lang; el.appendChild(this.root)
    this.stage = document.createElement('div'); this.stage.className = 'nf-stage'; this.root.appendChild(this.stage)
    this.fpsEl = document.createElement('div'); this.fpsEl.className = 'nf-fps'; this.root.appendChild(this.fpsEl)
    this.audio = new Audio3(); this.audio.vol = this.cfg.volume; this.audio.musicOn = !!this.cfg.music
    this.rec = new Replay()
    this.hud = new Hud(this); this.input = new Input(this); this.input.touch = this.touch; if (this.touch) this.tp = new Touch(this); this.ui = new Ui(this); this.applyCfg()
    this.off = []; const on = (t, e, f) => { t.addEventListener(e, f); this.off.push(() => t.removeEventListener(e, f)) }
    on(window, 'resize', () => this.resize()); on(window, 'beforeunload', (e) => { if (this.state === 'play' && !this.touch) { e.preventDefault(); e.returnValue = '' } }); // случайный Ctrl+W не должен молча закрыть бой
    on(document, 'visibilitychange', () => { this.last = 0; if (document.hidden) { if (this.state === 'play') this.pause(); this.audio.ctx?.suspend() } else this.audio.ctx?.resume() })
    if (this.dev.level < 0) { this.state = 'nogl'; this.ui.screen('nogl'); return }
    this.boot().catch((e) => { console.error(e); this.state = 'nogl'; this.ui.screen('nogl') })
  }
  read() { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}') } catch { /* хранилище закрыто */ } const c = { ...DEF, ...s, load: { ...DEF.load, ...(s.load || {}) } }, l = c.load, ok = (k, n) => WEAPONS[k] && WEAPONS[k].slot === n; if (!ok(l.p, 0)) l.p = 'lynx'; if (!ok(l.p2, 0)) l.p2 = 'wasp'; if (!CLASSES[l.cls]) l.cls = 'assault'; if (!ok(l.s, 1)) l.s = 'spark'; if (!ok(l.m, 2)) l.m = 'blade'; c.skin = skinOk(c.skin); if (c.mode !== 'conquest' && c.mode !== 'waves' && c.mode !== 'royale') c.mode = 'assault'; c.wskin = c.wskin && typeof c.wskin === 'object' ? c.wskin : {}; for (const k in c.wskin) c.wskin[k] = skinOk(c.wskin[k]); if (!Array.isArray(l.g) || l.g.length !== 2 || !l.g.every((g) => GRENADES[g])) l.g = ['frag', 'smoke']; return c }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.cfg)) } catch { /* хранилище закрыто */ } }
  set(k, v) { const q = this.level(); this.cfg[k] = v; this.save(); this.applyCfg(); if ((k === 'quality' && this.level() !== q || k === 'difficulty' || k === 'mode') && this.state === 'menu') { clearTimeout(this.rb); this.rb = setTimeout(() => { if (this.state === 'menu') this.boot(k === 'mode' ? 'menu' : 'settings') }, k === 'quality' ? 250 : 0) } }
  applyCfg() { sanitize(this.cfg, DEF.load); const c = this.cfg, i = this.input; i.map = bindMap(c.binds || {}); i.sens = c.sens; i.sensAds = c.sensAds; i.tankAim = c.tankAim; i.inv = c.invert ? -1 : 1; if (i.adsToggle !== !!c.adsToggle) { i.adsToggle = !!c.adsToggle; i.adsOn = false } this.audio.setVol(c.volume); this.audio.musicOn = !!c.music; this.fpsEl.classList.toggle('on', !!c.fps); this.applyView() }
  applyView() { const c = this.cfg, V = this.view; if (!V) return; V.setOptions({ fovAdj: c.fov - 70, shadows: !!c.shadows, bloom: !!c.bloom, shake: c.shake, grass: c.grass, skin: c.skin, wskin: c.wskin, cls: c.load.cls, mods: c.load.mods, weather: this.weather(), daytime: c.daytime }); if (this.sim) this.sim.weather = this.weather(); if (this.w) this.fit() }
  // «случайная» погода выбирается заново на каждый бой
  weather() { return this.cfg.weather === 'auto' || !this.cfg.weather ? this.rolled || 'clear' : this.cfg.weather }
  resetSettings() { Object.assign(this.cfg, SET); delete this.cfg.cap; this.save(); this.applyCfg(); if (this.state === 'menu') this.boot('settings') }
  keyLabel(act) { return keyName(boundTo(this.cfg.binds, act), this.t('space')) }
  level() { return this.cfg.quality >= 0 ? this.cfg.quality : Math.max(0, Math.min(this.dev.level, this.cfg.cap ?? 9)) }
  setLang(l) { this.t = makeT(l); this.cfg.lang = l; this.save(); this.root.lang = l; this.hud.cache = {}; this.ui.redraw() }

  // ---------- сборка боя ----------
  async boot(then = 'menu', mode = this.cfg.mode) {
    const id = (this.bootId = (this.bootId || 0) + 1); cancelAnimationFrame(this.raf); this.raf = 0; this.state = 'load'; this.hud.show(false); this.tp?.show(false); this.ui.screen('load'); this.ui.progress(0.04); await nap(); if (this.dead || id !== this.bootId) return
    const lv = this.level(), q = { ...LEVELS[lv] }
    if (!this.view || this.view.q.level !== lv) { if (this.view) { this.view.destroy(); this.canvas.remove() } this.canvas = document.createElement('canvas'); this.stage.appendChild(this.canvas); this.view = new View(this.canvas, q); this.gov = new Governor(1, lv ? 0.7 : 0.65) }
    this.ui.progress(0.2); await nap(); if (this.dead || id !== this.bootId) return
    const sky = Math.random(); this.rolled = sky < 0.6 ? 'clear' : sky < 0.8 ? 'rain' : 'fog'
    this.sim = new Sim({ perTeam: q.perTeam, density: q.density, difficulty: this.cfg.difficulty, tickets: TICKETS, mode, runSeed: (Math.random() * 1e9) | 0 }); this.sim.fill()
    this.ui.progress(0.5); await nap(); if (this.dead || id !== this.bootId) return
    this.view.load(this.sim); this.applyView(); this.view.menu = true; this.resize(); this.ui.progress(0.72); await nap(); if (this.dead || id !== this.bootId) return
    // бой уже идёт, когда открывается меню
    for (let i = 0; i < 520; i++) { this.sim.step(1 / 40); if (i % 8 === 7) { this.view.events(this.sim.events); this.sim.events.length = 0 } if (i % 130 === 129) { this.ui.progress(0.72 + (i / 520) * 0.2); await nap(); if (this.dead || id !== this.bootId) return } }
    this.rec.reset(); this.view.shot = null
    this.hud.reset(this.sim); this.view.frame(0.03, 0.03); await nap(); if (this.dead || id !== this.bootId) return
    this.ui.progress(1); this.last = 0; this.slow = 1; this.lastDeath = null; this.iconQ = this.iconQ || ICON_IDS.slice(); this.born = performance.now()
    if (then === 'play') this.join(); else { this.state = 'menu'; this.ui.f = undefined; this.ui.screen(then, 'menu') }
    this.raf = requestAnimationFrame((n) => this.loop(n))
  }
  resize() { const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight; this.w = w; this.h = h; this.root.classList.toggle('tall', h > w); if (this.view) { this.fit(); this.hud.resize(w, h) } }
  fit() { const q = this.view.q, d = Math.min(q.dpr, devicePixelRatio || 1) * this.cfg.res * (this.gov && this.cfg.autoRes ? this.gov.scale : 1); if (this.w !== this.view.w || this.h !== this.view.h || d !== this.view.pipe.dpr) this.view.resize(this.w, this.h, d) }

  // ---------- ход игры ----------
  // бой на весь экран: только там браузер отдаёт игре Ctrl+W, а не закрывает вкладку (Chrome, Edge, Opera)
  goFull() {
    if (this.touch || !this.cfg.full) return
    const keys = () => navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyT', 'KeyN']).catch(() => {})
    if (document.fullscreenElement) keys(); else document.documentElement.requestFullscreen?.().then(keys).catch(() => {})
  }
  play() { this.audio.start(); if (this.touch) { const r = document.documentElement; try { r.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}) } catch { /* не поддерживается */ } } if (performance.now() - this.born > 150000 || this.sim.over >= 0 || this.stale()) { this.boot('play'); this.input.capture(); return } this.join(); this.input.capture() }
  // игрок высаживается в бой, который уже идёт
  // меню крутит бой само: если он ушёл далеко, игроку нужен новый
  stale() { const S = this.sim; return S.mode === 'waves' || S.mode === 'royale' ? false : S.mode === 'assault' ? S.sector > 0 || S.tickets[0] < S.max[0] * 0.75 : Math.min(...S.tickets) < TICKETS * 0.6 }
  join() {
    const S = this.sim, V = this.view, waves = S.mode === 'waves', range = S.mode === 'range'; S.tickets = [...S.max]; S.ot = 0; V.watch = null
    // королевская битва всегда с начала: все прыгают заново
    if (S.mode === 'royale') { restartRoyale(S); S.over = -1 }
    // выживание всегда начинается с первой волны
    if (waves) { S.resetMatch(); S.over = -1; for (const a of S.actors) if (a.team === 1) { if (a.veh) S.veh.leave(a, true); a.alive = false } else if (!a.alive) S.spawn(a, S.flags[2]) } S.t0 = S.time; for (const a of S.actors) { a.kills = a.deaths = a.score = a.caps = 0 }
    const p = S.addActor(0, { player: true, name: this.t('you'), load: this.cfg.load }); S.spawn(p, waves ? S.flags[2] : null, !waves && !range); if (range) place(S, p, LINE.x, LINE.z, 0); V.menu = false; V.stage = null; V.fp = false; V.first = true; p.pitch = range ? 0 : -0.35; this.state = 'play'; this.input.clear(); this.input.once.clear(); this.hud.cache = {}; this.hud.show(true); this.tp?.show(true); this.ui.screen(null); this.ui.dsel = undefined; this.syncMusic(); if (S.mode === 'assault') this.hud.say(this.t('goAssault', activeFlags(S).map((f) => f.id).join(', ')), this.t('goSub'), '#c8ff3d', 5); else if (waves) this.hud.say(this.t('goWaves'), '', '#c8ff3d', 5); else if (S.mode === 'royale') this.hud.say(this.t('goRoyale'), this.t('goRoyaleSub'), '#c8ff3d', 5); else if (range) this.hud.say(this.t('goRange'), this.t('goRangeSub', this.keyLabel('use')), '#c8ff3d', 5)
  }
  again() { this.boot('play', this.sim.mode === 'range' ? 'range' : this.cfg.mode); this.input.capture() }
  // тир: отдельный «бой» с мишенями, после него меню возвращает обычный режим
  range() { this.play(); this.boot('play', 'range') }
  toMenu() { this.award(); this.input.release(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); this.boot('menu') }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.input.release(); this.input.clear(); this.audio.hush?.call(this.audio.ctx ? this.audio : { loops: {} }); this.hud.wheel(false); this.hud.show(false); this.tp?.show(false); this.ui.board(false); this.ui.screen('pause', 'pause') }
  resume() { this.state = 'play'; this.ui.screen(null); this.hud.show(true); this.tp?.show(true); this.last = 0; this.input.capture() }
  onUnlock() { if (this.state === 'play' && !this.auto) this.pause() }
  stageView(on) { this.view.menu = on || this.state === 'menu'; if (!on) this.view.first = true }
  deploy() { const S = this.sim, p = S.player; if (this.state !== 'dead' || S.mode === 'royale' || p.respawn > 0 || S.over >= 0 || (S.mode === 'assault' && S.tickets[0] <= 0)) return; p.load = this.cfg.load; const f = this.ui.dsel >= 0 ? S.flags[this.ui.dsel] : null; S.spawn(p, f, false); if (f) { const e = S.flags.filter((o) => o.owner !== p.team && isActive(S, o)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (e) p.yaw = Math.atan2(-(e.x - p.x), -(e.z - p.z)) } p.pitch = -0.3; this.view.menu = false; this.view.stage = null; this.state = 'play'; this.input.clear(); this.input.once.clear(); this.ui.screen(null); this.hud.show(true); this.tp?.show(true); this.input.capture() }
  // выбыл в королевской битве: смотрим за своими
  watchNext() {
    const S = this.sim, p = S.player, mates = S.actors.filter((a) => a.alive && a !== p && a.team === p.team), L = mates.length ? mates : S.actors.filter((a) => a.alive && a !== p)
    this.view.watch = L.length ? L[(L.indexOf(this.view.watch) + 1) % L.length] : null
    if (this.ui.name === 'spectate') this.ui.redraw()
  }
  nextStrike() { return this.sim.player?.rewards[0] }
  strike() { const S = this.sim, p = S.player, L = this.view.look, k = p.rewards[0]; if (!k || (k !== 'drone' && !isFinite(L.x))) return; p.rewards.shift(); S.callStrike(p, k, k === 'drone' ? p.x : L.x, k === 'drone' ? p.z : L.z) }
  // приказ трём ближайшим: за мной, держать, в атаку, свободны
  order() {
    const S = this.sim, p = S.player; if (!p.alive || S.over >= 0 || S.mode === 'range') return
    const k = giveOrder(S, p, this.view.look); this.hud.say(this.t(k ? 'sq_' + k : 'sq_free'), '', '#c8ff3d', 2)
  }
  emote(id) { const p = this.sim.player; if (!p.alive || p.mode !== 'foot' || !p.ground) return; p.emote = id; p.emoteT = 0; this.sim.ev('emote', { a: p }); this.syncMusic() }
  use() { const u = this.useInfo(true); if (u) u.go() }
  // что сделает клавиша E прямо сейчас
  useInfo() {
    const S = this.sim, p = S.player, t = this.t; if (!p.alive || S.over >= 0) return null
    if (p.mode === 'drop') return !p.chute && p.vy < -8 && p.y - S.world.height(p.x, p.z) < 110 ? { text: t('chute'), key: t('space'), go: () => { p.in.jump = true } } : null
    if (p.mode === 'veh' && p.veh.flip) return { text: t('flip'), go: () => S.veh.flip(p.veh) }
    if (p.mode === 'veh') return { text: t('leave'), go: () => S.veh.leave(p), quiet: S.time - (this.vehT || 0) > 5 }
    const v = S.veh.near(p); if (v?.flip) return { text: t('flip'), go: () => S.veh.flip(v) }
    if (v) return { text: t('enter', t(v.kind)), go: () => { this.vehT = S.time; S.veh.enter(p, v); p.pitch = -0.08; p.yaw = v.yaw; if (v.kind === 'tank' && !this.touch) this.hud.say(t(this.cfg.tankAim === 'rmb' ? 'tankKeysR' : 'tankKeys'), '', '#c8ff3d', 4); if (v.kind === 'heli' && !this.touch) this.hud.say(t('heliKeys'), '', '#c8ff3d', 4) } }
    if (S.mode === 'range') return { text: t('nextGun'), go: () => { nextGun(S, p, this.cfg.load.mods); this.hud.say(t.w(p.w[p.cur].id), '', '#c8ff3d', 1.4) } }
    const d = S.pickup(p); if (d) return { text: t('pick', t.w(d.id)), icon: this.icons[d.id], go: () => S.takeDrop(p, d) }
    return null
  }
  touchUse(u) { if (this.tp) this.tp.b.use.hidden = !u || (this.sim.player.mode === 'drop') }
  syncMusic() { const p = this.sim && this.sim.player, s = this.state; let m = null; if (this.ui.name === 'armory' && this.ui.tab === 'emotes') m = DANCE[this.ui.current()] || 'menu'; else if (s === 'menu') m = 'menu'; else if (s === 'end') m = this.view.hero && DANCE[this.view.hero.emote] || 'beat'; else if (p && p.alive && p.emote && s === 'play') m = DANCE[p.emote] || null; this.audio.setMusic(m) }
  events(list) {
    const S = this.sim, P = S.player
    for (const e of list) {
      if (e.type === 'sector') this.ui.dsel = undefined
      if (e.type === 'over' && this.state !== 'menu') { this.slow = 0.25; this.overT = 0; this.state = 'over'; this.input.clear(); this.hud.wheel(false); this.tp?.show(false); this.ui.board(false); if (P && P.alive) { P.in.fire = false } this.audio.play(e.winner === P.team ? 'cap' : 'lose', 0.8); this.audio.play('reward', 0.5) }
      if (!P || e.a !== P) continue
      if (e.type === 'kill') { this.state = 'dead'; this.deadT = 0; this.lastDeath = e; this.input.clear(); this.hud.wheel(false); this.tp?.show(false); if (S.over >= 0) this.state = 'over' }
    }
    if (P && P.emote !== this.pem) { this.pem = P.emote; this.syncMusic() }
  }
  finish() { // итоги: камера у танцующего победителя
    this.award(); this.rec.seal()
    const S = this.sim, P = S.player, w = S.actors.filter((a) => a.team === S.over && a.alive && a.mode === 'foot').sort((a, b) => b.score - a.score); const h = P.alive && P.team === S.over && P.mode === 'foot' ? P : w[0]
    this.state = 'end'; this.input.release(); this.hud.show(false); this.view.menu = true; this.view.stage = null; this.view.hero = h || null; if (h) { this.view.cine = h.yaw + Math.PI - 0.7; this.view.hd = 0 } if (h && (h === P || !DANCE[h.emote])) { h.emote = 'hopak'; h.emoteT = 0 } this.ui.screen('end'); this.syncMusic(); this.saveBest()
  }
  // лучшее убийство: мир на время показа переигрывается из записи
  replay() {
    if (!this.rec.start(this.sim)) return
    const V = this.view; this.state = 'replay'; this.rhero = V.hero; V.hero = null; V.rags.length = 0; this.ui.screen('replay'); this.syncMusic()
  }
  endReplay() {
    if (this.state !== 'replay') return
    const V = this.view; this.rec.stop(this.sim); V.shot = null; V.rags.length = 0; V.hero = this.rhero; this.state = 'end'; this.ui.screen('end')
  }
  saveBest() { const P = this.sim.player; if (P.score > (this.cfg.best || 0)) { this.cfg.best = P.score; this.save() } }

  loop(now) {
    this.raf = requestAnimationFrame((n) => this.loop(n)); if (document.hidden) return
    const real = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60, raw = this.last ? (now - this.last) / 1000 : 0; this.last = now
    // разрешение меняем до отрисовки: смена размера очищает холст, и после кадра это было бы чёрное мигание
    if (raw && this.gov.tick(raw) && this.cfg.autoRes) this.fit(); this.frame(real); if (this.gov.slow > 3 && this.cfg.autoRes) this.eco(); this.fpsTick(raw)
  }
  fpsTick(dt) { if (!this.cfg.fps || !dt || dt > 0.5) return; this.fa = (this.fa || 0) + dt; this.fn = (this.fn || 0) + 1; if (this.fa >= 0.5) { this.fpsEl.textContent = Math.round(this.fn / this.fa) + ' FPS'; this.fa = this.fn = 0 } }
  // совсем слабое устройство: убираем траву, а следующий бой запускаем на уровень ниже
  eco() { this.gov.slow = -40; const L = this.view.land; if (!this.view.q.level) { if (L.near.visible) L.near.visible = false; else L.far.visible = false } if (this.cfg.quality < 0 && this.view.q.level > 0) { this.cfg.cap = this.view.q.level - 1; this.save() } }
  frame(real) {
    const S = this.sim, V = this.view, st = this.state; if (st === 'load') return
    if (this.iconQ && this.iconQ.length) { const id = this.iconQ.shift(); this.icons[id] = makeIcon(id); if (!this.iconQ.length && ['armory', 'deploy'].includes(this.ui.name)) this.ui.redraw() }
    if (st === 'pause') { if ((this.pf = (this.pf || 0) + 1) % 3 === 0) V.frame(0, real); this.ui.tick(real); return }
    if (st === 'replay') {
      const f = this.rec.step(S, real, V.rags); if (!f) return this.endReplay()
      this.view.shot = f.cam; try { V.events(f.events); this.audio.events(f.events, S) } catch (err) { console.error(err) }
      V.frame(f.dt, real); this.audio.frame(real, S, V); this.ui.tick(real); return
    }
    if (st === 'over') { this.overT += real; this.slow = this.overT < 1.1 ? 0.25 : Math.min(1, this.slow + real * 1.2); if (this.overT > 3.2) this.finish() } const dt = real * this.slow
    if (S.player) { if (st !== 'play') this.input.apply(dt); else { this.input.apply(dt); V.aim() } }
    const n = Math.max(1, Math.ceil(dt / 0.0201)); for (let i = 0; i < n; i++) S.step(dt / n)
    const ev = S.events; if (st === 'play' || st === 'dead' || st === 'over') this.rec.record(S, ev)
    try { V.events(ev); this.audio.events(ev, S); if (S.player) this.hud.events(ev); this.events(ev) } catch (err) { console.error(err) } ev.length = 0
    V.frame(dt, real); this.audio.frame(real, S, V)
    if (this.state === 'dead') {
      this.deadT += real
      if (this.deadT > 1.7 && !this.ui.name) { this.input.release(); if (S.mode === 'royale') { this.watchNext(); this.ui.screen('spectate') } else this.ui.screen('deploy') }
      if (this.ui.name === 'spectate' && this.view.watch && !this.view.watch.alive) this.watchNext()
    }
    if (this.state === 'menu' && S.over >= 0 && (this.menuEnd = (this.menuEnd || 0) + real) > 9) { this.menuEnd = 0; this.boot(this.ui.name === 'menu' ? 'menu' : this.ui.name || 'menu') }
    if (['play', 'dead', 'over'].includes(this.state)) { this.hud.root.classList.toggle('off', this.state !== 'play'); this.hud.frame(real); if (this.tp) this.tp.frame(S.player) }
    this.ui.tick(real)
  }
  destroy() { this.dead = true; this.bootId++; cancelAnimationFrame(this.raf); clearTimeout(this.rb); this.off.forEach((f) => f()); this.input.destroy(); this.tp?.destroy(); this.hud.destroy(); this.ui.destroy(); this.audio.ctx?.close(); this.view?.destroy(); this.root.remove() }
}

// Встраивание на любую страницу: mount(элемент, { lang, onExit })
export function mount(el, o = {}) { const a = new App(el, o); return { destroy: () => a.destroy(), setLang: (l) => a.setLang(l), app: a } }
export { EMOTE_LIST }

const own = document.getElementById('neon-front'); if (own) window.__neonFront = mount(own)
