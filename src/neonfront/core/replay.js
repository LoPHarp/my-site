// Повтор лучшего убийства: пока идёт бой, помним последние секунды; лучший отрезок потом проигрываем медленно.
import { clamp, damp, lerp, angDamp, wrap } from './math.js'

const PRE = 2.6, POST = 1.3
const KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'cr', 'pr', 'ground', 'mode', 'chute', 'sprint', 'sneak', 'slide', 'lean', 'ads', 'emote', 'emoteT', 'alive', 'cur', 'w', 'reload', 'reloadMax', 'swap', 'throwT', 'throwK', 'cook', 'fireT', 'shotT', 'veh', 'shield', 'nk', 'crouch', 'spin', 'charge', 'lx', 'lz']
const VKEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'ty', 'tp', 'alive', 'driver', 'spin', 'falling']
const SEEN = new Set(['shot', 'kill', 'hurt', 'explosion', 'impact', 'rail', 'arc', 'swing', 'reload', 'step', 'jump', 'land', 'throw', 'bounce', 'emote', 'vshot'])
const SOFT = { x: 1, y: 1, z: 1 }

const pick = (o, K) => { const r = {}; for (const k of K) if (o[k] !== undefined) r[k] = o[k]; return r }
const grab = (S) => ({ t: S.time, a: S.actors.map((a) => pick(a, KEYS)), v: S.veh.list.map((v) => pick(v, VKEYS)), b: S.bullets.map((b) => ({ ...b })), n: S.nades.map((n) => ({ ...n })), e: [] })
function put(S, f, g, k) { // состояние мира из кадра, положения между двумя кадрами
  S.actors.forEach((a, i) => { const s = f.a[i]; if (!s) return; Object.assign(a, s); const q = g?.a[i]; if (q && s.alive && q.alive) { for (const n in SOFT) a[n] = lerp(s[n], q[n], k); a.yaw = s.yaw + wrap(q.yaw - s.yaw) * k; a.pitch = lerp(s.pitch, q.pitch, k) } })
  S.veh.list.forEach((v, i) => { const s = f.v[i]; if (!s) return; Object.assign(v, s); const q = g?.v[i]; if (q && s.alive) { for (const n in SOFT) v[n] = lerp(s[n], q[n], k); v.yaw = s.yaw + wrap(q.yaw - s.yaw) * k } })
  S.bullets.length = 0; for (const b of f.b) S.bullets.push({ ...b, x: b.x + (b.vx || 0) * k * ((g?.t ?? f.t) - f.t), y: b.y + (b.vy || 0) * k * ((g?.t ?? f.t) - f.t), z: b.z + (b.vz || 0) * k * ((g?.t ?? f.t) - f.t) })
  S.nades.length = 0; S.nades.push(...f.n)
}

export class Replay {
  constructor() { this.reset() }
  reset() { this.ring = []; this.pend = []; this.kills = []; this.best = null; this.next = null; this.play = null }

  // ev: события этого шага до того, как их очистят
  record(S, ev) {
    const P = S.player; if (!P) return
    for (const e of ev) if (SEEN.has(e.type)) this.pend.push(e)
    for (const e of ev) if (e.type === 'kill' && e.by === P && e.a !== P && e.a.team !== P.team && !e.a.dummy) this.rate(S, e)
    const last = this.ring[this.ring.length - 1]
    if (!last || S.time - last.t >= 0.033) {
      const f = grab(S); f.e = this.pend; this.pend = []; this.ring.push(f)
      while (this.ring.length && S.time - this.ring[0].t > PRE + POST + 0.3) this.ring.shift()
    }
    if (this.next && S.time >= this.next.t + POST) this.seal()
  }
  // чем дальше, в голову, серией или необычным способом, тем ценнее
  rate(S, e) {
    this.kills = this.kills.filter((t) => S.time - t < 4)
    const d = Math.hypot(e.by.x - e.a.x, e.by.z - e.a.z), rate = 100 + Math.min(d, 200) * 1.5 + (e.head ? 60 : 0) + this.kills.length * 50 + (e.how === 'melee' || e.how === 'vehicle' || e.how === 'nade' ? 40 : 0)
    this.kills.push(S.time)
    if (rate > Math.max(this.best?.rate || 0, this.next?.rate || 0)) this.next = { rate, t: S.time, dist: Math.round(d), head: e.head, chain: this.kills.length, by: e.by, a: e.a }
  }
  seal() {
    const n = this.next; if (!n) return
    this.next = null
    const frames = this.ring.filter((f) => f.t >= n.t - PRE && f.t <= n.t + POST)
    if (frames.length > 8) this.best = { ...n, frames }
  }

  get ready() { return !!this.best }
  start(S) {
    const c = this.best; if (!c) return false
    this.play = { c, T: c.frames[0].t, i: -1, back: grab(S), cam: null, q: 0 }
    return true
  }
  stop(S) {
    if (!this.play) return
    put(S, this.play.back, null, 0); this.play = null
  }
  // шаг показа: возвращает события, прошедшие с прошлого раза, и камеру
  step(S, real, bodies) {
    const P = this.play, F = P.c.frames, killT = P.c.t
    const near = Math.abs(P.T - killT), speed = P.T > killT - 0.3 && P.T < killT + 0.45 ? 0.18 : near < 0.9 ? 0.4 : 0.75
    const dt = real * speed
    P.T += dt
    if (P.T >= F[F.length - 1].t) return null
    let i = Math.max(0, P.i); while (i < F.length - 2 && F[i + 1].t <= P.T) i++
    const events = []; for (let j = P.i + 1; j <= i; j++) events.push(...F[j].e)
    P.i = i
    const f = F[i], g = F[i + 1]
    put(S, f, g, clamp((P.T - f.t) / Math.max(1e-3, g.t - f.t), 0, 1))
    return { events, dt, cam: this.camera(S, real, bodies) }
  }
  // сначала из-за плеча стрелка на цель, в момент попадания облетаем жертву
  camera(S, real, bodies) {
    const P = this.play, { by, a, t } = P.c, after = P.T > t - 0.12
    P.q += real * 0.55
    // после попадания смотрим на само тело, где бы оно ни упало
    const hit = after && P.T >= t && (bodies || []).find((r) => Math.hypot(r.d.p[0] - a.x, r.d.p[2] - a.z) < 6)
    const dx = a.x - by.x, dz = a.z - by.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d
    let fx, fy, fz, x, y, z
    if (!after) { fx = a.x; fy = a.y + 1.1; fz = a.z; x = by.x - ux * 3.2 - uz * 1.5; z = by.z - uz * 3.2 + ux * 1.5; y = by.y + 2.1 } else {
      const q = Math.atan2(-ux, -uz) + 0.9 + P.q * 0.6; fx = a.x; fy = a.y + 0.8; fz = a.z; x = a.x + Math.sin(q) * 5; z = a.z + Math.cos(q) * 5; y = a.y + 2
    }
    if (hit) { const hx = hit.d.p[0] - fx, hy = hit.d.p[1] + 0.1 - fy, hz = hit.d.p[2] - fz; fx += hx; fy += hy; fz += hz; x += hx; z += hz }
    // стена между целью и камерой: подъезжаем ближе
    const ox = x - fx, oy = y - fy, oz = z - fz, L = Math.hypot(ox, oy, oz)
    if (L < 9) { const h = S.world.raycast(fx, fy, fz, ox / L, oy / L, oz / L, L + 0.3); if (h) { const k = Math.max(1, h.t - 0.3) / L; x = fx + ox * k; y = fy + oy * k; z = fz + oz * k } }
    y = Math.max(y, S.world.height(x, z) + 0.5)
    const c = P.cam || (P.cam = { x, y, z, yaw: Math.atan2(x - fx, z - fz), pitch: 0, after })
    if (c.after !== after) { c.after = after; c.x = x; c.y = y; c.z = z; c.yaw = Math.atan2(x - fx, z - fz) }
    c.x = damp(c.x, x, 6, real); c.y = damp(c.y, y, 6, real); c.z = damp(c.z, z, 6, real)
    c.yaw = angDamp(c.yaw, Math.atan2(c.x - fx, c.z - fz), 10, real); c.pitch = Math.atan2(fy - c.y, Math.hypot(fx - c.x, fz - c.z))
    c.fov = after ? 52 : clamp(60 - d * 0.35, 30, 60)
    return c
  }
}
