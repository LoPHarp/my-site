// Клавиатура, мышь, сенсор. Пишет намерения в player.in, взгляд в yaw и pitch.
import { clamp, wrap, sat } from '../core/math.js'

// действия, которые можно переназначить: [действие, клавиша по умолчанию, подпись]
export const BINDS = [['f', 'KeyW', 'kFwd'], ['b', 'KeyS', 'kBack'], ['l', 'KeyA', 'kLeft'], ['r', 'KeyD', 'kRight'], ['sprint', 'ShiftLeft', 'kSprint'], ['jump', 'Space', 'kJump'], ['crouch', 'KeyC', 'kCrouch'], ['sneak', 'KeyX', 'kSneak'], ['ability', 'KeyZ', 'kAbility'], ['reload', 'KeyR', 'kReload'], ['nade', 'KeyG', 'kNade'], ['nk', 'KeyH', 'kNadeT'], ['melee', 'KeyV', 'kMelee'], ['use', 'KeyF', 'kUse'], ['view', 'KeyN', 'kView'], ['leanL', 'KeyQ', 'kLeanL'], ['leanR', 'KeyE', 'kLeanR'], ['prone', 'ControlLeft', 'kProne'], ['emote', 'KeyB', 'kEmote'], ['strike', 'KeyT', 'kStrike'], ['squad', 'KeyY', 'kSquad'], ['map', 'KeyM', 'kMap']]
// запасные клавиши: работают, пока их не заняли под другое
const SPARE = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r', ShiftRight: 'sprint', KeyK: 'map', Backquote: 'last', Digit1: 'w0', Digit2: 'w1', Digit3: 'w2', Digit4: 'nk' }
export const canBind = (code) => !/^(Escape|Tab|Enter|KeyP|Digit[1-4]|Meta|F\d|ContextMenu|OS)/.test(code)
// как клавиша называется на экране
export const keyName = (code, space = 'Space') => (code === 'Space' ? space : code.replace(/^(Key|Digit)/, '').replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1').replace('Control', 'Ctrl').replace(/^Arrow/, ''))
export const boundTo = (over, act) => (over && over[act]) || BINDS.find((b) => b[0] === act)[1]
export const bindMap = (over = {}) => { const m = { ...SPARE }; for (const [act, def] of BINDS) m[over[act] || def] = act; return m }
const HELD = new Set(['f', 'b', 'l', 'r', 'sprint', 'jump', 'leanL', 'leanR'])

export class Input {
  constructor(app) {
    this.app = app; this.map = bindMap(); this.k = {}; this.mb = {}; this.sens = 1; this.sensAds = 1; this.adsToggle = false; this.adsOn = false; this.inv = 1; this.crouch = false; this.sneak = false; this.prone = false; this.touch = false; this.lock = false; this.free = false
    // свободный курсор только там, где захват запрещён самим окном (игра открыта внутри чужой страницы)
    this.framed = window.self !== window.top; this.fsT = -1e9; this.loose = 0
    this.note = document.createElement('div'); this.note.style.cssText = 'position:absolute;left:50%;top:62%;transform:translate(-50%,-50%);z-index:30;pointer-events:none;display:none;padding:12px 20px;border:1px solid #c6ff3d;border-radius:8px;background:rgba(7,7,10,.85);color:#f6f3ea;font:600 16px/1.3 system-ui,sans-serif;text-align:center'; app.root.appendChild(this.note)
    this.t = { mx: 0, mz: 0, fire: false, ads: false, jump: false, nade: false, sprint: false, up: 0 }; this.once = new Set(); this.off = []
    const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); this.off.push(() => el.removeEventListener(ev, fn, o)) }; this.on = on
    on(window, 'keydown', (e) => this.key(e, true)); on(window, 'keyup', (e) => this.key(e, false)); on(window, 'blur', () => this.clear())
    const c = app.stage
    on(c, 'mousedown', (e) => { if (!this.playing() || this.touch) return; e.preventDefault(); if (!this.lock && !this.free) { this.capture(); return } this.mb[e.button] = true; const tank = this.tank(); if (tank) { if (e.button === this.aimBtn() && (this.tankAim === 'wheel' || this.adsToggle)) this.tankOn = !this.tankOn } else if (e.button === 2 && this.adsToggle) this.adsOn = !this.adsOn; if (e.button === 1 && !tank) this.once.add('melee') })
    on(window, 'mouseup', (e) => { this.mb[e.button] = false }); on(document, 'contextmenu', (e) => e.preventDefault(), true) // и над надписями поверх поля
    on(document.documentElement, 'mouseleave', () => { this.ex = undefined }) // курсор ушёл за окно: не крутимся
    on(document, 'fullscreenchange', () => { if (!document.fullscreenElement) return; this.fsT = performance.now(); if (this.playing() && !this.lock && !this.free) this.lockNow() })
    on(document, 'mousemove', (e) => { if (!this.playing() || this.touch) return; this.resync(e); if (this.lock || this.free) { if (Math.abs(e.movementX) > 400) return; this.wheelMove(e.movementX, e.movementY) || this.turn(e.movementX, e.movementY) } if (this.free) { this.ex = e.clientX / innerWidth; this.ey = e.clientY / innerHeight } })
    on(window, 'wheel', (e) => { if (!this.playing()) return; const n = performance.now(); if (n - (this.wt || 0) < 130) return; this.wt = n; this.once.add(e.deltaY > 0 ? 'next' : 'prev') }, { passive: true })
    on(document, 'pointerlockchange', () => { const l = document.pointerLockElement === c; if (this.lock && !l) { this.lock = false; this.mb = {}; if (document.fullscreenElement && performance.now() - this.fsT < 800) { this.lockNow(); return } app.onUnlock() } this.lock = l })
    on(document, 'pointerlockerror', () => this.refused())
  }
  destroy() { this.off.forEach((f) => f()); this.note.remove(); if (document.pointerLockElement) document.exitPointerLock() }
  playing() { return this.app.state === 'play' }
  // в танке прицел по умолчанию на колесе мыши (нажал и смотришь), пулемёт на правой кнопке; в настройках можно поменять местами
  tank() { const p = this.app.sim?.player; return !!(p && p.mode === 'veh' && p.veh && p.veh.kind === 'tank') }
  aimBtn() { return this.tankAim === 'rmb' ? 2 : 1 }
  // захват мыши; если браузер не даёт, управляем обычным курсором
  // сначала захват (пока жив щелчок), потом весь экран; после перехода на весь экран захват повторяется
  capture() { if (this.touch || this.lock) return; if (!this.app.stage.requestPointerLock) { this.free = true; return } this.lockNow(); this.app.goFull() }
  lockNow() { try { const p = this.app.stage.requestPointerLock(); if (p && p.catch) p.catch(() => this.refused()) } catch { this.refused() } }
  // отказ бывает временным (вышел по Esc и сразу вернулся): ждём следующего щелчка, а не отпускаем курсор насовсем
  refused() { if (this.framed) this.free = true }
  // отпускание Shift могло достаться меню браузера: тогда боец «бежит» вечно и не целится
  resync(e) {
    if (!e.shiftKey && this.k.sprint && Object.keys(this.map).every((code) => this.map[code] !== 'sprint' || code.startsWith('Shift'))) this.k.sprint = false
  }
  // подсказка, когда бой идёт, а мышь не захвачена
  hint(dt) {
    const loose = this.playing() && !this.touch && !this.lock && !this.free && !this.app.auto; this.loose = loose ? this.loose + dt : 0
    const show = this.loose > 0.35; if (show === (this.note.style.display === 'block')) return
    if (show) this.note.textContent = this.app.t('clickLock'); this.note.style.display = show ? 'block' : 'none'
  }
  release() { if (document.pointerLockElement) { this.lock = false; document.exitPointerLock() } }
  clear() { this.k = {}; this.mb = {}; this.adsOn = this.tankOn = false; Object.assign(this.t, { mx: 0, mz: 0, fire: false, jump: false, nade: false, up: 0 }) }
  turn(x, y) {
    const a = this.app, p = a.sim && a.sim.player; if (!p || !p.alive) return
    // свой коэффициент для обзора и прицела, плюс поправка на увеличение: при 1.0 картинка под прицелом движется так же, как без него
    const ads = p.mode === 'foot' ? sat(p.ads) : 0, hip = (a.view.fp ? 76 : 70) + a.view.opt.fovAdj
    const zoom = Math.min(1, Math.tan((a.view.fov * Math.PI) / 360) / Math.tan((hip * Math.PI) / 360))
    const s = 0.0022 * (this.sens + (this.sensAds - this.sens) * ads) * zoom; p.yaw = wrap(p.yaw - x * s); p.pitch = clamp(p.pitch - y * s * this.inv, p.mode === 'veh' ? (p.veh.kind === 'plane' ? -1 : -0.7) : -1.45, p.mode === 'veh' ? (p.veh.kind === 'plane' ? 1 : 0.8) : 1.45); this.moved = performance.now(); if (y) p.recover = 0
  }
  wheelMove(x, y) { return this.app.hud && this.app.hud.wheelMove(x, y) }
  key(e, d) {
    const a = this.app; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
    if (e.code === 'Tab' && a.state !== 'menu') { e.preventDefault(); a.ui.board(d && (a.state === 'play' || a.state === 'dead')); return }
    if (!this.playing()) { if (d) a.ui.key(e); return }
    if (e.metaKey) return // Ctrl не отсекаем: им ложатся, и вместе с ним всё равно надо ходить
    if (/^(Space|Arrow|Key[A-Z]|Digit|Tab|Slash|Quote)/.test(e.code)) e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyR') this.k.rockets = d
    if (e.code === 'Escape' || e.code === 'KeyP') { if (d) a.pause(); return }
    const act = this.map[e.code]; if (!act) return
    if (HELD.has(act)) { this.k[act] = d; if (d && (act === 'leanL' || act === 'leanR') && a.view) a.view.shoulder = act === 'leanL' ? -1 : 1; return }
    const p = a.sim.player; if (!p) return
    switch (act) {
      case 'crouch': if (d) this.crouchTap(); else if (performance.now() - this.cT > 350) this.crouch = false; this.k.down = d; break
      case 'sneak': if (d) { this.sneak = !this.sneak; this.crouch = this.prone = false; if (this.sneak && p.mode === 'foot') a.hud.say(a.t('sneakOn'), a.t('sneakSub'), '#f6f3ea', 2.2) } break
      case 'prone': if (d && p.mode === 'foot') { this.prone = !this.prone; if (this.prone) this.crouch = this.sneak = false } break
      case 'nade': this.k.nade = d; break
      case 'emote': a.hud.wheel(d); break
      case 'map': if (d) a.hud.bigMap(); break
      default: if (d) this.once.add(act)
    }
  }
  crouchTap() { const p = this.app.sim.player; this.cT = performance.now(); this.crouch = this.prone || p.sprint || !this.crouch; this.prone = false; this.sld = p.sprint; this.sneak = false }
  // раз в кадр
  apply(dt) {
    const a = this.app, S = a.sim, p = S.player, i = p.in, k = this.k, T = this.t
    this.hint(dt)
    if (!p.alive || a.state !== 'play') { i.mx = i.mz = i.lean = 0; i.fire = i.ads = i.jump = i.reload = i.melee = i.throwHold = i.sprint = i.prone = false; i.up = 0; this.once.clear(); this.crouch = this.sneak = this.prone = false; this.adsOn = false; return }
    if (this.free && !this.touch && this.ex !== undefined && document.hasFocus()) { const e = (v) => (v < 0.06 ? v - 0.06 : v > 0.94 ? v - 0.94 : 0) / 0.06; const x = e(this.ex), y = e(this.ey); if (x || y) this.turn(x * dt * 1100, y * dt * 700) }
    let mx = (k.r ? 1 : 0) - (k.l ? 1 : 0), mz = (k.f ? 1 : 0) - (k.b ? 1 : 0); if (this.touch) { mx += T.mx; mz += T.mz; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l } }
    i.mx = mx; i.mz = mz; i.lean = (k.leanR ? 1 : 0) - (k.leanL ? 1 : 0); const veh = p.mode === 'veh', heli = veh && p.veh.kind === 'heli', drives = veh && !!p.veh.d.ground
    i.sprint = !!(k.sprint || T.sprint); if (i.sprint && mz > 0.3 && !veh) { this.sneak = this.prone = false; if (this.crouch && !(p.slide > 0) && !this.sld) this.crouch = false }
    if (this.sld && p.slide > 0) this.slid = true; if (this.slid && p.slide <= 0) { this.slid = this.sld = false; if (!k.down) this.crouch = false } if (this.sld && !this.slid && performance.now() - this.cT > 400) this.sld = false
    i.crouch = veh ? false : this.crouch; i.sneak = this.sneak; i.jump = !!(k.jump || T.jump); if (i.jump && this.prone) { this.prone = false; this.pj = true } if (this.pj) { if (i.jump) i.jump = false; else this.pj = false } if (i.jump && this.crouch && !(p.slide > 0)) this.crouch = false; if (veh) this.prone = false; i.prone = this.prone; i.brake = drives && i.jump; i.up = heli ? (k.jump ? 1 : 0) - (k.down ? 1 : 0) + T.up : 0
    const wheel = a.hud.wheelOn; i.fire = !wheel && !!(this.mb[0] || T.fire || this.auto); i.ads = !wheel && !!((this.adsToggle ? this.adsOn : this.mb[2]) || T.ads); i.alt = false
    if (this.tank()) {
      const b = this.aimBtn(), held = this.tankAim === 'rmb' && !this.adsToggle
      i.ads = !wheel && !!((held ? this.mb[b] : this.tankOn) || T.ads); i.alt = !wheel && !!this.mb[b === 2 ? 1 : 2]
    } else {
      this.tankOn = false
      // вертолёт: правая кнопка переносит камеру в нос, ракеты на колесе мыши или R
      if (veh && heli) i.alt = !wheel && !!(this.mb[1] || k.rockets || T.ads)
    } i.throwHold = !!(k.nade || T.nade)
    i.reload = this.once.delete('reload'); i.melee = this.once.delete('melee'); i.ability = this.once.delete('ability')
    const sw = (n) => { this.prevW = p.cur; S.switchTo(p, n) }
    if (!veh) { const N = p.w.length; for (let n = 0; n < 3; n++) if (this.once.delete('w' + n)) sw(n); if (this.once.delete('next')) sw((p.cur + 1) % N); if (this.once.delete('prev')) sw((p.cur + N - 1) % N); if (this.once.delete('last')) sw(this.prevW ?? 1) }
    if (this.once.delete('nk')) { const L = Object.keys(p.nade).filter((q) => p.nade[q] > 0); if (L.length > 1) p.nk = L[(L.indexOf(p.nk) + 1) % L.length] }
    if (this.once.delete('view')) a.view.fp = !a.view.fp
    if (this.once.delete('use')) a.use()
    if (this.once.delete('strike')) a.strike()
    if (this.once.delete('squad')) a.order()
    this.once.clear()
    // машина поворачивает камеру за собой
    if (drives && p.veh) { const v = p.veh; if (this.vy !== undefined && this.vv === v) p.yaw = wrap(p.yaw + wrap(v.yaw - this.vy)); this.vy = v.yaw; this.vv = v; if (this.touch && !T.look && Math.abs(v.sp) > 3 && performance.now() - (this.moved || 0) > 1200) p.yaw = wrap(p.yaw + wrap(v.yaw - p.yaw) * Math.min(1, dt * 1.4)) } else this.vv = null
    this.assist(dt, p, S)
  }
  // помощь прицелу: сенсор получает её всегда, мышь только лёгкое замедление
  assist(dt, p, S) {
    this.auto = false; const L = this.app.view.look; if (!this.touch || p.mode !== 'foot') { if (this.touch && p.mode === 'veh' && this.app.cfg.autofire && L.foe && L.foe.team !== p.team) this.auto = true; return }
    const w = S.wep(p).d, foe = L.foe && L.foe.team !== p.team; if (this.app.cfg.autofire && foe && w.cls !== 'ex' && L.d < (w.cls === 'sg' ? 16 : w.cls === 'me' ? 3.4 : w.cls === 'smg' ? 45 : 90) + 3) this.auto = w.mode === 'semi' ? !p.pf : true
    // мягкое притяжение к ближайшему врагу в узком конусе
    let b = null, bs = 0.13; const ey = S.eyeY(p); for (const o of S.actors) { if (!o.alive || o.team === p.team || o.mode === 'veh') continue; const x = o.x - p.x, y = o.y + 1.15 - ey, z = o.z - p.z, d = Math.hypot(x, y, z); if (d > 75 || d < 1) continue; const dy = wrap(Math.atan2(-x, -z) - p.yaw), dp = Math.asin(clamp(y / d, -1, 1)) - p.pitch, q = Math.hypot(dy, dp); if (q < bs * (1 + 5 / d) && S.world.los(p.x, ey, p.z, o.x, o.y + 1.2, o.z)) { bs = q; b = [dy, dp, d] } }
    if (b) { const k = Math.min(1, dt * (p.ads > 0.4 ? 5.5 : 3.4)) * sat(1.4 - bs * 6); p.yaw = wrap(p.yaw + b[0] * k); p.pitch += b[1] * k * 0.8 }
  }
}
