// Управление пальцами: слева плавающий джойстик, справа обзор и кнопки.
import { clamp } from '../core/math.js'

const I = {
  ability: '<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>',
  fire: '<circle cx="12" cy="12" r="3.4"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>', ads: '<circle cx="12" cy="12" r="7.5"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>', jump: '<path d="M6 13l6-7 6 7M6 19l6-7 6 7"/>', crouch: '<path d="M6 11l6 7 6-7M6 5l6 7 6-7"/>', reload: '<path d="M19 12a7 7 0 1 1-2.2-5.1M17 3v4h-4"/>', nade: '<circle cx="11" cy="14" r="6.4"/><path d="M11 7.6V4h4l3 3.4"/>', swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', use: '<path d="M8 12V5.5a1.6 1.6 0 0 1 3.2 0V11l5 1.2c1.4.3 2 1.3 1.7 2.7L17 20H10l-4-5.5c-.8-1.2.6-2.6 2-1.6z"/>', squad: '<circle cx="12" cy="6" r="2.6"/><circle cx="5.5" cy="10" r="2.2"/><circle cx="18.5" cy="10" r="2.2"/><path d="M7.5 20v-4a4.5 4.5 0 0 1 9 0v4M3 19v-2a2.5 2.5 0 0 1 3-2.4M21 19v-2a2.5 2.5 0 0 0-3-2.4"/>', emote: '<circle cx="13" cy="4.6" r="2.2"/><path d="M5 7l5 2.5 5-1 4-3M10.5 9.5L11 15l-4 6M11 15l5 1.5.5 5"/>', strike: '<path d="M12 2v12M7 9l5 5 5-5M4 20h16"/>', view: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>', pause: '<path d="M8 5v14M16 5v14"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>', nk: '<path d="M5 12h14M13 6l6 6-6 6"/>',
}
export class Touch {
  constructor(app) {
    this.app = app; const r = this.root = document.createElement('div'); r.className = 'nf-touch'; app.root.appendChild(r)
    r.innerHTML = `<div class="stick"><i></i></div>` + ['pause', 'ability', 'squad', 'view', 'emote', 'strike', 'use', 'swap', 'reload', 'nade', 'nk', 'crouch', 'jump', 'down', 'up', 'ads', 'fire'].map((k) => `<button class="b-${k}" data-k="${k}" aria-label="${k}"><svg viewBox="0 0 24 24">${I[k]}</svg></button>`).join('')
    this.stick = r.querySelector('.stick'); this.knob = this.stick.firstChild; this.ids = new Map(); this.b = {}; r.querySelectorAll('button').forEach((b) => { this.b[b.dataset.k] = b })
    const o = { passive: false }; r.addEventListener('pointerdown', (e) => this.down(e), o); r.addEventListener('pointermove', (e) => this.move(e), o); for (const n of ['pointerup', 'pointercancel']) r.addEventListener(n, (e) => this.up(e), o); r.addEventListener('contextmenu', (e) => e.preventDefault()); r.addEventListener('touchstart', (e) => e.preventDefault(), o)
  }
  destroy() { this.root.remove() }
  show(v) { this.root.classList.toggle('on', v); if (!v) { for (const p of this.ids.values()) this.release(p); this.ids.clear() } }
  mode(m) { if (m !== this.m) { this.m = m; this.root.dataset.m = m } }
  down(e) {
    if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); const T = this.app.input.t, b = e.target.closest('button'), k = b && b.dataset.k, p = { x: e.clientX, y: e.clientY, k, b, side: this.app.hud.wheelOn && !k ? 'wheel' : !k && e.clientX < innerWidth * 0.42 ? 'move' : 'look' }
    this.ids.set(e.pointerId, p); try { this.root.setPointerCapture(e.pointerId) } catch { /* уже отпущен */ }
    if (b) { b.classList.add('d'); this.press(k, true) } else if (p.side === 'wheel') this.aim(p); else if (p.side === 'move') { p.ox = p.x; p.oy = p.y; this.stick.style.transform = `translate(${p.x}px,${p.y}px)`; this.stick.classList.add('on') } else T.look = true
  }
  move(e) {
    const p = this.ids.get(e.pointerId); if (!p) return; e.preventDefault(); const T = this.app.input.t, dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY
    if (p.side === 'wheel') return this.aim(p)
    if (p.side === 'move') { const R = 52; let x = p.x - p.ox, y = p.y - p.oy; const l = Math.hypot(x, y); if (l > R * 1.7) { p.ox += x * (1 - (R * 1.7) / l); p.oy += y * (1 - (R * 1.7) / l) } const k = Math.min(1, l / R); if (l > 0) { x /= l; y /= l } const d = k < 0.16 ? 0 : k; T.mx = x * d; T.mz = -y * d; T.sprint = l > R * 1.25 && -y > 0.72; this.stick.classList.toggle('s', T.sprint); this.knob.style.transform = `translate(${x * k * R}px,${y * k * R}px)` } else if (!p.k || ['fire', 'ads', 'nade', 'jump', 'up', 'down'].includes(p.k)) { const s = 2.5 * clamp(900 / Math.max(innerWidth, 600), 0.8, 1.4); if (!this.app.input.wheelMove(dx, dy)) this.app.input.turn(dx * s, dy * s * 0.85) }
  }
  aim(p) { const r = this.app.root.getBoundingClientRect(); this.app.hud.wheelAt(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2) }
  up(e) { const p = this.ids.get(e.pointerId); if (!p) return; this.ids.delete(e.pointerId); this.release(p) }
  release(p) { const T = this.app.input.t; if (p.k) { p.b.classList.remove('d'); this.press(p.k, false) } else if (p.side === 'wheel') this.app.hud.wheel(false); else if (p.side === 'move') { T.mx = T.mz = 0; T.sprint = false; this.stick.classList.remove('on', 's'); this.knob.style.transform = '' } else T.look = false }
  press(k, d) {
    const a = this.app, i = a.input, T = i.t, p = a.sim && a.sim.player; if (!p) return
    if (k === 'fire') T.fire = d; else if (k === 'nade') T.nade = d; else if (k === 'jump') T.jump = d; else if (k === 'up') T.up = d ? 1 : 0; else if (k === 'down') T.up = d ? -1 : 0
    else if (!d) return
    else if (k === 'ads') { T.ads = !T.ads; this.b.ads.classList.toggle('t', T.ads) } else if (k === 'crouch') i.crouchTap(); else if (k === 'reload') i.once.add('reload'); else if (k === 'swap') i.once.add('next'); else if (k === 'nk') i.once.add('nk'); else if (k === 'use') i.once.add('use'); else if (k === 'strike') i.once.add('strike'); else if (k === 'ability') i.once.add('ability'); else if (k === 'squad') i.once.add('squad'); else if (k === 'view') i.once.add('view'); else if (k === 'emote') a.hud.wheelOn ? a.hud.wheel(false) : a.hud.wheel(true); else if (k === 'pause') a.pause()
  }
  frame(p) {
    if (!p) return; this.mode(p.mode === 'veh' ? p.veh.kind : p.mode); const w = p.mode === 'foot' && p.w[p.cur]; const T = this.app.input.t
    if ((p.mode !== 'foot' || p.sprint && !T.fire) && T.ads && p.mode !== 'veh') { T.ads = false; this.b.ads.classList.remove('t') }
    const set = (k, v) => { if (this.b[k].hidden === v) this.b[k].hidden = !v }
    set('squad', this.app.sim.mode !== 'range'); set('strike', p.rewards.length > 0); set('reload', !!w && w.d.mag > 0 && w.mag < w.d.mag); set('nk', Object.values(p.nade).filter((n) => n > 0).length > 1); this.b.crouch.classList.toggle('t', this.app.input.crouch)
  }
}
