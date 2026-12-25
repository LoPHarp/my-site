// Анимация без файлов: шаги, прицел, перезарядка, танцы и падение считаются формулами и обратной кинематикой.
import { clamp, damp, lerp, sat, smooth, wrap, angDamp, TAU } from '../core/math.js'
import { NB } from './soldier.js'
import { GUNS } from './guns.js'

// суставы
export const J = { pel: 0, che: 1, hea: 2, sL: 3, eL: 4, wL: 5, sR: 6, eR: 7, wR: 8, hL: 9, kL: 10, aL: 11, hR: 12, kR: 13, aR: 14 }
const UA = 0.28, FA = 0.25, TH = 0.44, SH = 0.42, SPINE = 0.47, NECK = 0.24
const S = Math.sin, C = Math.cos, PI = Math.PI
const ease = (t) => t * t * (3 - 2 * t)

// 3x3 по столбцам: X, Y, Z
const rot = (o, ry, rx, rz) => { // порядок YXZ
  const a = C(rx), b = S(rx), c = C(ry), d = S(ry), e = C(rz), f = S(rz)
  o[0] = c * e + d * b * f; o[3] = d * b * e - c * f; o[6] = a * d
  o[1] = a * f; o[4] = a * e; o[7] = -b
  o[2] = c * b * f - d * e; o[5] = d * f + c * b * e; o[8] = a * c
  return o
}
const mul = (o, a, b) => { for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) tmp9[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; for (let i = 0; i < 9; i++) o[i] = tmp9[i]; return o }
const tmp9 = new Float64Array(9)
const M = () => new Float64Array(9)

export function makeAnim() {
  return { ph: Math.random(), ly: 0, mv: 0, v: 0, air: 0, sl: 0, sq: 0, sqv: 0, kick: 0, kv: 0, kr: 0, drop: 0, chute: 0, em: 0, emK: null, seat: 0, lean: 0, wp: [0.13, -0.17, -0.3, 0, 0, 0], back: 0, turn: 0, flash: 0, sprint: 0, bx: 0, init: false, y: 0, hitX: 0, hitZ: 0, fw: 0, nh: 0, foL: 0, foR: 0, swingT: 9, throwT: 9, throwing: 0, lh: 0, root: [0, 0, 0, 0], P: new Float32Array(45), W: new Float32Array(16), W2: new Float32Array(16), mz: [0, 0, 0], show: true }
}

// ---------- танцы ----------
// Возвращают цели в местных осях: таз [x,y,z], повороты, кисти, стопы. Правая рука и нога с плюсом по X.
const E = { p: [0, 0.95, 0], py: 0, pr: 0, sp: 0, sy: 0, sr: 0, hy: 0, hp: 0, hL: null, hR: null, fL: null, fR: null, root: null, wep: 0 }
export const EMOTES = {
  hopak(t, e) { // гопак: вприсядку с выбросом ног
    const b = t * 2.15, k = b % 1, side = Math.floor(b) % 2 ? 1 : -1, kick = S(PI * sat(k * 1.25))
    e.p = [0, 0.5 + 0.16 * Math.abs(S(PI * k)), 0.05]; e.sp = -0.12 + kick * 0.1; e.pr = side * 0.05
    const kf = [side * 0.16, 0.12 + kick * 0.34, -0.2 - kick * 0.62], sf = [-side * 0.12, 0.09, 0.02 + kick * 0.05]
    e.fR = side > 0 ? kf : sf; e.fL = side > 0 ? sf : kf
    if (t % 7 < 4.6) { e.hR = [-0.12, 1.02 + 0.1 * kick, -0.3]; e.hL = [0.12, 0.96 + 0.1 * kick, -0.27] } else { e.hR = [0.62, 1.12 + 0.2 * kick, -0.1]; e.hL = [-0.62, 1.12 + 0.2 * kick, -0.1] } // руки скрещены или в стороны
    e.hy = side * 0.15
  },
  sirtaki(t, e) { // сиртаки: руки на плечах соседей, шаг, скрещивание, присед
    const b = t * 1.35, k = b % 1, s = Math.floor(b) % 4, u = ease(k), dip = s === 3 ? S(PI * k) : 0.18 * Math.abs(S(PI * k))
    e.p = [[0, 0.1, 0.2, 0.1][s] * 1 + ([0.1, 0.1, -0.1, -0.1][s]) * u - 0.1, 0.93 - 0.24 * dip, 0]
    e.hR = [0.68, 1.45 - 0.2 * dip, 0.02]; e.hL = [-0.68, 1.45 - 0.2 * dip, 0.02]; e.sr = S(b * PI) * 0.05
    const up = S(PI * k) * 0.16
    e.fR = s === 0 ? [0.12 + 0.2 * u, 0.09 + up, 0] : s === 2 ? [0.32 - 0.5 * u, 0.09 + up, -0.18 * u] : s === 1 ? [0.32, 0.09, 0] : [-0.18 + 0.3 * u, 0.09, -0.18 + 0.18 * u]
    e.fL = s === 1 ? [-0.12 + 0.34 * S(PI * k * 0.5), 0.09 + up, 0.2 * u] : s === 2 ? [0.2 - 0.32 * u, 0.09, 0.2 - 0.2 * u] : s === 3 ? [-0.12, 0.09, 0.3 * dip] : [-0.12, 0.09, 0]
    e.hy = -0.4 * S(b * PI * 0.5)
  },
  robot(t, e) { // робот: движение рывками
    const q = Math.floor(t * 3.2) + ease(sat(((t * 3.2) % 1) * 3.4)), a = (n) => [0, 1, -0.6, 0.5, -1, 0.2, 0.9, -0.4][((n % 8) + 8) % 8], L = (o) => lerp(a(Math.floor(q) + o), a(Math.floor(q) + 1 + o), q % 1)
    e.p = [L(2) * 0.05, 0.92, 0]; e.sy = L(0) * 0.7; e.hy = L(3) * 0.9; e.sr = L(5) * 0.1
    e.hR = [0.34, 1.1 + L(1) * 0.3, -0.34]; e.hL = [-0.34, 1.1 - L(1) * 0.3, -0.34]; e.fL = [-0.14, 0.09, 0]; e.fR = [0.14, 0.09 + Math.max(0, L(4)) * 0.1, 0]
  },
  spin(t, e) { // брейк: вращение на голове
    const a = sat(t / 0.55), w = ease(a)
    e.root = [w * PI, 0, t * 9 * w, -0.0 + w * 1.74]; const k = S(t * 5) * 0.3
    e.p = [0, 0.95, 0]; e.fL = [-0.12 - 0.5 * w, 0.09 + 0.12 * w + k * 0.2 * w, -0.45 * w * C(t * 3)]; e.fR = [0.12 + 0.5 * w, 0.09 + 0.12 * w - k * 0.2 * w, 0.45 * w * C(t * 3)]
    e.hR = [0.42, 1.62, -0.24]; e.hL = [-0.42, 1.62, -0.24]
  },
  shuffle(t, e) { // шаффл
    const b = t * 2.2, k = b % 1, s = Math.floor(b) % 2 ? 1 : -1, up = S(PI * k), u = ease(k)
    e.p = [s * 0.04 * up, 0.9 + 0.05 * up, 0]; e.sp = 0.12; e.sy = s * 0.22 * up
    const A = [s * 0.1, 0.09 + up * 0.3, 0.3 - 0.55 * u], B = [-s * 0.1, 0.09, -0.25 + 0.55 * u]
    e.fR = s > 0 ? A : B; e.fL = s > 0 ? B : A; e.hR = [0.36, 1.02 + s * 0.16 * up, -0.28 + s * 0.2 * up]; e.hL = [-0.36, 1.02 - s * 0.16 * up, -0.28 - s * 0.2 * up]
  },
  cheer(t, e) { const k = (t * 1.9) % 1, j = Math.max(0, S(PI * k)) ; e.p = [0, 0.86 + 0.3 * j, 0]; const f = 0.09 + Math.max(0, 0.3 * j - 0.06); e.fL = [-0.14, f, 0.05 + 0.1 * j]; e.fR = [0.14, f, 0.1 * j]; e.hR = [0.3 + 0.06 * S(t * 12), 1.98 + 0.28 * j, -0.05]; e.hL = [-0.3, 1.9 + 0.28 * j, -0.05]; e.sp = -0.08 },
  wave(t, e) { e.p = [0.03 * S(t * 3), 0.94, 0]; e.hR = [0.42 + 0.15 * S(t * 9), 1.88, -0.1]; e.hL = [-0.3, 0.92, 0.02]; e.sr = -0.06; e.hy = 0.1 * S(t * 2) },
  salute(t, e) { const w = ease(sat(t * 3)); e.hR = [lerp(0.3, 0.14, w), lerp(0.95, 1.71, w), lerp(0, -0.13, w)]; e.hL = [-0.24, 0.86, 0.02]; e.sp = -0.06; e.fL = [-0.07, 0.09, 0]; e.fR = [0.07, 0.09, 0] },
  laugh(t, e) { const k = Math.abs(S(t * 9)) * 0.03; e.p = [0, 0.93 - k, 0.06]; e.sp = 0.24 + 0.16 * S(t * 1.6) + k * 2; e.hR = [0.1 + 0.03 * S(t * 9), 1.32, -0.62]; e.hL = [-0.02, 1.08, -0.16]; e.hp = 0.2 + k * 4 },
  come(t, e) { const k = 0.5 + 0.5 * S(t * 7); e.sr = 0.05; e.hR = [0.26, 1.22 + 0.16 * k, -0.52 + 0.2 * k]; e.hL = [-0.27, 1.0, 0.1]; e.fR = [0.16, 0.09, -0.2]; e.fL = [-0.14, 0.09, 0.14]; e.sp = -0.1; e.hp = -0.12 },
  flip(t, e) { // сальто назад, раз в две секунды
    const k = (t % 2) / 0.95; if (k < 1) { const j = S(PI * k); e.root = [-ease(k) * TAU, 0, 0, j * 1.15]; const c = S(PI * k); e.p = [0, 0.95, 0]; e.fL = [-0.1, 0.09 + 0.45 * c, -0.3 * c]; e.fR = [0.1, 0.09 + 0.45 * c, -0.3 * c]; e.hR = [0.2, 1.0, -0.42 * c]; e.hL = [-0.2, 1.0, -0.42 * c] } else { const q = S(PI * sat((k - 1) * 3)) * 0.2; e.p = [0, 0.95 - q, 0]; e.hR = [0.5, 1.2 + q, -0.1]; e.hL = [-0.5, 1.2 + q, -0.1] }
  },
  zen(t, e) { // медитация в воздухе
    const w = ease(sat(t / 0.8)); e.p = [0, lerp(0.95, 0.88 + 0.07 * S(t * 1.6), w), 0]; e.fL = [lerp(-0.12, 0.26, w), lerp(0.09, 0.7, w), -0.26 * w]; e.fR = [lerp(0.12, -0.26, w), lerp(0.09, 0.74, w), -0.34 * w]; e.kn = w; e.hL = [-0.42, lerp(0.9, 0.95, w), -0.24 * w]; e.hR = [0.42, lerp(0.9, 0.95, w), -0.24 * w]; e.root = [0, 0, t * 0.5 * w, 0]
  },
}
export const EMOTE_LIST = ['hopak', 'sirtaki', 'robot', 'spin', 'shuffle', 'flip', 'zen', 'cheer', 'wave', 'salute', 'laugh', 'come']

const Fw = M(), Fc = M(), Fh = M(), Fp = M(), Ww = M(), tA = M(), R0 = M()
const FL = M(), FR = M()
const T1 = [0, 0, 0], T2 = [0, 0, 0]

// Поза бойца. cam: камера первого лица {x,y,z,yaw,pitch}, тогда оружие и плечи держатся за неё.
export function pose(a, an, dt, world, cam, near) {
  const P = an.P, W = a.w[a.cur], G = GUNS[W.id], d = W.d
  const v = Math.hypot(a.vx, a.vz), foot = a.mode === 'foot'
  if (!an.init) { an.init = true; an.ly = a.yaw; an.y = a.y }
  // --- сглаженные состояния ---
  an.v = damp(an.v, foot ? v : 0, 12, dt)
  an.air = damp(an.air, foot && !a.ground ? 1 : 0, 11, dt); an.sl = damp(an.sl, a.slide > 0 ? 1 : 0, 13, dt)
  an.drop = damp(an.drop, a.mode === 'drop' && !a.chute ? 1 : 0, 6, dt); an.chute = damp(an.chute, a.mode === 'drop' && a.chute ? 1 : 0, 7, dt)
  an.em = damp(an.em, a.emote ? 1 : 0, 9, dt); if (a.emote) an.emK = a.emote
  an.seat = a.mode === 'veh' ? 1 : 0; an.sprint = damp(an.sprint, a.sprint ? 1 : 0, 9, dt)
  // пружины приземления и отдачи: мелким шагом, иначе при 10-15 кадрах в секунду они улетают в бесконечность
  for (let n = Math.ceil(dt * 100), h = dt / n, i = 0; i < n; i++) { an.sqv += (-an.sq * 190 - an.sqv * 17) * h; an.sq += an.sqv * h; an.kv += (-an.kick * 420 - an.kv * 30) * h; an.kick += an.kv * h }
  an.hitX = damp(an.hitX, 0, 9, dt); an.hitZ = damp(an.hitZ, 0, 9, dt); an.flash = damp(an.flash, 0, 12, dt)
  an.swingT += dt; an.throwT += dt
  const cr = a.cr, sneak = damp(an.sn || 0, a.sneak ? 1 : 0, 8, dt); an.sn = sneak
  // --- низ тела смотрит туда, куда бежим ---
  if (v > 0.6 && foot) {
    let q = wrap(Math.atan2(-a.vx, -a.vz) - a.yaw); if (Math.abs(q) > 1.8) q = wrap(q + PI)
    an.ly = angDamp(an.ly, a.yaw + clamp(q, -1.1, 1.1) * (a.sprint ? 1 : 0.75), 11, dt); an.turn = 0
  } else { const q = wrap(a.yaw - an.ly); if (Math.abs(q) > 0.9 || a.mode !== 'foot' || a.emote) an.turn = 0.3; if (an.turn > 0) { an.turn -= dt; an.ly = angDamp(an.ly, a.yaw, 9, dt) } if (Math.abs(wrap(a.yaw - an.ly)) > 1.3) an.ly = a.yaw - clamp(wrap(a.yaw - an.ly), -1.3, 1.3) }
  // на мотоцикле, квадроцикле и за пулемётом тело смотрит по технике, а не по прицелу
  const vk = a.veh && a.veh.kind, bike = vk === 'moto' || vk === 'quad'
  if (bike) an.ly = a.veh.yaw; else if (vk === 'nest') an.ly = a.veh.yaw + a.veh.ty
  const pr = foot ? a.pr || 0 : 0 // лёжа
  if (pr > 0.3) an.ly = angDamp(an.ly, a.yaw, 10, dt)
  const ly = an.ly, cl = C(ly), sl = S(ly)
  // лежащее тело повторяет уклон земли
  const slope = pr > 0.01 && near ? clamp(Math.atan2(world.ground(a.x - sl * 0.7, a.z - cl * 0.7, a.y + 0.8, 0.02) - world.ground(a.x + sl * 0.7, a.z + cl * 0.7, a.y + 0.8, 0.02), 1.4), -0.45, 0.45) : 0
  const tip = (1.45 - slope) * pr
  const lx = a.vx * cl - a.vz * sl, lz = -a.vx * sl - a.vz * cl // вправо, вперёд
  const mv = an.mv = damp(an.mv, foot && a.ground && !a.slide ? sat(v / 1.1) : 0, 14, dt)
  const vv = Math.max(an.v, 0.01), dl = Math.hypot(lx, lz) || 1, dx = lx / dl, dz = -lz / dl
  const SL = lerp(0.5, 1.9, sat((vv - 0.6) / 6.6)) * lerp(1, 0.72, cr)
  an.ph = (an.ph + (vv * dt) / (2 * SL) + (an.turn > 0 ? dt * 1.6 : 0)) % 1
  const run = sat((vv - 2.6) / 4.6), st = lerp(0.62, 0.32, run)
  // --- эмоция ---
  let em = null
  if (an.em > 0.02 && an.emK) { em = E; Object.assign(E, { p: [0, 0.95, 0], py: 0, pr: 0, sp: 0, sy: 0, sr: 0, hy: 0, hp: 0, hL: [-0.3, 0.95, -0.05], hR: [0.3, 0.95, -0.05], fL: [-0.13, 0.09, 0], fR: [0.13, 0.09, 0], root: null, kn: 0 }); EMOTES[an.emK](a.emoteT, E) }
  const k = an.em, w1 = 1 - k
  // --- стопы ---
  const hgt = lerp(lerp(0.95, 0.83, sneak), 0.54, cr)
  const D = 2 * SL * st, lift = lerp(0.1, 0.24, run) + sneak * 0.08
  const feet = [T1, T2], pitch = [0, 0]
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, q = (an.ph + (i ? 0.5 : 0)) % 1, f = feet[i]
    let off, y = 0, pt = 0
    if (q < st) { const u = q / st; off = D * (0.5 - u); if (u > 0.68) { const h = (u - 0.68) / 0.32; pt = -h * 0.75 * (0.4 + run); y = h * 0.05 } else if (u < 0.15) pt = 0.25 * (1 - u / 0.15) } else {
      const u = (q - st) / (1 - st); off = D * (ease(u) - 0.5); y = S(PI * u) * lift + S(PI * Math.min(1, u * 1.7)) * run * 0.3; pt = lerp(-0.95 * (0.4 + run), 0.28, ease(u))
    }
    const bx = s * (0.105 + cr * 0.05), bz = i ? 0.13 + cr * 0.1 : -0.13 - cr * 0.1
    f[0] = lerp(s * 0.13, bx, mv) + dx * off * mv; f[1] = 0.09 + y * mv; f[2] = lerp(bz, 0, mv) + dz * off * mv
    pitch[i] = pt * mv
    if (an.turn > 0 && mv < 0.3) f[1] += Math.max(0, S((an.ph + i * 0.5) * TAU)) * 0.07
    // рельеф под каждой стопой
    if (near && foot && a.ground && k < 0.3 && an.sl < 0.3) { const wx = a.x + f[0] * cl + f[2] * sl, wz = a.z - f[0] * sl + f[2] * cl, h = clamp(world.ground(wx, wz, a.y + 0.2, 0.02) - a.y, -0.34, 0.4); const key = i ? 'foR' : 'foL'; an[key] = damp(an[key], h, 18, dt); f[1] += an[key] } else { an.foL = damp(an.foL, 0, 9, dt); an.foR = damp(an.foR, 0, 9, dt) }
    if (an.air > 0.01) { const ax = s * 0.14, ay = i ? 0.42 : 0.3, az = i ? 0.24 : -0.2, w = an.air * (a.vy > -2 ? 1 : 0.6); f[0] = lerp(f[0], ax, w); f[1] = lerp(f[1], ay, w); f[2] = lerp(f[2], az, w); pitch[i] = lerp(pitch[i], -0.5, w) }
    if (an.sl > 0.01) { f[0] = lerp(f[0], i ? 0.2 : -0.12, an.sl); f[1] = lerp(f[1], i ? 0.1 : 0.14, an.sl); f[2] = lerp(f[2], i ? -0.05 : -0.86, an.sl); pitch[i] = lerp(pitch[i], i ? -1.1 : 0.7, an.sl) }
    if (an.drop > 0.01) { const w = an.drop; f[0] = lerp(f[0], s * 0.34, w); f[1] = lerp(f[1], 0.22 + 0.05 * S(a.y * 0.3 + i), w); f[2] = lerp(f[2], 0.3, w); pitch[i] = lerp(pitch[i], -1, w) }
    if (an.chute > 0.01) { const w = an.chute, sw = S(a.y * 0.35 + i * 2) * 0.1; f[0] = lerp(f[0], s * 0.13, w); f[1] = lerp(f[1], 0.12, w); f[2] = lerp(f[2], sw + (i ? 0.1 : -0.06), w); pitch[i] = lerp(pitch[i], -0.6, w) }
    if (pr > 0.01) { f[0] = lerp(f[0], s * 0.22, pr); f[1] = lerp(f[1], 0.1, pr); f[2] = lerp(f[2], S(an.ph * TAU + i * PI) * 0.2 * sat(v), pr); pitch[i] = lerp(pitch[i], -1.1, pr) } // ползёт: ноги вытянуты назад
    if (an.seat) { f[0] = s * 0.17; f[1] = 0.2; f[2] = -0.62; pitch[i] = 0.2 }
    if (em) { const t = i ? em.fR : em.fL; f[0] = lerp(f[0], t[0], k); f[1] = lerp(f[1], t[1], k); f[2] = lerp(f[2], t[2], k); pitch[i] = lerp(pitch[i], t[1] > 0.14 ? -0.4 : 0, k) }
  }
  // --- таз и спина ---
  const bob = Math.abs(S(an.ph * TAU + 0.6)) * lerp(0.03, 0.075, run) * mv
  // выглядывает из-за угла: корпус уходит вбок вместе с глазами, ноги делают полшага
  const peek = foot ? (a.lx * Math.cos(a.yaw) - a.lz * Math.sin(a.yaw)) * w1 : 0
  for (const f of feet) f[0] += peek * 0.3
  let px = S(an.ph * TAU) * 0.02 * mv + peek * 0.68, py = hgt - 0.045 * mv * (1 - cr) + bob - an.sq + Math.min(0, Math.min(an.foL, an.foR)) * 0.9, pz = 0.03 * cr
  let sp = lerp(lerp(0.07, 0.3, sneak), 0.42, cr) + run * lerp(0.1, 0.2, an.sprint) * (lz >= 0 ? 1 : -0.5) + an.sq * 0.9, sr = clamp(-lx * 0.022, -0.16, 0.16) * w1 - (a.mode === 'foot' ? (a.lean || 0) * 0.36 : 0) * w1
  py += an.air * 0.04
  py = lerp(py, 0.33, an.sl); sp = lerp(sp, -0.62, an.sl); pz = lerp(pz, 0.12, an.sl)
  sp = lerp(sp, 0.05, an.drop); sp = lerp(sp, 0.02, an.chute); if (an.seat) { py = 0.42; sp = -0.12; pz = 0.02 }
  px = lerp(px, 0, pr); py = lerp(py, 0.95, pr); sp = lerp(sp, 0.08, pr); pz = lerp(pz, 0, pr)
  const aimY = wrap(a.yaw - ly), aimP = a.pitch
  const hold = G.melee ? 'melee' : d.dual ? 'dual' : G.pistol ? 'pistol' : G.shoulder ? 'shoulder' : G.hipY ? 'low' : 'rifle'
  let cy = aimY + (hold === 'rifle' || hold === 'low' ? -0.4 : hold === 'shoulder' ? -0.25 : hold === 'melee' ? -0.35 : -0.08) * (1 - an.sprint) * (1 - an.sl * 0.5) + S(an.ph * TAU) * 0.13 * mv * (0.4 + run)
  const free = Math.max(an.drop, an.chute * (a.shotT > 0 && an.fw > 0 ? 0 : 1)); cy = lerp(cy, 0, Math.max(free, an.seat, pr))
  if (em) { px = lerp(px, em.p[0], k); py = lerp(py, em.p[1], k); pz = lerp(pz, em.p[2], k); sp = lerp(sp, em.sp, k); sr = lerp(sr, em.sr, k); cy = lerp(cy, em.sy, k) }
  sp -= an.hitZ * 0.3; sr += an.hitX * 0.3
  const pYaw = aimY * 0.25 * w1 - S(an.ph * TAU) * 0.12 * mv
  rot(Fp, pYaw, sp * 0.35, sr + (em ? em.pr * k : 0))
  const bend = sp + (foot || an.chute > 0.5 ? -aimP * 0.32 * w1 * (1 - pr) : 0)
  rot(Fc, cy, -bend, sr)
  set(P, 0, px, py, pz)
  // позвоночник: направление «вверх» груди
  const ux = Fc[3] * 0.6 + Fp[3] * 0.4, uy = Fc[4], uz = Fc[5] * 0.75 + Fp[5] * 0.25, ul = Math.hypot(ux, uy, uz)
  const chx = px + (ux / ul) * SPINE, chy = py + (uy / ul) * SPINE, chz = pz + (uz / ul) * SPINE
  set(P, 1, chx, chy, chz)
  let hy = clamp(aimY, -1.35, 1.35), hp = aimP * 0.85; if (em) { hy = lerp(hy, em.hy, k); hp = lerp(hp, -em.hp, k) } hp = lerp(hp, 0.5, an.drop * 0.6) + 1.35 * pr
  rot(Fh, hy, clamp(hp, -0.9, 0.9 + 0.6 * pr), a.ads * -0.09 * w1)
  set(P, 2, chx + Fc[3] * NECK * 0.9 + Fh[3] * 0.03 - Fh[6] * 0.035, chy + Fc[4] * NECK * 0.9 + 0.03, chz + Fc[5] * NECK * 0.9 + Fh[5] * 0.03 - Fh[8] * 0.035)
  // --- оружие ---
  const wt = an.wp, tg = WT; const ads = a.ads, sy0 = G.sight[1]
  if (hold === 'rifle') { put(tg, 0.12, -0.17, -0.27, 0.03, 0, 0); mixTo(tg, ads, 0.055, 0.262 - sy0, -0.2 - (G.stock || 0.25) * 0.12, 0.0, 0, 0) } else if (hold === 'pistol') { put(tg, 0.05, -0.08, -0.42, 0.02, 0, 0); mixTo(tg, ads, 0.0, 0.25 - sy0, -0.47, 0, 0, 0) } else if (hold === 'dual') { put(tg, 0.17, -0.07, -0.4, 0, 0, 0); mixTo(tg, ads, 0.12, 0.08, -0.46, 0, 0, 0) } else if (hold === 'shoulder') { put(tg, 0.17, 0.0, -0.13, 0.0, 0.06, 0); mixTo(tg, ads, 0.15, 0.03, -0.13, 0, 0, 0) } else if (hold === 'low') { put(tg, 0.17, G.hipY, -0.16, 0.03, 0, 0) } else { put(tg, 0.23, -0.3, -0.34, 0.2, -0.75, -0.25) }
  const spw = an.sprint * (1 - sat(an.throwing))
  if (hold === 'melee') mixTo(tg, spw, 0.3, -0.42, -0.02, 0, -1.9, 0.1)
  else if (hold === 'pistol' || hold === 'dual') mixTo(tg, spw, 0.15, -0.2, -0.24, 0.1, 0.9, 0)
  else if (hold === 'shoulder' || hold === 'low') mixTo(tg, spw, 0.14, -0.32, -0.14, 0.5, -0.3, 0)
  else mixTo(tg, spw, 0.06, -0.2 + S(an.ph * TAU * 2) * 0.018, -0.24, 1.0, -0.32, 0.12)
  mixTo(tg, sneak * (1 - ads) * 0.8, 0.09, -0.22, -0.22, 0.35, -0.3, 0.1)
  if (a.swap > 0) mixTo(tg, sat(a.swap / 0.3), 0.18, -0.55, -0.1, 0.2, -1.1, 0)
  let ru = 0
  if (a.reload > 0) { ru = 1 - a.reload / a.reloadMax; const q = smooth(0, 0.12, ru) * (1 - smooth(0.9, 1, ru)); mixTo(tg, q * 0.8, 0.12, -0.15, -0.22, 0.1, 0.38, hold === 'pistol' ? 0.2 : 0.42) }
  // вытянуть ствол при спуске под куполом
  if (!cam) mixTo(tg, pr, 0.09, -0.08, -0.4, 0, 0, 0)
  const kk = dt > 0 ? 1 - Math.exp(-dt * (a.reload > 0 ? 13 : 16)) : 1
  for (let i = 0; i < 6; i++) wt[i] += (tg[i] - wt[i]) * kk
  let wx = wt[0], wy = wt[1], wz = wt[2] + an.kick * 0.075, wry = wt[3], wrx = wt[4] + an.kick * 0.09, wrz = wt[5]
  const breathe = S(performanceT * 1.7 + a.id) * 0.004; wy += breathe + (1 - ads) * S(an.ph * TAU * 2) * 0.012 * mv; wx += (1 - ads) * S(an.ph * TAU) * 0.012 * mv
  // удар
  let sw = -1
  if (an.swingT < 0.42) { sw = an.swingT / 0.42; if (hold === 'melee') { const u = ease(sat(sw * 1.7)), b = an.alt ? -1 : 1; wrx = lerp(0.5, -1.75, u); wrz = lerp(-1.25, 1.35, u) * b; wx = lerp(0.42, -0.18, u) * b; wy = lerp(0.12, -0.3, u); wz = -0.42 - 0.16 * S(PI * u); const f = smooth(0.62, 1, sw); wrx = lerp(wrx, wt[4], f); wrz = lerp(wrz, wt[5], f); wx = lerp(wx, wt[0], f); wy = lerp(wy, wt[1], f); wz = lerp(wz, wt[2], f) } else { const u = S(PI * ease(sw)); wry += u * 1.15; wz -= u * 0.26; wrx += u * 0.35; wy += u * 0.08 } }
  // рамка прицела: у первого лица это камера
  let ox, oy, oz
  if (cam) {
    rot(Fw, wrap(cam.yaw - ly), cam.pitch, 0)
    const ex = cam.x - a.x, ez = cam.z - a.z, qx = ex * cl - ez * sl, qz = ex * sl + ez * cl, qy = cam.y - a.y
    // положение относительно глаз
    const hx = hold === 'melee' ? 0.24 : hold === 'dual' ? 0.17 : 0.125, bobx = S(an.ph * TAU) * 0.009 * mv * (1 - ads * 0.85), boby = Math.abs(C(an.ph * TAU)) * -0.012 * mv * (1 - ads * 0.85)
    const fx = lerp(hx + (wt[0] - 0.12) * 0.5, 0, ads) + bobx + cam.sx * (1 - ads * 0.7), fy = lerp((hold === 'low' ? -0.3 : hold === 'shoulder' ? -0.14 : -0.155) + (wt[1] + 0.17) * (hold === 'rifle' ? 0.45 : 0), -sy0, ads) + boby + cam.sy * (1 - ads * 0.7) + breathe * (1 - ads) - an.sq * 0.3, fz = lerp(hold === 'pistol' || hold === 'dual' ? -0.42 : hold === 'low' ? -0.32 : -0.33, hold === 'pistol' ? -0.36 : -0.21, ads) + an.kick * 0.05
    if (hold === 'melee') { wx = (sw >= 0 ? wx : 0.24); wy = (sw >= 0 ? wy - 0.05 : -0.24); wz = Math.min(wz, -0.45) } else { wx = fx; wy = fy; wz = fz }
    ox = qx + Fw[0] * wx + Fw[3] * wy + Fw[6] * wz; oy = qy + Fw[1] * wx + Fw[4] * wy + Fw[7] * wz; oz = qz + Fw[2] * wx + Fw[5] * wy + Fw[8] * wz
    wry += cam.sx * 0.5; if (hold !== 'melee') wrx += cam.sy * 0.4 - an.kick * 0.03
    // плечи у камеры
    set(P, 1, qx - Fw[3] * 0.0 + Fw[6] * 0.16, qy - 0.25, qz + Fw[8] * 0.16); rot(Fc, wrap(cam.yaw - ly) - 0.2, cam.pitch * 0.45, 0)
  } else { rot(Fw, aimY, aimP * (hold === 'melee' ? 0.4 : 1) + tip, 0); const bx = P[3], by = P[4], bz = P[5]; ox = bx + Fw[0] * wx + Fw[3] * wy + Fw[6] * wz; oy = by + Fw[1] * wx + Fw[4] * wy + Fw[7] * wz; oz = bz + Fw[2] * wx + Fw[5] * wy + Fw[8] * wz }
  mul(Ww, Fw, rot(tA, wry, wrx, wrz))
  // --- плечи ---
  const cx = P[3], cyy = P[4], cz = P[5], shw = 0.215
  for (const [i, s] of [[3, -1], [6, 1]]) set(P, i, cx + Fc[0] * shw * s - Fc[3] * 0.02, cyy + Fc[1] * shw * s - Fc[4] * 0.02, cz + Fc[2] * shw * s - Fc[5] * 0.02)
  // --- кисти ---
  const at = (o, x, y, z) => { o[0] = ox + Ww[0] * x + Ww[3] * y + Ww[6] * z; o[1] = oy + Ww[1] * x + Ww[4] * y + Ww[7] * z; o[2] = oz + Ww[2] * x + Ww[5] * y + Ww[8] * z; return o }
  const f = G.fore
  if (hold === 'melee') { at(HR, 0, -0.03, 0.05); at(HL, 0, -0.03, 0.05) } else { at(HR, 0.012, -0.075, 0.075); at(HL, f[0] - 0.02, f[1] - 0.06, f[2] + 0.05) }
  let leftFree = false
  if (hold === 'melee' && (W.id === 'blade' || W.id === 'katana')) { HL[0] = cx - 0.32 - S(an.ph * TAU) * 0.05; HL[1] = cyy - 0.42; HL[2] = cz - 0.16 + S(an.ph * TAU) * 0.25 * mv * run; leftFree = true } else if (hold === 'melee') at(HL, 0, 0.2, 0.05)
  if (hold === 'dual') { // второй ствол зеркально
    const lx2 = -wx, X = cam ? 1 : 0; HL[0] = ox - Fw[0] * 2 * wx; HL[1] = oy - Fw[1] * 2 * wx; HL[2] = oz - Fw[2] * 2 * wx; an.l2 = [HL[0], HL[1], HL[2]]; HL[0] += Ww[3] * -0.075 + Ww[6] * 0.075; HL[1] += Ww[4] * -0.075 + Ww[7] * 0.075; HL[2] += Ww[5] * -0.075 + Ww[8] * 0.075; void lx2; void X
  }
  if (a.reload > 0 && hold !== 'dual') {
    // левая рука: магазин, подсумок, магазин, затвор
    const mg = at(H3, G.mag[0], G.mag[1] - 0.09, G.mag[2] + 0.03), b = H4; b[0] = P[0] - 0.24; b[1] = P[1] + 0.05; b[2] = P[2] - 0.08
    const path = (x, y, u) => { for (let i = 0; i < 3; i++) HL[i] = lerp(x[i], y[i], ease(u)) }, fo = [HL[0], HL[1], HL[2]]
    if (ru < 0.2) path(fo, mg, ru / 0.2); else if (ru < 0.42) path(mg, b, (ru - 0.2) / 0.22); else if (ru < 0.68) path(b, mg, (ru - 0.42) / 0.26); else if (ru < 0.84) path(mg, at(H4, 0.05, 0.08, -0.02), (ru - 0.68) / 0.16); else path(at(H4, 0.05, 0.08, -0.02), fo, (ru - 0.84) / 0.16)
  }
  if (G.pump && a.fireT > 0 && a.reload <= 0) { const u = S(PI * sat((a.fireT - 0.1) / 0.45)) * 0.09; HL[0] += Ww[6] * u; HL[1] += Ww[7] * u; HL[2] += Ww[8] * u }
  // бросок гранаты правой рукой
  const cooking = a.cook > 0 && a.throwT <= 0 || (a.throwT > 0.22 && a.throwK); an.throwing = damp(an.throwing, cooking || an.throwT < 0.34 ? 1 : 0, 15, dt)
  an.nade = cooking ? a.nk : null
  if (an.throwing > 0.02) {
    const u = an.throwT < 0.34 ? ease(an.throwT / 0.34) : 0, B0 = cam ? [cx, cyy + 0.02, cz] : [cx, cyy, cz]
    const tx = lerp(0.34, 0.1, u), ty = lerp(0.2, 0.05, u) + S(PI * u) * 0.24, tz = lerp(0.22, -0.58, u)
    for (let i = 0; i < 3; i++) HR[i] = lerp(HR[i], B0[i] + Fw[i] * tx + Fw[3 + i] * ty + Fw[6 + i] * tz, an.throwing)
  }
  if (free > 0.01) { // свободное падение и стропы
    const w = free, wob = S(a.y * 0.4) * 0.06
    const R = an.drop > an.chute ? [0.62, 1.52 + wob, 0.12] : [0.27, 1.98, -0.03], L = an.drop > an.chute ? [-0.62, 1.52 - wob, 0.12] : [-0.27, 1.98, -0.03]
    for (let i = 0; i < 3; i++) { HR[i] = lerp(HR[i], R[i], w); HL[i] = lerp(HL[i], L[i], w) }
  }
  if (an.seat) { const k = a.veh && a.veh.kind, bar = k === 'moto' || k === 'quad', x = bar ? 0.34 : k === 'nest' ? 0.11 : 0.16, y = bar ? 0.6 : 0.86, z = bar ? -0.62 : k === 'nest' ? -0.5 : -0.42; HR[0] = x; HR[1] = y; HR[2] = z; HL[0] = -x; HL[1] = y; HL[2] = z }
  if (em) for (let i = 0; i < 3; i++) { HR[i] = lerp(HR[i], em.hR[i], k); HL[i] = lerp(HL[i], em.hL[i], k) }
  const RP = cam ? [0.75, -0.85, 0.3] : [0.62, -0.78, 0.2], LP = cam ? [-0.5, -0.9, 0.2] : [-0.45, -0.85, 0.12]
  const pol = (q, o) => { for (let i = 0; i < 3; i++) o[i] = Fc[i] * q[0] + Fc[3 + i] * q[1] + Fc[6 + i] * q[2]; return o }
  if (k > 0.4 || free > 0.5) { RP[0] = 0.5; RP[1] = -0.6; RP[2] = 0.6; LP[0] = -0.5; LP[1] = -0.6; LP[2] = 0.6 }
  if (an.throwing > 0.4) { RP[0] = 1; RP[1] = -0.2; RP[2] = 0.3 }
  if (pr > 0.5 && !cam) { RP[0] = 0.8; RP[1] = -0.3; RP[2] = -0.5; LP[0] = -0.8; LP[1] = -0.3; LP[2] = -0.5 } // локти в землю
  ik(P, 6, HR, UA, FA, pol(RP, H3)); ik(P, 3, HL, UA, FA, pol(LP, H3))
  // --- ноги ---
  for (const [i, s, ft] of [[9, -1, T1], [12, 1, T2]]) {
    set(P, i, px + Fp[0] * 0.105 * s, py + Fp[1] * 0.105 * s - 0.03, pz + Fp[2] * 0.105 * s)
    const o = 0.12 + cr * 0.3 + an.sl * 0.2 + (em ? em.kn * 1.6 + 0.2 * k : 0) + an.seat * 0.2
    H3[0] = s * o - Fp[6]; H3[1] = 0.15; H3[2] = -1
    ik(P, i, ft, TH, SH, H3)
  }
  rot(FL, (em ? 0.25 : 0.12) + an.seat * 0.1, pitch[0], 0); rot(FR, (em ? -0.25 : -0.12) - an.seat * 0.1, pitch[1], 0)
  // --- поворот всего тела: падение, сальто, вращение ---
  let r0 = 0, r1 = 0, r2 = 0, r3 = 0
  if (an.drop > 0.01) r0 = -1.2 * an.drop
  if (an.chute > 0.01) r1 = S(a.y * 0.22 + a.id) * 0.1 * an.chute
  if (em && em.root) { r0 += em.root[0] * k; r1 += em.root[1] * k; r2 += em.root[2] * k; r3 += em.root[3] * k }
  r0 -= tip
  let R = null
  if (vk === 'buggy' || bike) { rot(R0, 0, a.veh.pitch + (a.veh.wh || 0) * 0.55, a.veh.roll); R = R0 } else if (r0 || r1 || r2) { rot(R0, r2, r0, r1); R = R0 }
  // --- в мир ---
  an.y = a.ground && foot ? damp(an.y, a.y, 22, dt) : a.y; if (Math.abs(an.y - a.y) > 0.5) an.y = a.y
  const gx = a.x, gyy = (cam ? a.y : an.y) + r3, gz = a.z
  let seatX = 0, seatY = 0, seatZ = 0; if (vk === 'buggy') { seatX = -0.36; seatY = 0.02; seatZ = 0.18 } else if (vk === 'moto') { seatY = 0.14; seatZ = 0.3 } else if (vk === 'quad') { seatY = 0.2; seatZ = 0.3 } else if (vk === 'nest') { seatY = 0.14 }
  const pvY = R && !a.veh ? 0.95 : 0
  const yaw3 = (o, x, y, z, stay) => { if (R && !stay) { y -= pvY; const X = R[0] * x + R[3] * y + R[6] * z, Y = R[1] * x + R[4] * y + R[7] * z, Z = R[2] * x + R[5] * y + R[8] * z; x = X; y = Y + pvY - 0.72 * pr; z = Z } o[0] = gx + x * cl + z * sl; o[1] = gyy + y; o[2] = gz - x * sl + z * cl; return o }
  const eyes = cam && pr > 0.01
  for (let i = 0; i < 15; i++) { yaw3(H3, P[i * 3] + seatX, P[i * 3 + 1] + seatY, P[i * 3 + 2] + seatZ + (eyes && (i === 0 || i > 8) ? 0.75 * pr : 0), eyes && i > 0 && i < 9); P[i * 3] = H3[0]; P[i * 3 + 1] = H3[1]; P[i * 3 + 2] = H3[2] }
  const turn = (m, stay) => { if (R && !stay) mul(m, R, m); for (let c = 0; c < 9; c += 3) { const x = m[c], z = m[c + 2]; m[c] = x * cl + z * sl; m[c + 2] = -x * sl + z * cl } }
  turn(Fp); turn(Fc, eyes); turn(Fh, eyes); turn(FL); turn(FR)
  // --- матрица оружия ---
  const back = Math.max(k > 0.3 ? 1 : 0, free > 0.45 ? 1 : 0)
  an.hideW = a.mode === 'veh' ? 1 : 0
  if (back) { // за спину
    rot(tA, 0, PI / 2 - 0.05, 0.5); mul(Ww, Fc, tA); const X = 0.13, Y = -0.22, Z = G.pistol ? 0.27 : 0.29
    ox = P[3] + Fc[0] * X + Fc[3] * Y + Fc[6] * Z; oy = P[4] + Fc[1] * X + Fc[4] * Y + Fc[7] * Z; oz = P[5] + Fc[2] * X + Fc[5] * Y + Fc[8] * Z
  } else {
    if (cooking || an.throwT < 0.34) { // ствол в левой руке, пока правая бросает
      const s2 = an.throwing; ox -= 0.06 * s2; oy -= 0.1 * s2 }
    turn(Ww, eyes); yaw3(H3, ox, oy, oz, eyes); ox = H3[0]; oy = H3[1]; oz = H3[2]
  }
  mat(an.W, Ww, ox, oy, oz)
  if (hold === 'dual' && !back) { yaw3(H3, an.l2[0], an.l2[1], an.l2[2], eyes); mat(an.W2, Ww, H3[0], H3[1], H3[2]); an.dual = 1 } else an.dual = 0
  const mz = G.muzzle, Q = an.dual && an.side ? an.W2 : an.W
  an.mz[0] = Q[12] + Q[0] * mz[0] + Q[4] * mz[1] + Q[8] * mz[2]; an.mz[1] = Q[13] + Q[1] * mz[0] + Q[5] * mz[1] + Q[9] * mz[2]; an.mz[2] = Q[14] + Q[2] * mz[0] + Q[6] * mz[1] + Q[10] * mz[2]
  void leftFree; void R0
}
let performanceT = 0
export const setTime = (t) => { performanceT = t }
const WT = [0, 0, 0, 0, 0, 0], HR = [0, 0, 0], HL = [0, 0, 0], H3 = [0, 0, 0], H4 = [0, 0, 0]
const put = (o, ...v) => { for (let i = 0; i < 6; i++) o[i] = v[i] }
const mixTo = (o, k, ...v) => { if (k > 0) for (let i = 0; i < 6; i++) o[i] += (v[i] - o[i]) * k }
const set = (P, i, x, y, z) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z }
const mat = (o, m, x, y, z) => { o[0] = m[0]; o[1] = m[1]; o[2] = m[2]; o[3] = 0; o[4] = m[3]; o[5] = m[4]; o[6] = m[5]; o[7] = 0; o[8] = m[6]; o[9] = m[7]; o[10] = m[8]; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1 }

// Две кости: начало в суставе i, пишет i+1 и i+2
function ik(P, i, t, l1, l2, pole) {
  const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
  let dx = t[0] - x, dy = t[1] - y, dz = t[2] - z, L = Math.hypot(dx, dy, dz) || 1e-5
  dx /= L; dy /= L; dz /= L
  const m = (l1 + l2) * 0.998; if (L > m) L = m; if (L < 0.12) L = 0.12
  const q = pole[0] * dx + pole[1] * dy + pole[2] * dz
  let nx = pole[0] - dx * q, ny = pole[1] - dy * q, nz = pole[2] - dz * q; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl
  const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c)
  set(P, i + 1, x + (dx * c + nx * s) * l1, y + (dy * c + ny * s) * l1, z + (dz * c + nz * s) * l1)
  set(P, i + 2, x + dx * L, y + dy * L, z + dz * L)
}

// ---------- матрицы костей из позы ----------
let D = null, off = 0
const row3 = (b, X, Y, Z, x, y, z) => { // столбцы X Y Z и начало -> три строки
  let o = off + b * 12
  D[o] = X[0]; D[o + 1] = Y[0]; D[o + 2] = Z[0]; D[o + 3] = x; D[o + 4] = X[1]; D[o + 5] = Y[1]; D[o + 6] = Z[1]; D[o + 7] = y; D[o + 8] = X[2]; D[o + 9] = Y[2]; D[o + 10] = Z[2]; D[o + 11] = z
}
const bx = [0, 0, 0], by = [0, 0, 0], bz = [0, 0, 0]
// сегмент от точки i к точке j; hint: куда смотрит перед (-Z)
function seg(b, P, i, j, hx, hy, hz) {
  let x = P[i * 3] - P[j * 3], y = P[i * 3 + 1] - P[j * 3 + 1], z = P[i * 3 + 2] - P[j * 3 + 2], l = Math.hypot(x, y, z) || 1e-5
  by[0] = x / l; by[1] = y / l; by[2] = z / l
  const q = hx * by[0] + hy * by[1] + hz * by[2]
  x = -(hx - by[0] * q); y = -(hy - by[1] * q); z = -(hz - by[2] * q); l = Math.hypot(x, y, z) || 1e-5
  bz[0] = x / l; bz[1] = y / l; bz[2] = z / l
  bx[0] = by[1] * bz[2] - by[2] * bz[1]; bx[1] = by[2] * bz[0] - by[0] * bz[2]; bx[2] = by[0] * bz[1] - by[1] * bz[0]
  row3(b, bx, by, bz, P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
}
const cols = (b, m, x, y, z) => { let o = off + b * 12; D[o] = m[0]; D[o + 1] = m[3]; D[o + 2] = m[6]; D[o + 3] = x; D[o + 4] = m[1]; D[o + 5] = m[4]; D[o + 6] = m[7]; D[o + 7] = y; D[o + 8] = m[2]; D[o + 9] = m[5]; D[o + 10] = m[8]; D[o + 11] = z }
const zero = (b) => { for (let i = 0; i < 12; i++) D[off + b * 12 + i] = 0 }

export function writeBones(data, row, P, an, fp) {
  D = data; off = row * NB * 12
  cols(0, Fp, P[0], P[1], P[2]); cols(1, Fc, P[3], P[4], P[5]); cols(2, Fh, P[6], P[7], P[8])
  for (let i = 0; i < 3; i++) H3[i] = P[i] * 0.55 + P[3 + i] * 0.45
  const o = off + 15 * 12; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) D[o + r * 4 + c] = (Fp[c * 3 + r] + Fc[c * 3 + r]) * 0.5; D[o + r * 4 + 3] = H3[r] }
  limbs(P, -Fc[6], -Fc[7], -Fc[8], -Fp[6], -Fp[7], -Fp[8], Ww, an.hideW || an.em > 0.3)
  cols(11, FL, P[33], P[34], P[35]); cols(14, FR, P[42], P[43], P[44])
  if (fp) { zero(1); zero(2); zero(15); zero(0) }
}
function limbs(P, cx, cy, cz, px, py, pz) {
  // предплечье смотрит наружу локтем
  const el = (s, e, w) => { const ax = P[e * 3] - (P[s * 3] + P[w * 3]) / 2, ay = P[e * 3 + 1] - (P[s * 3 + 1] + P[w * 3 + 1]) / 2, az = P[e * 3 + 2] - (P[s * 3 + 2] + P[w * 3 + 2]) / 2, l = Math.hypot(ax, ay, az); return l > 0.02 ? [-ax / l, -ay / l, -az / l] : [cx, cy, cz] }
  for (const [s, e, w, a, b, c] of [[3, 4, 5, 3, 4, 5], [6, 7, 8, 6, 7, 8]]) {
    const h = el(s, e, w); seg(a, P, s, e, h[0], h[1], h[2]); seg(b, P, e, w, h[0], h[1], h[2])
    // кисть продолжает предплечье
    const x = P[w * 3] - P[e * 3], y = P[w * 3 + 1] - P[e * 3 + 1], z = P[w * 3 + 2] - P[e * 3 + 2]; Q2[0] = P[w * 3]; Q2[1] = P[w * 3 + 1]; Q2[2] = P[w * 3 + 2]; Q2[3] = Q2[0] + x; Q2[4] = Q2[1] + y; Q2[5] = Q2[2] + z
    seg(c, Q2, 0, 1, h[0], h[1], h[2])
  }
  for (const [h, k, a, t, s] of [[9, 10, 11, 9, 10], [12, 13, 14, 12, 13]]) {
    const ax = P[k * 3] - (P[h * 3] + P[a * 3]) / 2, ay = P[k * 3 + 1] - (P[h * 3 + 1] + P[a * 3 + 1]) / 2, az = P[k * 3 + 2] - (P[h * 3 + 2] + P[a * 3 + 2]) / 2, l = Math.hypot(ax, ay, az)
    const X = l > 0.03 ? ax / l : px, Y = l > 0.03 ? ay / l : py, Z = l > 0.03 ? az / l : pz
    seg(t, P, h, k, X, Y, Z); seg(s, P, k, a, X, Y, Z)
  }
}
const Q2 = new Float32Array(6)

// ---------- тряпичная кукла ----------
const LINKS = [[0, 1, SPINE], [1, 2, NECK], [1, 3, 0.215], [1, 6, 0.215], [3, 6, 0.43], [3, 4, UA], [4, 5, FA], [6, 7, UA], [7, 8, FA], [0, 9, 0.11], [0, 12, 0.11], [9, 12, 0.21], [9, 10, TH], [10, 11, SH], [12, 13, TH], [13, 14, SH], [3, 9, 0.47], [6, 12, 0.47], [3, 12, 0.52], [6, 9, 0.52], [2, 3, 0.31], [2, 6, 0.31]]
const FARS = [[2, 0, 0.6], [9, 11, 0.5], [12, 14, 0.5], [3, 5, 0.22], [6, 8, 0.22], [10, 13, 0.14], [11, 14, 0.16], [5, 0, 0.2], [8, 0, 0.2], [11, 1, 0.55], [14, 1, 0.55]]
const RAD = [0.12, 0.13, 0.13, 0.08, 0.05, 0.05, 0.08, 0.05, 0.05, 0.09, 0.07, 0.07, 0.09, 0.07, 0.07]
export class Ragdoll {
  constructor(P, k, dt = 1 / 60) {
    this.p = Float32Array.from(P); this.o = Float32Array.from(P); this.t = 0; this.still = 0; this.dt = dt
    const f = k.force || 2.4, r = () => Math.random() - 0.5
    for (let i = 0; i < 15; i++) {
      const up = i === 2 || i === 1 || i === 3 || i === 6 ? 1.3 : i > 8 ? 0.5 : 0.9
      const hit = k.head && i === 2 ? 2.2 : 1
      const vx = k.vx * 0.9 + k.dx * f * up * hit + r() * 1.2, vy = k.vy * 0.5 + k.dy * f * up + (k.blast ? 2.5 : 0.6) + r(), vz = k.vz * 0.9 + k.dz * f * up * hit + r() * 1.2
      this.o[i * 3] -= vx * dt; this.o[i * 3 + 1] -= vy * dt; this.o[i * 3 + 2] -= vz * dt
    }
  }
  kick(x, y, z, r, f) { for (let i = 0; i < 15; i++) { const dx = this.p[i * 3] - x, dy = this.p[i * 3 + 1] - y, dz = this.p[i * 3 + 2] - z, l = Math.hypot(dx, dy, dz) || 1; if (l < r) { const k = (1 - l / r) * f * this.dt / l; this.o[i * 3] -= dx * k; this.o[i * 3 + 1] -= (dy + 0.6) * k; this.o[i * 3 + 2] -= dz * k; this.still = 0; this.sleep = false } } }
  step(dt, world) {
    this.t += dt
    if (this.sleep) return
    this.acc = (this.acc || 0) + Math.min(dt, 0.05)
    while (this.acc >= this.dt) { this.acc -= this.dt; this.sub(world) }
  }
  sub(world) {
    const p = this.p, o = this.o, g = 15 * this.dt * this.dt
    let mv = 0
    for (let i = 0; i < 45; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; const vx = (x - o[i]) * 0.992, vy = (y - o[i + 1]) * 0.992, vz = (z - o[i + 2]) * 0.992; mv += Math.abs(vx) + Math.abs(vy) + Math.abs(vz); o[i] = x; o[i + 1] = y; o[i + 2] = z; p[i] = x + vx; p[i + 1] = y + vy - g; p[i + 2] = z + vz }
    for (let it = 0; it < 5; it++) {
      for (const [a, b, L] of LINKS) this.link(a, b, L, 0)
      for (const [a, b, L] of FARS) this.link(a, b, L, 1)
      for (let i = 0; i < 15; i++) {
        const k = i * 3, h = world.ground(p[k], p[k + 2], o[k + 1] + 0.05, 0) + RAD[i]
        if (p[k + 1] < h) { p[k + 1] = h; o[k] = lerp(o[k], p[k], 0.22); o[k + 2] = lerp(o[k + 2], p[k + 2], 0.22); if (o[k + 1] > p[k + 1] + 0.01) o[k + 1] = p[k + 1] }
      }
    }
    if (this.t < 2.5) for (const i of [0, 1, 2]) { const e = PU; e.x = p[i * 3]; e.y = p[i * 3 + 1] - 0.6; e.z = p[i * 3 + 2]; const x = e.x, z = e.z; world.push(e, 0.16, 0.7); p[i * 3] += e.x - x; p[i * 3 + 2] += e.z - z }
    if (mv < 0.02) { if (++this.still > 25) this.sleep = true } else this.still = 0
  }
  link(a, b, L, min) {
    const p = this.p, i = a * 3, j = b * 3; const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.hypot(dx, dy, dz) || 1e-5
    if (min && l > L) return
    const k = ((l - L) / l) * 0.5; p[i] += dx * k; p[i + 1] += dy * k; p[i + 2] += dz * k; p[j] -= dx * k; p[j + 1] -= dy * k; p[j + 2] -= dz * k
  }
  write(data, row, sink = 0) {
    D = data; off = row * NB * 12
    const p = this.p; let P = p
    if (sink) { P = RP; for (let i = 0; i < 45; i++) P[i] = p[i] - (i % 3 === 1 ? sink : 0) }
    const fr = (m, a, b, c, d) => { // Y: b-a, X: d-c
      let yx = P[b * 3] - P[a * 3], yy = P[b * 3 + 1] - P[a * 3 + 1], yz = P[b * 3 + 2] - P[a * 3 + 2], l = Math.hypot(yx, yy, yz) || 1; yx /= l; yy /= l; yz /= l
      let xx = P[d * 3] - P[c * 3], xy = P[d * 3 + 1] - P[c * 3 + 1], xz = P[d * 3 + 2] - P[c * 3 + 2]; const q = xx * yx + xy * yy + xz * yz; xx -= yx * q; xy -= yy * q; xz -= yz * q; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l
      m[0] = xx; m[1] = xy; m[2] = xz; m[3] = yx; m[4] = yy; m[5] = yz; m[6] = xy * yz - xz * yy; m[7] = xz * yx - xx * yz; m[8] = xx * yy - xy * yx
    }
    fr(Fp, 0, 1, 9, 12); fr(Fc, 0, 1, 3, 6); fr(Fh, 1, 2, 3, 6)
    cols(0, Fp, P[0], P[1], P[2]); cols(1, Fc, P[3], P[4], P[5]); cols(2, Fh, P[6], P[7], P[8])
    const o = off + 15 * 12; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) D[o + r * 4 + c] = Fc[c * 3 + r]; D[o + r * 4 + 3] = P[r] * 0.55 + P[3 + r] * 0.45 }
    limbs(P, -Fc[6], -Fc[7], -Fc[8], -Fp[6], -Fp[7], -Fp[8])
    for (const [b, k, a] of [[11, 10, 11], [14, 13, 14]]) { Q2[0] = P[a * 3]; Q2[1] = P[a * 3 + 1]; Q2[2] = P[a * 3 + 2]; Q2[3] = Q2[0] * 2 - P[k * 3]; Q2[4] = Q2[1] * 2 - P[k * 3 + 1]; Q2[5] = Q2[2] * 2 - P[k * 3 + 2]; seg(b, Q2, 0, 1, -Fp[6], -Fp[7], -Fp[8]) }
  }
}
const RP = new Float32Array(45), PU = { x: 0, y: 0, z: 0 }
