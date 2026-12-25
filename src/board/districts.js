import { AdditiveBlending, Color, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RGBAFormat, SRGBColorSpace, TextureLoader, Vector3, Vector4 } from 'three'
import { DISTRICTS, rad, toWorld } from './layout.js'
import { Kit, M, shapes } from './kit.js'
import { hullMaterial } from './materials.js'
import { BEZ, bezier, cardFlow, chatScreen, contact, domes, fxMaterial, glowLines, hullSwarm, instanced, radar, scanPlane } from './fx.js'
import { solid } from './core.js'
import vaultLogo from './vault-logo.webp?url'
import cipherIcon from './cipher-icon.webp?url'

const X = [1, 0, 0], Y = [0, 1, 0], NZ = [0, 0, -1]
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const out = (t) => 1 - (1 - clamp(t)) ** 3
const seg = (t, a, b) => clamp((t - a) / (b - a))
const TOP = 1.06 // верх подставки

// Подставка каждого района: большая микросхема на ножках.
function platform(k, half = 8, base = M.epoxy) {
  k.box(half * 2, 0.78, half * 2, base, { y: 0.28, bevel: 0.2 })
  k.box(half * 2 - 0.7, 0.03, half * 2 - 0.7, { c: '#15151b', rough: 0.36 }, { y: TOP - 0.02, bevel: 0 })
  for (let s = 0; s < 4; s++) k.at(0, 0, 0, () => {
    for (let i = 0; i < 16; i++) {
      const x = -half + 1 + (i * (half * 2 - 2)) / 15
      k.box(0.32, 0.1, 0.55, M.tin, { x, y: 0.56, z: half + 0.24, bevel: 0 })
      k.box(0.32, 0.6, 0.1, M.tin, { x, y: 0.03, z: half + 0.48, bevel: 0 })
      k.box(0.32, 0.08, 0.5, M.tin, { x, y: 0.02, z: half + 0.72, bevel: 0 })
    }
    k.box(half * 2 - 1.2, 0.05, 0.07, M.neon, { y: TOP, z: half - 0.42, bevel: 0 })
  }, { ry: (s * Math.PI) / 2 })
  k.cyl(0.3, 0.02, 16, M.gun, { x: -half + 1.1, y: TOP, z: half - 1.1 })
}

function base(ctx, d) {
  const g = new Group()
  g.position.set(d.pos[0], 0, d.pos[1]); g.rotation.y = rad(d.yaw)
  const mats = []
  const hull = (o = {}) => {
    const m = hullMaterial(ctx.U, { tint: d.color, ...o }); setup(m); return m
  }
  const setup = (m) => {
    const o = m.uniforms.uOrigin.value
    o.isVector4 ? o.set(d.pos[0], 0, d.pos[1], 0) : o.set(d.pos[0], 0, d.pos[1])
    if (m.uniforms.uLamp) { const [x, y, z] = toWorld(d, [0, 6, 3]); m.uniforms.uLamp.value.set(x, y, z, 1) ; m.uniforms.uTint.value.set(...new Color(d.color).toArray(), 0.37) }
    mats.push(m)
    return m
  }
  const add = (m, parent = g) => { parent.add(m); if (m.material.uniforms && !mats.includes(m.material) && m.material !== ctx.labels.mat) setup(m.material); return m }
  const lampAt = (x, y, z) => { const p = toWorld(d, [x, y, z]); mats.forEach((m) => m.uniforms.uLamp && m.uniforms.uLamp.value.set(...p, m.uniforms.uLamp.value.w)) }
  const lamp = (v) => mats.forEach((m) => { if (m.uniforms.uLamp) m.uniforms.uLamp.value.w = v })
  const boost = (v) => mats.forEach((m) => { if (m.uniforms.uBoost) m.uniforms.uBoost.value = v })
  const kit = () => new Kit()
  const shade = (list, y = TOP + 0.013) => add(contact(ctx.U, list, y))
  return { g, hull, add, shade, lamp, lampAt, boost, kit, d }
}

const nameplate = (ctx, B, text, extra = []) => {
  const r = ctx.labels.text(text, { weight: 700, size: 84 })
  B.g.add(ctx.labels.mesh([{ r, h: Math.min(0.82, 13 / r.k), at: [-7, TOP + 0.02, 6.7], ax: X, ay: NZ, align: 0, a: 0.75 }, ...extra]))
}

// ---------------------------------------------------------------- Telegram-парсер: ворота отсеивают сообщения
function parser(ctx, d) {
  const B = base(ctx, d), { labels, quality } = ctx
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  const O = shapes.round(6.6, 6.2, 1.1), I = shapes.round(5.3, 4.9, 0.7), I2 = shapes.round(5.05, 4.65, 0.6), I3 = shapes.round(5.5, 5.1, 0.8)
  const gate = (x, i) => k.at(x, 4.5, 0, () => {
    k.frame(O, I, 1.0, M.dark, { z: -0.5 })
    k.frame(I3, I2, 0.16, M.neon, { z: 0.36 }); k.frame(I3, I2, 0.16, M.neon, { z: -0.52 })
    k.frame(shapes.round(6.75, 6.35, 1.15), shapes.round(6.45, 6.05, 1.05), 0.34, M.steel, { z: -0.17 })
    for (const s of [1, -1]) {
      k.box(0.5, 2.6, 1.5, M.gun, { x: s * 3.4, y: -1.3, bevel: 0.12 })
      for (let j = 0; j < 5; j++) k.box(0.07, 0.14, 0.7, M.neonDim, { x: s * 3.68, y: -0.9 + j * 0.42, bevel: 0 })
      k.box(1.1, 0.9, 1.9, M.gun, { x: s * 2.3, y: -3.45, bevel: 0.14 })
      k.tube([[s * 3.6, 0.9, 0], [s * 4.3, 0.6, 0], [s * 4.5, -0.6, 0], [s * 4.5, -3.4, 0]], 0.11, 7, M.copper)
    }
    // Табло над воротами: сколько сообщений осталось.
    k.box(2.9, 1.25, 0.5, M.epoxy, { y: 3.25, bevel: 0.12 }); k.box(0.3, 0.3, 0.3, M.gun, { x: -0.9, y: 3.0, bevel: 0 }); k.box(0.3, 0.3, 0.3, M.gun, { x: 0.9, y: 3.0, bevel: 0 })
  }, { ry: Math.PI / 2 })
  ;[-4.5, 0, 4.5].forEach(gate)
  k.box(12.4, 0.28, 2.2, M.gun, { x: 0.2, y: TOP, bevel: 0.08 }); k.box(12, 0.04, 0.12, M.neon, { x: 0.2, y: TOP + 0.28, z: 0.7, bevel: 0 }); k.box(12, 0.04, 0.12, M.neon, { x: 0.2, y: TOP + 0.28, z: -0.7, bevel: 0 })
  // Экран бота справа: сюда прилетают заказы.
  k.at(9.7, 0, 1.2, () => {
    k.box(2.6, 0.5, 2.2, M.gun, { bevel: 0.12 }); k.beam([0, 0.4, -0.2], [0, 3, -0.4], 0.36, M.steel)
    k.at(0, 4.7, 0, () => { k.slab(shapes.round(3.4, 5.6, 0.45), 0.3, M.dark, { bevel: 0.07 }); k.at(0, 0, 0.28, () => k.frame(shapes.round(3.3, 5.5, 0.42), shapes.round(3.16, 5.36, 0.38), 0.05, M.neon)) }, { rx: -0.12 })
  }, { ry: -0.35 })
  B.add(solid(k, hull))

  // Содержимое экрана: карточки заказов.
  const scr = fxMaterial(ctx.U, {
    blend: 1, transparent: false, depthWrite: true, uniforms: { uHit: { value: 0 } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform float uHit;
      float rr(vec2 p, vec2 c, vec2 b, float r){ vec2 q = abs(p - c) - b + r; float s = length(max(q, 0.)) - r; float f = fwidth(p.y) + .001; return smoothstep(f, -f, s); }
      void main(){
        vec2 p = vQ * vec2(.6, 1.); vec3 c = vec3(.010, .008, .008);
        float sh = 1. - smoothstep(0., .5, uHit);
        for (int i = 0; i < 4; i++) {
          float y = .80 - (float(i) - sh * 1.) * .235; vec2 ce = vec2(.3, y);
          float m = rr(p, ce, vec2(.255, .10), .03) * step(y, .86);
          float hot = i == 0 ? exp(-uHit * 1.6) : 0.;
          c = mix(c, vec3(.20, .085, .02) * (1. + hot * 5.), m);
          c += m * (rr(p, ce + vec2(-.04, .055), vec2(.18, .012), .012) * vec3(1., .72, .4) + rr(p, ce + vec2(-.07, .015), vec2(.15, .008), .008) * vec3(.6, .4, .24) + rr(p, ce + vec2(-.10, -.015), vec2(.12, .008), .008) * vec3(.6, .4, .24));
          c += m * rr(p, ce + vec2(-.13, -.062), vec2(.09, .02), .02) * vec3(1.2, .55, .12);
        }
        c += vec3(1., .5, .14) * rr(p, vec2(.3, .955), vec2(.12, .012), .012) * .8;
        gl_FragColor = finish(applyFog(c * 1.6 * powerAt(uOrigin.xz), vW), 1.);
      }`,
  })
  const scrM = new Mesh(new PlaneGeometry(3.1, 5.28), scr)
  const holder = new Group(); holder.position.set(9.7, 4.7, 1.2); holder.rotation.set(-0.12, -0.35, 0, 'YXZ')
  scrM.position.z = 0.315; holder.add(scrM); B.g.add(holder); B.add(scrM, holder)

  const flow = B.add(cardFlow(ctx.U, quality.lite ? 80 : 190, ctx.rnd))
  const planes = [-4.5, 0, 4.5].map((x) => { const p = B.add(scanPlane(ctx.U, 5.1, 4.7, d.color)); p.position.set(x, 4.5, 0); p.rotation.y = Math.PI / 2; return p })
  const nums = ['251', '38', '17']
  B.g.add(labels.mesh(nums.map((n, i) => ({ r: labels.text(n, { weight: 700, size: 84 }), h: 0.95, at: [-4.5 + i * 4.5 + 0.27, 8.42, 0], ax: NZ, ay: Y, a: 2.6, ink: d.color }))
    .concat(nums.map((n, i) => ({ r: labels.text(n, { weight: 700, size: 84 }), h: 0.95, at: [-4.5 + i * 4.5 - 0.27, 8.42, 0], ax: [0, 0, 1], ay: Y, a: 2.6, ink: d.color })))))
  B.shade([-4.5, 0, 4.5].map((x) => [x, 0, 1.4, 7.4]).concat([[0.2, 0, 12.4, 2.4, 0, 0.6], [9.7, 1.2, 2.6, 2.2, -0.35]]))
  nameplate(ctx, B, 'Telegram parser')
  B.lampAt(0, 4.5, 0)
  let hit = 9
  const gold = Array.from(flow.geometry.attributes.iB.array).reduce((a, v, i) => { if (i % 4 === 0 && v > 2.5) a.push(flow.geometry.attributes.iA.array[i]); return a }, [])
  let prev = 0
  B.update = (t, dt) => {
    // Момент прилёта карточки в экран: x = 10 → t = 21.5/23.1.
    const ph = (t * 0.042) % 1
    for (const g of gold) { const w = (ph + g) % 1; const pw = (prev + g) % 1; if (pw < 0.931 && w >= 0.931) hit = 0 }
    prev = ph; hit += dt; scr.uniforms.uHit.value = hit
    planes.forEach((p, i) => { p.material.uniforms.uFlash.value = 0.05 + 0.05 * Math.sin(t * 9 + i * 2) })
    B.lamp(1 + 0.2 * Math.sin(t * 2.1) + 0.7 * Math.exp(-hit * 2.5))
  }
  return B
}

// ---------------------------------------------------------------- Telegram-рассыльщик: мачта запускает самолётики по чатам
function sender(ctx, d) {
  const B = base(ctx, d)
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  // Мачта: четыре ноги и раскосы.
  const H = 11, r = (y) => 1.75 - y * 0.115
  const legs = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
  k.box(5, 0.6, 5, M.gun, { y: TOP, bevel: 0.16 })
  legs.forEach(([a, b]) => k.beam([a * r(0), TOP + 0.5, b * r(0)], [a * r(H), TOP + H, b * r(H)], 0.24, M.steel))
  for (let i = 0; i < 7; i++) {
    const y0 = (i * H) / 7, y1 = ((i + 1) * H) / 7
    legs.forEach(([a, b], j) => {
      const [c, e] = legs[(j + 1) % 4]
      k.beam([a * r(y0), TOP + 0.5 + y0 * 0.955, b * r(y0)], [c * r(y1), TOP + 0.5 + y1 * 0.955, e * r(y1)], 0.09, M.gun)
      k.beam([c * r(y0), TOP + 0.5 + y0 * 0.955, e * r(y0)], [a * r(y1), TOP + 0.5 + y1 * 0.955, b * r(y1)], 0.09, M.gun)
      k.beam([a * r(y1), TOP + 0.5 + y1 * 0.955, b * r(y1)], [c * r(y1), TOP + 0.5 + y1 * 0.955, e * r(y1)], 0.12, M.steel)
    })
  }
  k.cyl(1.35, 0.35, 28, M.gun, { y: TOP + H, bevel: 0.08 }); k.ring(1.15, 1.45, 0.12, 32, M.neon, { y: TOP + H + 0.35 })
  k.cyl(0.55, 0.9, 20, M.steel, { y: TOP + H + 0.35, top: 0.35 })
  // Часы вокруг мачты: 24 деления, рассылка идёт по расписанию.
  k.ring(3.0, 3.28, 0.2, 64, M.dark, { y: 6.3 })
  k.ring(2.96, 3.0, 0.1, 64, M.neon, { y: 6.36 })
  for (let i = 0; i < 24; i++) k.at(0, 6.3, 0, () => k.box(i % 6 ? 0.07 : 0.16, 0.26, i % 6 ? 0.3 : 0.55, i % 6 ? M.tin : M.neon, { z: 3.32 + (i % 6 ? 0 : 0.1), bevel: 0 }), { ry: (i / 24) * Math.PI * 2 })
  for (let i = 0; i < 4; i++) k.at(0, 6.38, 0, () => k.beam([0, 0, 1], [0, 0, 3], 0.08, M.steel), { ry: Math.PI / 4 + (i * Math.PI) / 2 })
  // Чаты: облачка на стойках.
  const nodes = [[-6.6, 4.8, 4.2, 0.5], [6.4, 6.3, 3.6, -0.35], [-3.4, 3.1, 4.9, 0.25], [4.2, 3.6, 4.8, -0.2], [-7.4, 8.3, -0.6, 0.6], [7.6, 9.2, -2.4, -0.5], [-6, 5.9, -5.4, 0.4], [6.6, 4.4, -5.8, -0.4], [0.5, 2.5, 5.2, 0]]
  const bub = shapes.bubble(2.5, 1.55, 0.42, 0.42)
  const bubIn = shapes.round(2.24, 1.3, 0.3)
  nodes.forEach(([x, y, z, ry]) => {
    k.beam([x, TOP, z], [x, y - 0.8, z], 0.1, M.steel); k.cyl(0.42, 0.14, 14, M.gun, { x, y: TOP, z, bevel: 0.04 })
    k.at(x, y, z, () => { k.slab(bub, 0.22, M.dark, { bevel: 0.05 }); k.at(0, 0, 0.225, () => k.slab(bubIn, 0.02, { c: '#1b1836', rough: 0.25 }, { bevel: 0.005, back: false })) }, { ry })
  })
  B.add(solid(k, hull))

  const hand = new Group(); hand.position.y = 6.42
  const hk = B.kit(); hk.beam([0, 0, 0.4], [0, 0, 3.7], 0.13, M.neon); hk.box(0.34, 0.2, 0.34, M.neon, { z: 3.7, y: -0.1, bevel: 0.04 })
  B.add(solid(hk, hull), hand); B.g.add(hand)
  const ball = B.kit(); ball.lathe([[0, -0.62], [0.36, -0.5], [0.58, -0.22], [0.62, 0], [0.58, 0.22], [0.36, 0.5], [0, 0.62]], 20, { c: '#ffffff', glow: 0.8, kind: 'accent' })
  const ballM = B.add(solid(ball, hull)); ballM.position.y = TOP + H + 1.75

  // Дуги полёта, самолётики и вспышки на облачках.
  const src = [0, TOP + H + 1.75, 0], N = nodes.length, PER = 3
  const T = 7.2
  const iA = [], iB = [], iC = []
  const curves = []
  nodes.forEach(([x, y, z, ry], i) => {
    const e = [x + Math.sin(ry) * 0.6, y + 0.15, z + Math.cos(ry) * 0.6]
    const c = [x * 0.62 + Math.sin(ry) * 2, Math.max(src[1], y) + 3.2 + (i % 3), z * 0.62 + 2.4]
    curves.push({ pts: bezier(src, c, e, 28), color: d.color, seed: i / N, k: 1 })
    for (let j = 0; j < PER; j++) { iA.push(...e, (i / N + j / PER) % 1); iB.push(...c, 0); iC.push(i, j) }
  })
  const pl = B.kit(), pm = { c: '#f4f2ff', metal: 0, rough: 0.6, glow: 0.05 }
  // Бумажный самолётик, нос по +z.
  const nose = [0, 0, 0.95], tl = [-0.62, 0.16, -0.62], tr = [0.62, 0.16, -0.62], ml = [-0.1, 0.12, -0.62], mr = [0.1, 0.12, -0.62], keel = [0, -0.24, -0.62]
  for (const [a, b, c] of [[nose, tl, ml], [nose, mr, tr], [nose, ml, keel], [nose, keel, mr]]) { const m = a === nose && (b === ml || b === keel) ? { ...pm, c: '#6a5fa8' } : b === mr ? { ...pm, c: '#a79fe0' } : pm; pl.poly([a, b, c], m); pl.poly([c, b, a], m) }
  const swarm = B.add(hullSwarm(ctx.U, pl.build(), { iA: [4, iA], iB: [4, iB] }, N * PER, /* glsl */ `
    attribute vec4 iA, iB; uniform vec3 uSrc; ${BEZ}
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      float s = fract(uTime / ${T.toFixed(1)} * 1. + iA.w) * ${(T / 2.6).toFixed(3)};
      float e = s < 1. ? s * s * (3. - 2. * s) * .5 + s * .5 : 1.;
      vec3 t = bezT(uSrc, iB.xyz, iA.xyz, e), r = normalize(cross(vec3(0., 1., 0.), t)), u = cross(t, r);
      float roll = sin(s * 9. + iA.w * 20.) * .35; vec3 r2 = r * cos(roll) + u * sin(roll), u2 = -r * sin(roll) + u * cos(roll);
      float sc = .82 * smoothstep(0., .08, s) * (1. - smoothstep(.93, 1., s));
      p = bez(uSrc, iB.xyz, iA.xyz, e) + (r2 * p.x + u2 * p.y + t * p.z) * sc;
      n = r2 * n.x + u2 * n.y + t * n.z;
    }`, { tint: d.color, uniforms: { uSrc: { value: new Vector3(...src) } } }))
  const trail = B.add(glowLines(ctx.U, curves, {
    w: 0.07, halo: 0.34, base: 0,
    gain: `(.10 + tr(vR.y / vR.z, vR.w) * 2.6)`,
  }))
  trail.material.fragmentShader = trail.material.fragmentShader.replace('void main(){', /* glsl */ `
    float tr(float x, float ph){ float k = 0.; for (int j = 0; j < ${PER}; j++) { float s = fract(uTime / ${T.toFixed(1)} + ph + float(j) / ${PER}.) * ${(T / 2.6).toFixed(3)}; float e = s < 1. ? s * s * (3. - 2. * s) * .5 + s * .5 : 1.; float dd = e - x; k += step(0., dd) * exp(-dd * 7.) * (1. - smoothstep(.95, 1.35, s)); } return k; }
    void main(){`).replace('(uBase + pulse * 2.2)', '1.')
  // Сообщения внутри облачков.
  const msg = fxMaterial(ctx.U, {
    uniforms: { uC: { value: new Color(d.color) } },
    vertex: `attribute vec4 iA; attribute vec2 iR; varying vec2 vQ; varying vec3 vW; varying float vPh; void main(){ vQ = uv; vPh = iA.w; vec3 p = position; float c = cos(iR.x), s = sin(iR.x); p = vec3(p.x * c + .26 * s, p.y, -p.x * s + .26 * c) + iA.xyz; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; varying float vPh; uniform vec3 uC;
      float bar(vec2 p, float x, float y, float w){ vec2 q = abs(p - vec2(x + w * .5, y)) - vec2(w * .5 - .035, 0.); float r = length(max(q, 0.)) - .035; float f = fwidth(p.y) + .001; return smoothstep(f, -f, r); }
      void main(){
        float s = fract(uTime / ${(T / PER).toFixed(3)} + vPh * ${PER}.) * ${(T / PER).toFixed(3)} - 2.6; if (s < 0.) s += ${(T / PER).toFixed(3)};
        vec2 p = (vQ - .5) * vec2(2.2, 1.26);
        float k = .35 + 2.2 * exp(-s * 2.4);
        float a = bar(p, -.9, .34, .7) + bar(p, -.9, .10, 1.7) * .6 + bar(p, -.9, -.14, 1.35) * .6 + bar(p, -.9, -.38, .5) * .9;
        float r = length(p) - s * 2.4; float ring = exp(-r * r * 30.) * exp(-s * 3.) ;
        vec2 e = abs(p) - vec2(1.02, .55); float gl = smoothstep(-.12, .06, max(e.x, e.y)) * exp(-s * 2.) ;
        gl_FragColor = finishAdd((uC * (a * k + ring * 1.6 + gl * 1.2) + vec3(.8) * a * exp(-s * 4.)) * powerAt(uOrigin.xz) * fogFade(vW));
      }`,
  })
  const mg = new PlaneGeometry(2.2, 1.26)
  const chat = hullSwarm(ctx.U, mg, { iA: [4, nodes.flatMap(([x, y, z], i) => [x, y, z, i / N])], iR: [2, nodes.flatMap(([, , , ry]) => [ry, 0])] }, N, 'void animate(inout vec3 p, inout vec3 n, inout vec4 t, inout float w){}')
  chat.material.dispose(); chat.material = msg; chat.renderOrder = 6; chat.layers.set(0); B.add(chat)
  B.shade([[0, 0, 5, 5], ...nodes.filter(([x, , z]) => Math.abs(x) < 8 && Math.abs(z) < 8).map(([x, , z]) => [x, z, 0.5, 0.5, 0, 0.8])])
  nameplate(ctx, B, 'Telegram broadcaster')
  B.lampAt(0, 11, 3)
  B.update = (t) => { hand.rotation.y = -t / T * Math.PI * 2 / 3; B.lamp(1.3 + 0.35 * Math.sin(t * 5.2) ** 2) }
  void swarm
  return B
}

// ---------------------------------------------------------------- NOVOSTROY: дом вырастает из страницы сайта
function novostroy(ctx, d) {
  const B = base(ctx, d), { labels } = ctx
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  // Окно браузера лежит на плате.
  k.at(0, TOP, 0, () => {
    k.box(15, 0.34, 15, { c: '#1c1a17', rough: 0.4 }, { bevel: 0.14 })
    k.box(14.4, 0.05, 12.6, { c: '#26221c', rough: 0.55 }, { y: 0.34, z: 0.8, bevel: 0 })
    ;['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => k.cyl(0.24, 0.07, 16, { c, glow: 0.35, kind: 'light' }, { x: -6.6 + i * 0.75, y: 0.34, z: -6.5, bevel: 0.02 }))
    k.box(9, 0.07, 0.72, { c: '#3a352c', rough: 0.4 }, { x: 0.6, y: 0.34, z: -6.5, bevel: 0.03 })
    // Блоки страницы: снимки объектов.
    for (let i = 0; i < 3; i++) k.box(3.5, 0.14, 2.1, { c: '#3a342b', rough: 0.35 }, { x: -4.6 + i * 4.1, y: 0.38, z: 5.6, bevel: 0.05 })
    // Дворик: бассейн, деревья, дорожка.
    k.box(4, 0.1, 2, M.white, { x: 4.1, y: 0.38, z: 2.6, bevel: 0.03 }); k.box(3.6, 0.05, 1.6, { c: '#2fd3ff', glow: 0.32, kind: 'light' }, { x: 4.1, y: 0.46, z: 2.6, bevel: 0 })
    k.box(6.2, 0.08, 0.8, { c: '#6b6253', rough: 0.7 }, { x: -2.2, y: 0.38, z: 3.9, bevel: 0.02 })
    for (const [x, z, s] of [[-6.4, 3, 1], [-6.2, 1, 1.25], [-6.5, -1.4, 1], [6.5, 0.9, 0.9], [6.4, 4.1, 0.75], [1.4, 4.1, 0.8]]) {
      k.cyl(0.06 * s, 0.4 * s, 6, { c: '#5b3f28', rough: 0.8 }, { x, y: 0.38, z }); k.cyl(0.42 * s, 2.1 * s, 9, { c: '#2c5a35', rough: 0.8 }, { x, y: 0.72 * s, z, top: 0.02 })
    }
    for (let i = 0; i < 7; i++) { k.box(0.07, 0.5, 0.07, M.gun, { x: -5.2 + i * 1.02, y: 0.4, z: 4.55, bevel: 0 }); k.box(0.13, 0.09, 0.13, { c: '#ffd9a0', glow: 0.8, kind: 'light' }, { x: -5.2 + i * 1.02, y: 0.9, z: 4.55, bevel: 0 }) }
  })
  const S = 1.44 // уровень страницы
  // Кран.
  const cx = 5.3, cz = -4.4, CH = 14.5
  k.box(1.9, 0.5, 1.9, M.gun, { x: cx, y: S, z: cz, bevel: 0.08 })
  const yel = { c: '#f0a429', metal: 0.2, rough: 0.45 }
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) k.beam([cx + a * 0.42, S + 0.4, cz + b * 0.42], [cx + a * 0.42, S + CH, cz + b * 0.42], 0.12, yel)
  for (let i = 0; i < 14; i++) { const y = S + 0.5 + i; const s = i % 2 ? 1 : -1
    for (const q of [1, -1]) { k.beam([cx - 0.42 * s, y, cz + q * 0.42], [cx + 0.42 * s, y + 1, cz + q * 0.42], 0.06, yel); k.beam([cx + q * 0.42, y, cz - 0.42 * s], [cx + q * 0.42, y + 1, cz + 0.42 * s], 0.06, yel) } }
  B.add(solid(k, hull))
  const jib = new Group(); jib.position.set(cx, S + CH, cz)
  const j = B.kit()
  j.box(1.1, 1.1, 1.1, yel, { bevel: 0.08 }); j.box(0.7, 0.6, 0.12, { c: '#ffd9a0', glow: 0.5, kind: 'light' }, { x: 0, y: 0.3, z: 0.56, bevel: 0 })
  j.beam([0, 1, 0], [0, 3, 0], 0.16, yel)
  for (const q of [0.3, -0.3]) j.beam([0, 0.7, q], [-11.5, 0.7, q], 0.1, yel)
  j.beam([0, 1.5, 0], [-11, 1.35, 0], 0.1, yel)
  for (let i = 0; i < 12; i++) for (const q of [0.3, -0.3]) j.beam([-i * 0.93, 0.7, q], [-i * 0.93 - 0.46, 1.45, 0], 0.05, yel), j.beam([-i * 0.93 - 0.46, 1.45, 0], [-i * 0.93 - 0.93, 0.7, q], 0.05, yel)
  for (const q of [0.3, -0.3]) j.beam([0, 0.7, q], [4, 0.7, q], 0.1, yel)
  j.box(1.3, 1.3, 1, M.gun, { x: 3.7, y: -0.5, bevel: 0.08 })
  j.beam([0, 3, 0], [-7.5, 1.4, 0], 0.05, M.steel); j.beam([0, 3, 0], [3.8, 0.8, 0], 0.05, M.steel)
  j.box(0.16, 0.16, 0.16, { c: '#ff3b30', glow: 1, kind: 'blink' }, { y: 3, bevel: 0 }); j.box(0.16, 0.16, 0.16, { c: '#ff3b30', glow: 1, kind: 'blink' }, { x: -11.5, y: 0.8, bevel: 0 })
  B.add(solid(j, hull), jib); B.g.add(jib)
  const hook = new Group(); jib.add(hook)
  const hk = B.kit(); hk.box(0.7, 0.3, 0.7, M.gun, { y: 0.55, bevel: 0.05 }); hk.box(0.5, 0.35, 0.5, yel, { y: -0.7, bevel: 0.05 }); hk.box(3.2, 0.2, 2, M.white, { y: -2.2, bevel: 0.03 })
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) hk.beam([0, -0.7, 0], [a * 1.4, -2, b * 0.85], 0.035, M.steel)
  B.add(solid(hk, hull), hook)
  const cable = B.kit(); cable.box(0.05, 1, 0.05, M.steel, { bevel: 0 }); const cableM = B.add(solid(cable, hull), jib)

  // Этажи: один этаж собран подробно и повторён, каждый прилетает сверху на своё место.
  const FL = 10, FH = 1.12
  const f = B.kit()
  const glass = { c: '#1d1a17', metal: 0.25, rough: 0.12, glow: 0.8, kind: 'windows' }
  f.box(7.4, 0.16, 5.4, M.white, { bevel: 0.03 }); f.box(3.6, 0.16, 7.6, M.white, { x: -1.9, z: 0.5, bevel: 0.03 })
  f.box(6.6, FH - 0.16, 4.5, glass, { y: 0.16, bevel: 0 }); f.box(2.9, FH - 0.16, 6.4, glass, { x: -1.9, z: 0.45, y: 0.16, bevel: 0 })
  for (const x of [0.2, 1.5, 2.8, 3.42]) f.box(0.14, FH - 0.16, 0.5, M.white, { x, y: 0.16, z: 2.42, bevel: 0 })
  f.box(3.2, 0.42, 0.05, { c: '#2c3940', metal: 0.7, rough: 0.06 }, { x: 1.95, y: 0.2, z: 2.68, bevel: 0 }); f.box(3.3, 0.05, 0.09, M.steel, { x: 1.95, y: 0.62, z: 2.68, bevel: 0 })
  f.box(3.3, 0.42, 0.05, { c: '#2c3940', metal: 0.7, rough: 0.06 }, { x: -1.9, y: 0.2, z: 4.26, bevel: 0 }); f.box(3.4, 0.05, 0.09, M.steel, { x: -1.9, y: 0.62, z: 4.26, bevel: 0 })
  f.box(0.05, 0.42, 1, { c: '#2c3940', metal: 0.7, rough: 0.06 }, { x: -3.66, y: 0.2, z: 3.75, bevel: 0 })
  f.box(0.2, FH - 0.16, 2.4, { c: '#c98f4f', rough: 0.6 }, { x: 3.4, y: 0.16, z: 1.3, bevel: 0 }) // тёплые деревянные рейки
  const uB = { value: 0 }
  const floors = B.add(hullSwarm(ctx.U, f.build(), { iF: [1, Array.from({ length: FL }, (_, i) => i)] }, FL, /* glsl */ `
    attribute float iF; uniform float uBuild;
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      float k = clamp(uBuild - iF, 0., 1.); float e = 1. - pow(1. - k, 3.);
      tint.w = iF * .37;
      p *= vec3(mix(.0, 1., smoothstep(0., .25, k)), step(.001, k), mix(.0, 1., smoothstep(0., .25, k)));
      p.y += iF * ${FH} + (1. - e) * 6.;
      pw *= smoothstep(iF + .8, iF + 1.8, uBuild);
    }`, { tint: d.color, uniforms: { uBuild: uB } }))
  floors.position.set(-1.4, S + 0.02, -1.6)
  const roof = B.kit()
  roof.box(7.6, 0.2, 5.6, M.white, { bevel: 0.04 }); roof.box(3.7, 0.2, 7.7, M.white, { x: -1.9, z: 0.5, bevel: 0.04 })
  roof.box(2.6, 1.1, 2.6, glass, { x: 1.8, y: 0.2, z: -0.8, bevel: 0 }); roof.box(3, 0.16, 3, M.white, { x: 1.8, y: 1.3, z: -0.8, bevel: 0.03 })
  roof.box(2.6, 0.12, 1.5, { c: '#2fd3ff', glow: 0.3, kind: 'light' }, { x: -1.9, y: 0.2, z: 2.9, bevel: 0 })
  for (let i = 0; i < 5; i++) roof.box(0.3, 0.5, 0.3, { c: '#2f6a3b', rough: 0.8 }, { x: -3.2, y: 0.2, z: -1.6 + i * 0.8, bevel: 0.1 })
  const roofM = B.add(solid(roof, hull)); roofM.position.set(-1.4, 0, -1.6)

  B.shade([[-1, -1.6, 7.2, 5.4], [-3.3, -1.1, 3.6, 7.6], [cx, cz, 1.9, 1.9], [4.1, 2.6, 4, 2, 0, 0.5]], S - 0.03)
  const url = labels.text('novostroyconstruction.com.cy', { weight: 500, size: 56 })
  const list = [{ r: url, h: 0.5, at: [-3.3, TOP + 0.43, -6.5], ax: X, ay: NZ, align: 0, a: 0.8, ink: '#ffe3bd' }]
  B.g.add(labels.mesh(list))
  // Картинки на странице: простые силуэты домов.
  for (let i = 0; i < 3; i++) {
    const r = labels.draw(`house${i}`, 220, 124, (x) => {
      const gr = x.createLinearGradient(0, 0, 0, 124); gr.addColorStop(0, '#5a5a5a'); gr.addColorStop(1, '#1a1a1a'); x.fillStyle = gr; x.fillRect(0, 0, 220, 124)
      x.fillStyle = '#d8d8d8'
      if (i === 0) { x.fillRect(30, 50, 90, 74); x.fillStyle = '#8d8d8d'; x.fillRect(120, 28, 60, 96) } else if (i === 1) { x.beginPath(); x.moveTo(40, 66); x.lineTo(110, 24); x.lineTo(180, 66); x.fill(); x.fillStyle = '#a5a5a5'; x.fillRect(56, 66, 108, 58) } else { x.fillRect(24, 74, 172, 50); x.fillStyle = '#9b9b9b'; x.fillRect(70, 38, 90, 36) }
      x.fillStyle = '#fff'; for (let a = 0; a < 5; a++) for (let b = 0; b < 2; b++) x.fillRect(62 + a * 22, 80 + b * 20, 10, 11)
    })
    B.g.add(labels.mesh([{ r, h: 1.84, at: [-4.6 + i * 4.1, TOP + 0.54, 5.6], ax: X, ay: NZ, a: 0.85, ink: d.color }]))
  }
  B.lampAt(-1, 7, 5)
  const L = 17
  B.update = (t) => {
    const c = t % L
    let b = c < 10.6 ? (c / 10.6) * (FL + 1.2) : FL + 2.2
    const fall = seg(c, 15.6, 16.8)
    uB.value = b * (1 - ease(fall)) + (c < 10.6 ? 0 : 0)
    if (c > 10.6) uB.value = (FL + 2.2) * (1 - ease(fall))
    const rk = c < 10.6 ? out(seg(b, FL, FL + 1)) : 1 - ease(seg(c, 15.6, 15.9))
    roofM.visible = rk > 0.01; roofM.scale.setScalar(Math.max(rk, 0.01)); roofM.position.y = S + 0.02 + FL * FH + (1 - rk) * 5
    // Кран поворачивается между складом и домом.
    const w = c < 10.6 ? c * ((FL + 1.2) / 10.6) : 0
    const sw = c < 10.6 ? 0.5 - 0.5 * Math.cos((w % 1) * Math.PI * 2) : ease(seg(c, 10.6, 12.5))
    jib.rotation.y = -0.5 + (c < 10.6 ? sw * 0.75 : 0.9 * sw) + Math.sin(t * 0.3) * 0.05
    const lvl = c < 10.6 ? Math.min(FL, w) * FH : 6
    const top = CH - 1.2, drop = Math.max(1.5, top - lvl - 3 + 1.4 * Math.cos((w % 1) * Math.PI * 2))
    hook.position.set(-6.6 - sw * 1.2, -drop + 0.6, 0); cableM.position.set(hook.position.x, hook.position.y - 0.4, 0); cableM.scale.y = drop + 0.5
    B.lamp(0.75 + 0.7 * seg(uB.value, 2, FL + 2))
  }
  void DISTRICTS
  return B
}

// ---------------------------------------------------------------- Хранилище паролей: сейф с тремя кольцами шифра
function vault(ctx, d) {
  const B = base(ctx, d), { labels, quality, trash } = ctx
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  const CY = 6.0, W = 11, H = 9.8, D = 5.6, zf = 1.6 // центр двери, размеры, лицевая плоскость
  const body = { c: '#2b2f36', metal: 0.85, rough: 0.36 }, y0 = TOP + 0.02
  // Корпус из четырёх блоков вокруг проёма.
  const hole = 3.75
  k.box(W, CY - hole - y0 + 0.4, D, body, { y: y0, z: zf - D / 2, bevel: 0.22 })
  k.box(W, y0 + H - CY - hole + 0.4, D, body, { y: CY + hole - 0.4, z: zf - D / 2, bevel: 0.22 })
  for (const s of [1, -1]) k.box((W - hole * 2) / 2 + 0.4, H - 0.8, D, body, { x: s * (hole - 0.4 + ((W - hole * 2) / 2 + 0.4) / 2), y: y0 + 0.4, z: zf - D / 2, bevel: 0.22 })
  k.box(W - 1, H - 1, 0.5, M.epoxy, { y: y0 + 0.5, z: zf - D + 0.4, bevel: 0 })
  k.at(0, CY, zf - 0.25, () => { k.ring(hole - 0.35, hole + 0.75, 0.55, 64, M.steel, { rx: Math.PI / 2, bevel: 0.12 }); k.ring(hole - 0.45, hole - 0.35, 0.7, 64, M.neon, { rx: Math.PI / 2, z: -0.1 }) })
  k.around(16, () => {}, 0)
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; k.cyl(0.13, 0.16, 8, M.gun, { x: Math.cos(a) * (hole + 0.25), y: CY + Math.sin(a) * (hole + 0.25), z: zf + 0.28, rx: Math.PI / 2, bevel: 0.03 }) }
  // Рёбра охлаждения, трубы, пульт, огоньки-биты.
  for (let i = 0; i < 9; i++) k.box(0.22, 1.1, 4.4, M.dark, { x: -4 + i, y: y0 + H, z: zf - D / 2, bevel: 0.04 })
  for (const s of [1, -1]) {
    k.tube([[s * 5.2, y0 + H - 1, zf - 3], [s * 6.4, y0 + H - 1, zf - 3], [s * 6.8, y0 + H - 1.5, zf - 3], [s * 6.8, y0 + 0.4, zf - 3]], 0.26, 10, M.copper)
    k.tube([[s * 5.2, y0 + H - 2.4, zf - 1.8], [s * 6.1, y0 + H - 2.4, zf - 1.8], [s * 6.4, y0 + H - 2.9, zf - 1.8], [s * 6.4, y0 + 0.4, zf - 1.8]], 0.16, 8, M.steel)
    for (let a = 0; a < 3; a++) for (let b = 0; b < 12; b++) k.box(0.2, 0.2, 0.08, { c: d.color, glow: 0.35, kind: 'blink' }, { x: s * (4.55 + a * 0.32), y: y0 + 1.1 + b * 0.66, z: zf + 0.02, bevel: 0 })
  }
  k.box(1.6, 1.5, 1.2, M.gun, { x: 5.9, y: TOP, z: 4.2, bevel: 0.12 }); k.at(5.9, TOP + 1.5, 4.2, () => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) k.box(0.3, 0.08, 0.2, M.neonDim, { x: -0.42 + a * 0.42, z: -0.3 + b * 0.3, bevel: 0 }) })
  B.add(solid(k, hull))
  // Внутренность: светящаяся решётка.
  const inner = fxMaterial(ctx.U, {
    blend: 1, transparent: false, depthWrite: true, uniforms: { uOpen: { value: 0 }, uC: { value: new Color(d.color) } },
    vertex: `varying vec3 vW, vL; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec3 vW, vL; uniform float uOpen; uniform vec3 uC;
      void main(){ vec2 p = vL.xy * 3.2; vec2 c = floor(p); float n = hash21(c + floor(uTime * (.6 + hash21(c) * 2.))); vec2 f = abs(fract(p) - .5); float q = smoothstep(.30, .22, max(f.x * 1.3, f.y));
        float r = length(vL.xy); vec3 col = uC * (.05 + q * step(.45, n) * (.25 + n * .9)) * (1. + 1.6 * exp(-r * .8));
        gl_FragColor = finish(applyFog(col * uOpen * powerAt(uOrigin.xz), vW), 1.); }`,
  })
  const back = new Mesh(new PlaneGeometry(8, 8), inner); back.position.set(0, CY, zf - D + 1); B.add(back)

  // Дверь на петле справа.
  const hinge = new Group(); hinge.position.set(hole + 0.5, CY, zf + 0.2); B.g.add(hinge)
  const door = new Group(); door.position.set(-hole - 0.5, 0, 0); hinge.add(door)
  const flat = { rx: Math.PI / 2 }
  const dk = B.kit()
  dk.at(0, 0, -0.9, () => dk.lathe([[0, 0], [hole - 0.55, 0], [hole - 0.55, 0.9], [hole - 0.1, 1.05], [hole - 0.1, 1.55], [hole - 0.25, 1.7], [3.3, 1.7], [3.3, 1.45], [1.28, 1.45], [1.28, 1.75], [1.16, 1.85], [0, 1.85]], 56, M.gun), flat)
  dk.box(1.1, 1.5, 0.7, M.steel, { x: hole + 0.35, y: -2.2, z: 0.1, bevel: 0.1 }); dk.box(1.1, 1.5, 0.7, M.steel, { x: hole + 0.35, y: 0.7, z: 0.1, bevel: 0.1 })
  // Изнанка двери: шестерня, тяги к засовам, пластина. Видна, когда сейф открыт.
  dk.at(0, 0, -0.92, () => {
    dk.lathe([[0, 0.42], [0.5, 0.42], [0.5, 0.3], [1.0, 0.3], [1.0, 0], [0, 0]], 32, M.gold)
    dk.ring(1.9, 2.15, 0.16, 48, M.steel); dk.ring(2.75, 2.95, 0.1, 48, M.neon)
    dk.around(10, () => { dk.box(0.26, 0.2, 1.9, M.steel, { z: 1.95, y: 0.02, bevel: 0.05 }); dk.box(0.5, 0.26, 0.5, M.gun, { z: 2.6, y: 0.02, bevel: 0.06 }) }, 0.3)
    dk.around(16, () => dk.box(0.2, 0.3, 0.22, M.gold, { z: 1.08, bevel: 0 }))
  }, { rx: -Math.PI / 2 })
  // Середина двери: тёмный диск, на нём значок самого хранилища.
  dk.at(0, 0, 0.96, () => dk.cyl(1.24, 0.08, 40, M.epoxy, { rx: Math.PI / 2, bevel: 0.02 }))
  B.add(solid(dk, hull), door)
  const icon = fxMaterial(ctx.U, {
    blend: 1, depthWrite: false, uniforms: { tMap: { value: new TextureLoader().load(vaultLogo) } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform sampler2D tMap;
      void main(){
        vec3 t = texture2D(tMap, vQ).rgb;
        float a = smoothstep(.07, .24, max(t.r, max(t.g, t.b))) * smoothstep(.5, .44, length(vQ - .5));
        vec3 c = -log(1. - min(pow(t, vec3(2.2)), vec3(.9))) * .95;
        gl_FragColor = finish(applyFog(c * mix(.3, 1., powerAt(uOrigin.xz)), vW), a);
      }`,
  })
  trash.push(icon.uniforms.tMap.value)
  const badge = new Mesh(new PlaneGeometry(2.5, 2.5), icon); badge.position.z = 1.12; badge.renderOrder = 5; door.add(badge)
  // Кольца шифра.
  const rings = [[2.72, 3.28, 24], [2.04, 2.62, 18], [1.36, 1.94, 12]].map(([r0, r1, n], ri) => {
    const mat = B.hull()
    const rk = B.kit()
    rk.ring(r0, r1, 0.34, 64, ri === 1 ? M.steel : M.brushed, { rx: Math.PI / 2, bevel: 0.06 })
    const list = []
    const chars = '0123456789ABCDEF#$%&@?*+=<>{}[]'
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rm = (r0 + r1) / 2
      rk.at(0, 0, 0, () => rk.box(0.05, r1 - r0 - 0.1, 0.05, M.epoxy, { x: 0, y: r0 + 0.05, z: 0.33, bevel: 0 }), { rz: a + Math.PI / n })
      if (i) list.push({ r: labels.text(chars[(i * 7 + ri * 5) % chars.length], { weight: 700, size: 60 }), h: 0.42, at: [-Math.sin(a) * rm, Math.cos(a) * rm, 0.355], ax: [Math.cos(a), Math.sin(a), 0], ay: [-Math.sin(a), Math.cos(a), 0], a: 1, ink: '#0b100d' })
    }
    // Метка: когда три метки встают в ряд, сейф открывается.
    rk.box(0.3, r1 - r0 + 0.02, 0.1, M.neon, { y: r0, z: 0.3, bevel: 0.02 })
    const gr = new Group(); gr.position.z = 0.55
    B.add(solid(rk, mat), gr)
    if (!quality.lite || ri === 0) gr.add(labels.mesh(list))
    door.add(gr)
    return { gr, mat }
  })
  const mk = B.kit(); mk.slab([[0, -0.42], [0.26, 0.12], [-0.26, 0.12]], 0.2, M.neon, { bevel: 0.03 }); const mark = B.add(solid(mk, hull), door); mark.position.set(0, 3.62, 0.85)
  // Засовы.
  const bk = B.kit(); bk.cyl(0.2, 1.1, 12, M.steel, { bevel: 0.05 })
  const bolts = B.add(hullSwarm(ctx.U, bk.build(), { iA: [1, Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + 0.3)] }, 10, /* glsl */ `
    attribute float iA; uniform float uOut; void animate(inout vec3 p, inout vec3 n, inout vec4 t, inout float w){ p.y += 2.35 + uOut * .72; float c = cos(iA), s = sin(iA); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c); }`, { tint: d.color, uniforms: { uOut: { value: 1 } } }), door)
  bolts.position.z = -0.45

  // Данные внутри: кубики, которые перестраиваются.
  const NC = quality.lite ? 3 : 4
  const ck = B.kit(); ck.box(0.62, 0.62, 0.62, { c: '#0d2a18', metal: 0.4, rough: 0.2 }, { y: -0.31, bevel: 0.05, open: false }); ck.box(0.42, 0.42, 0.64, M.neon, { y: -0.21, bevel: 0, open: false })
  const ca = []; for (let x = 0; x < NC; x++) for (let y = 0; y < NC; y++) for (let z = 0; z < 2; z++) ca.push(x - (NC - 1) / 2, y - (NC - 1) / 2, z - 0.5, ctx.rnd())
  const uO = { value: 0 }
  const cubes = B.add(hullSwarm(ctx.U, ck.build(), { iA: [4, ca] }, ca.length / 4, /* glsl */ `
    attribute vec4 iA; uniform float uOpen; void animate(inout vec3 p, inout vec3 n, inout vec4 t, inout float w){
      float b = sin(uTime * (.6 + iA.w) + iA.w * 40.); float a = floor(uTime * .5 + iA.w * 3.) * 1.5708 + smoothstep(.6, 1., fract(uTime * .5 + iA.w * 3.)) * 1.5708; float c = cos(a), s = sin(a);
      p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
      p *= .92; p += iA.xyz * vec3(1.02, 1.02, 1.) * (1. + uOpen * .22) + vec3(0., b * .06, uOpen * (.5 + iA.w * .8)); w *= .25 + uOpen; }`, { tint: d.color, uniforms: { uOpen: uO } }))
  cubes.position.set(0, CY, zf - 2.4)
  B.shade([[0, zf - D / 2, W, D], [6.6, zf - 2.4, 0.6, 2], [-6.6, zf - 2.4, 0.6, 2], [5.9, 4.2, 1.6, 1.2]])
  nameplate(ctx, B, 'Password vault')
  B.lampAt(0, CY, zf + 4)

  const L = 13, lock = [1.6, 2.7, 3.8]
  const dir = [1, -1, 1], turn = [4.2, 5.4, 7]
  B.update = (t) => {
    const c = t % L
    rings.forEach((r, i) => {
      // Прокрутка рывками, потом метка встаёт точно вверх.
      const a = c < lock[i] ? (1 - out(seg(c, 0, lock[i]))) * turn[i] : 0
      const back = ease(seg(c, 11.2, L)) * turn[i]
      r.gr.rotation.z = dir[i] * (a + back)
      const on = c > lock[i] && c < 11.2
      r.mat.uniforms.uEmit.value = on ? 1.7 + 2 * Math.exp(-(c - lock[i]) * 5) : 0.45
      r.mat.uniforms.uBoost.value = on ? 0.6 : 0
    })
    const outB = 1 - ease(seg(c, 4.1, 4.7)) + ease(seg(c, 10.4, 10.9))
    bolts.material.uniforms.uOut.value = outB
    const op = ease(seg(c, 4.7, 6.2)) - ease(seg(c, 8.9, 10.3))
    hinge.rotation.y = op * 1.95
    door.position.z = 0; inner.uniforms.uOpen.value = 0.15 + op * 1.1; uO.value = op
    B.lamp(0.75 + op * 1.1 + 0.8 * lock.reduce((s, l) => s + (c > l ? Math.exp(-(c - l) * 4) : 0), 0))
  }
  return B
}

// ---------------------------------------------------------------- CipherSort: строки встают по местам, шифруются и уходят под замок
function cipher(ctx, d) {
  const B = base(ctx, d), { labels, quality, trash, rnd } = ctx
  const hull = B.hull(), k = B.kit()
  platform(k)
  const SX = 2.9, SY = 7.2, SZ = -2.4 // центр экрана со значком
  k.box(4.2, 0.5, 2.4, M.gun, { x: SX, y: TOP, z: SZ, bevel: 0.14 })
  k.box(0.7, SY - 3.3 - TOP, 0.7, M.steel, { x: SX, y: TOP + 0.4, z: SZ - 0.2, bevel: 0.1 })
  k.box(6.2, 6.2, 0.5, M.dark, { x: SX, y: SY - 3.1, z: SZ, bevel: 0.3 })
  for (const s of [1, -1]) {
    k.box(6.0, 0.08, 0.1, M.neon, { x: SX, y: SY + s * 3.0 - 0.04, z: SZ + 0.26, bevel: 0 })
    k.box(0.08, 6.0, 0.1, M.neon, { x: SX + s * 3.0, y: SY - 3.0, z: SZ + 0.26, bevel: 0 })
  }
  // Полка под строками.
  k.box(6.6, 0.16, 1.2, M.gun, { x: -4.1, y: TOP, z: 2.2, bevel: 0.05 })
  B.add(solid(k, hull))

  const icon = fxMaterial(ctx.U, {
    blend: 1, depthWrite: false, uniforms: { tMap: { value: new TextureLoader().load(cipherIcon) }, uPulse: { value: 0 } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform sampler2D tMap; uniform float uPulse;
      void main(){
        vec4 t = texture2D(tMap, vQ);
        vec3 c = -log(1. - min(pow(t.rgb, vec3(2.2)), vec3(.9))) * (.85 + uPulse * 1.1);
        gl_FragColor = finish(applyFog(c * mix(.3, 1., powerAt(uOrigin.xz)), vW), t.a);
      }`,
  })
  trash.push(icon.uniforms.tMap.value)
  const badge = new Mesh(new PlaneGeometry(5.5, 5.5), icon); badge.position.set(SX, SY, SZ + 0.3); badge.renderOrder = 5; B.add(badge)

  // Два кольца шифровального диска вокруг экрана.
  const chars = '0123456789ABCDEF#$%&@?*+=<>{}[]'
  const rings = [[4.35, 4.95, 30], [5.15, 5.65, 38]].map(([r0, r1, n], ri) => {
    const rk = B.kit()
    rk.ring(r0, r1, 0.22, 72, ri ? M.gun : M.brushed, { rx: Math.PI / 2, bevel: 0.05 })
    rk.ring(r1, r1 + 0.07, 0.26, 72, M.neon, { rx: Math.PI / 2 })
    const list = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rm = (r0 + r1) / 2
      list.push({ r: labels.text(chars[(i * 11 + ri * 7) % chars.length], { weight: 700, size: 60 }), h: 0.4, at: [-Math.sin(a) * rm, Math.cos(a) * rm, 0.24], ax: [Math.cos(a), Math.sin(a), 0], ay: [-Math.sin(a), Math.cos(a), 0], a: 0.9, ink: ri ? '#d9c2ff' : '#0b100d' })
    }
    const gr = new Group(); gr.position.set(SX, SY, SZ - 0.45 - ri * 0.25)
    B.add(solid(rk, B.hull()), gr)
    if (!quality.lite || ri === 0) gr.add(labels.mesh(list))
    B.g.add(gr)
    return gr
  })

  // Строки: восемь карточек, у каждой свои места до и после сортировки.
  const START = [3, 6, 0, 5, 1, 7, 2, 4], a = []
  for (let i = 0; i < 8; i++) a.push(START[i], i, i < 3 ? 0 : i < 6 ? 1 : 2, rnd())
  const uC = { value: 0 }
  const rows = new Mesh(instanced(new PlaneGeometry(1, 1), { iA: [4, a] }, 8), fxMaterial(ctx.U, {
    blend: 1, transparent: false, depthWrite: true, uniforms: { uC },
    vertex: /* glsl */ `
      attribute vec4 iA; uniform float uC; varying vec2 vQ; varying vec3 vW; varying vec3 vS;
      float ez(float x){ x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
      void main(){
        float srt = ez((uC - 1.4 - iA.x * .08) / 1.1);
        float row0 = iA.x, row1 = iA.y + iA.z * .45;
        float y = mix(7.9 - row0 * .74, 8.35 - row1 * .70, srt);
        float x = -4.1 + mix((iA.w - .5) * 1.1, .25, srt) + sin(srt * 3.1416) * (mod(iA.y, 2.) * 2. - 1.) * 1.7;
        float z = 2.2 + sin(srt * 3.1416) * 1.2;
        float enc = ez((uC - 4.0 - row1 * .13) / .35);
        float go = ez((uC - 6.0 - row1 * .07) / .8), back = ez((uC - 8.6 - iA.x * .06) / .8);
        float W = 5.2 - .9 * fract(iA.w * 7.) * (1. - enc), H = .56;
        vec3 p = vec3(x, y, z);
        p = mix(p, vec3(${SX.toFixed(2)}, ${SY.toFixed(2)}, ${(SZ + 0.6).toFixed(2)}), go);
        float sc = 1. - go * .92;
        if (back > 0.) { p = vec3(-4.1 + (iA.w - .5) * 1.1, 7.9 - row0 * .74, 2.2); sc = back; }
        else sc *= 1. - step(.999, go);
        vec3 lp = p + vec3(position.x * W * sc, position.y * H * sc, 0.);
        vec4 w = modelMatrix * vec4(lp, 1.);
        vQ = uv; vW = w.xyz; vS = vec3(back > 0. ? 0. : srt, back > 0. ? 0. : enc, iA.w);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vW; varying vec3 vS;
      void main(){
        vec3 open = vec3(.08, .85, .32), sorted = vec3(.04, .72, .72), locked = vec3(.42, .16, 1.);
        vec3 ink = mix(mix(open, sorted, vS.x), locked, vS.y);
        float n = 26., cell = floor(vQ.x * n), fx = fract(vQ.x * n);
        float tick = floor(uTime * 9.) * vS.y * step(vS.y, .999) + floor(vS.z * 97.);
        float glyph = step(.2, hash21(vec2(cell, tick + floor(vS.z * 31.)))) * step(.22, fx) * step(fx, .82) * step(.3, vQ.y) * step(vQ.y, .7) * step(.06, vQ.x) * step(vQ.x, .42 + .5 * max(fract(vS.z * 5.), vS.y));
        float edge = step(vQ.x, .022);
        vec3 c = vec3(.006, .016, .016) + ink * (edge * 2.2 + glyph * 1.1) + ink * .05 * (1. + vS.y * 2.);
        gl_FragColor = finish(applyFog(c * mix(.3, 1., powerAt(uOrigin.xz)), vW), 1.);
      }`,
  }))
  rows.frustumCulled = false; B.add(rows)

  nameplate(ctx, B, 'CipherSort')
  B.lampAt(0, 6, 4)
  const L = 9.4
  B.update = (t) => {
    const c = t % L
    uC.value = c
    rings[0].rotation.z = t * 0.22; rings[1].rotation.z = -t * 0.14
    const hit = c > 6.5 ? Math.exp(-Math.pow(c - 7.1, 2) * 5) : 0
    icon.uniforms.uPulse.value = hit
    B.lamp(0.8 + hit * 1.4)
  }
  return B
}

// ---------------------------------------------------------------- Nexus Grid: сервер раздаёт куски, один компьютер выпадает
function fractal(size) {
  const a = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let x = 0, y = 0
    const cx = -0.7463 + (i / size - 0.5) * 0.0118, cy = 0.1102 + (j / size - 0.5) * 0.0118
    let n = 0
    while (x * x + y * y < 64 && n < 260) { const q = x * x - y * y + cx; y = 2 * x * y + cy; x = q; n++ }
    const o = (j * size + i) * 4
    if (n >= 260) { a[o] = 2; a[o + 1] = 3; a[o + 2] = 10; a[o + 3] = 255; continue }
    const s = n + 1 - Math.log2(Math.max(1, Math.log2(Math.max(1.0001, Math.hypot(x, y)))))
    const h = Math.sqrt(Math.max(0, s) / 260) * 7.5
    const m = (p) => 0.5 + 0.5 * Math.cos(h * 2.1 + p)
    a[o] = 255 * m(2.7) ** 2.2 * 0.92; a[o + 1] = 255 * m(1.5) ** 1.35; a[o + 2] = 255 * (0.15 + 0.85 * m(0.6)); a[o + 3] = 255
  }
  const t = new DataTexture(a, size, size, RGBAFormat)
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = SRGBColorSpace; t.needsUpdate = true
  return t
}

function nexus(ctx, d) {
  const B = base(ctx, d), { quality } = ctx
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  // Стена 4×4, на ней собирается картинка.
  const TS = 1.98, WY = 6.1, WZ = -3.4, half = TS * 2
  k.at(0, WY, WZ, () => {
    k.frame(shapes.round(half * 2 + 1.1, half * 2 + 1.1, 0.5), shapes.round(half * 2 + 0.06, half * 2 + 0.06, 0.05), 0.9, M.dark, { z: -0.5 })
    k.frame(shapes.round(half * 2 + 0.34, half * 2 + 0.34, 0.12), shapes.round(half * 2 + 0.16, half * 2 + 0.16, 0.08), 0.08, M.neon, { z: 0.38 })
    k.box(half * 2 + 0.2, half * 2 + 0.2, 0.3, M.epoxy, { y: -half - 0.1, z: -0.3, bevel: 0 })
  }, { rx: -0.07 })
  for (const s of [1, -1]) { k.beam([s * 3, TOP, WZ - 2.4], [s * 3, WY + 1.5, WZ - 0.7], 0.34, M.steel); k.box(1.1, 0.4, 3.6, M.gun, { x: s * 3, y: TOP, z: WZ - 0.9, bevel: 0.1 }) }
  // Сервер в центре.
  k.cyl(1.75, 0.5, 40, M.gun, { y: TOP, z: 3.1, bevel: 0.12 }); k.ring(1.25, 1.42, 0.1, 40, M.neon, { y: TOP + 0.5, z: 3.1 }); k.cyl(1.1, 1.4, 6, M.dark, { y: TOP + 0.4, z: 3.1, top: 0.85, bevel: 0.1, smooth: false }); k.cyl(0.5, 0.3, 24, M.neon, { y: TOP + 1.8, z: 3.1, bevel: 0.08 })
  B.add(solid(k, hull))
  // Компьютеры-работники.
  const wp = [[-6.2, 3.6, 0.35], [-6.3, -0.9, 0.55], [6.3, -0.9, -0.55], [6.2, 3.6, -0.35]]
  const workers = wp.map(([x, z, ry], wi) => {
    const mat = B.hull({}); const w = B.kit()
    w.box(2.3, 4.5, 2.3, { c: '#15181f', metal: 0.5, rough: 0.35 }, { bevel: 0.14 })
    for (let i = 0; i < 6; i++) { w.box(1.9, 0.5, 0.08, M.gun, { y: 0.35 + i * 0.66, z: 1.15, bevel: 0.02 }); for (let j = 0; j < 7; j++) w.box(0.11, 0.11, 0.05, { c: d.color, glow: 0.4, kind: 'blink' }, { x: -0.7 + j * 0.2, y: 0.55 + i * 0.66, z: 1.22, bevel: 0 }) }
    w.at(0, 4.5, 0, () => { w.ring(0.55, 0.85, 0.16, 28, M.steel); w.ring(0.6, 0.8, 0.06, 28, M.neon, { y: 0.16 }) })
    w.box(2.36, 0.07, 0.07, M.neon, { y: 4.3, z: 1.16, bevel: 0 })
    const m = B.add(solid(w, mat)); m.position.set(x, TOP, z); m.rotation.y = ry
    mat.uniforms.uTint.value.w = wi * 0.71
    return { mat, x, z }
  })
  // Плитки картинки.
  const tx = fractal(quality.lite ? 256 : 512); ctx.trash.push(tx)
  const uT = { value: new Float32Array(16) }
  const tm = fxMaterial(ctx.U, {
    blend: 1, transparent: false, depthWrite: true, uniforms: { tF: { value: tx }, uT, uC: { value: new Color(d.color) } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform sampler2D tF; uniform float uT[16]; uniform vec3 uC;
      void main(){
        vec2 p = vQ * 4.; vec2 c = floor(min(p, 3.999)); int id = int(c.y) * 4 + int(c.x); vec2 q = p - c;
        float v = uT[id]; float f = fwidth(p.x);
        vec2 e = min(q, 1. - q); float ed = min(e.x, e.y); float in_ = smoothstep(.018, .018 + f * 1.5, ed);
        vec3 pic = texture2D(tF, vQ).rgb; float n = hash21(floor(q * 14.) + c * 31.);
        float show = v >= 1. ? 1. : 0.; float age = v - 1.;
        vec3 col = vec3(.004, .010, .016) + uC * .035 * step(.92, hash21(floor(q * 14.) + floor(uTime * 6.) + c));
        if (v > 0. && v < 1.) col += uC * (.10 + .5 * step(n, v)) * (.6 + .4 * sin(uTime * 14.));
        if (v < 0.) col += vec3(1., .05, .04) * (.25 + .25 * sin(uTime * 18.));
        col = mix(col, pic * 1.05, show * step(n, age * 3.));
        col += uC * show * exp(-age * 3.) * 1.6;
        col = mix(uC * .10, col, in_);
        gl_FragColor = finish(applyFog(col * powerAt(uOrigin.xz), vW), 1.);
      }`,
  })
  const wall = new Mesh(new PlaneGeometry(TS * 4, TS * 4), tm); wall.position.set(0, WY + 0.02, WZ + 0.12); wall.rotation.x = -0.07; wall.layers.enable(1); B.add(wall)
  // Кабели от сервера к работникам и от них к стене.
  const S0 = [0, TOP + 2.2, 3.1]
  const cur = []
  workers.forEach((w, i) => { cur.push({ pts: bezier(S0, [w.x * 0.5, 8.6, w.z + 1.2], [w.x, TOP + 4.8, w.z]), color: d.color, seed: i * 0.23, k: 0.8 }) })
  B.add(glowLines(ctx.U, cur, { w: 0.05, halo: 0.26, base: 0.22, gap: 8, speed: 0.35 }))
  // План смены: кто какую плитку считает. Третий компьютер падает, его кусок уходит другому.
  const L = 18, tasks = [], free = [0.8, 1.05, 1.3, 1.55]
  const order = [5, 6, 9, 10, 1, 2, 4, 7, 8, 11, 13, 14, 0, 3, 12, 15]
  const DEAD = 2, t0 = 6.2, t1 = 12.6
  const queue = order.map((id) => ({ id })), run = 1.55
  while (queue.length) {
    const q = queue.shift()
    let w = 0; for (let i = 1; i < 4; i++) if (free[i] < free[w]) w = i
    if (w === DEAD && free[w] >= t0 && free[w] < t1) { free[w] = t1; queue.unshift(q); continue }
    const s = free[w], e = s + 0.7 + run
    if (w === DEAD && s < t0 && e > t0) { tasks.push({ id: q.id, w, s, fail: t0 }); free[w] = t1; queue.unshift({ id: q.id, again: true }); continue }
    tasks.push({ id: q.id, w, s, e, land: e + 0.8 }); free[w] = e + 0.25
  }
  const PK = 8
  const pk = B.kit(); pk.box(0.62, 0.62, 0.62, { c: '#0c2830', metal: 0.4, rough: 0.2 }, { y: -0.31, bevel: 0.06, open: false }); pk.box(0.64, 0.4, 0.4, M.neon, { y: -0.2, bevel: 0, open: false }); pk.box(0.4, 0.4, 0.64, M.neon, { y: -0.2, bevel: 0, open: false })
  const packs = B.add(hullSwarm(ctx.U, pk.build(), { iA: [4, new Float32Array(PK * 4)] }, PK, `attribute vec4 iA; void animate(inout vec3 p, inout vec3 n, inout vec4 t, inout float w){ float a = uTime * 2.4 + iA.x; float c = cos(a), s = sin(a); p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c); p = p * iA.w + iA.xyz; }`, { tint: d.color }))
  const pa = packs.geometry.attributes.iA; pa.setUsage(35048)
  B.shade([[0, WZ, 9, 1.4], [0, 3.1, 3, 3], ...wp.map(([x, z, r]) => [x, z, 2.3, 2.3, r])])
  nameplate(ctx, B, 'Nexus Grid')
  B.lampAt(0, WY, 2)
  const red = new Color('#ff3040'), cy = new Color(d.color), tmp = new Color()
  const arc = (a, b, h, s) => { const u = 1 - s, m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h, (a[2] + b[2]) / 2 + 1]; return [0, 1, 2].map((i) => a[i] * u * u + m[i] * 2 * u * s + b[i] * s * s) }
  B.update = (t) => {
    const c = t % L, T = uT.value
    T.fill(0)
    let n = 0
    const put = (p, s) => { if (n < PK) { pa.setXYZW(n++, p[0], p[1], p[2], s) } }
    for (const q of tasks) {
      if (c < q.s) continue
      const w = workers[q.w], wt = [w.x, TOP + 5, w.z]
      const col = q.id % 4, row = Math.floor(q.id / 4)
      if (c < q.s + 0.7) put(arc(S0, wt, 2.6, ease((c - q.s) / 0.7)), Math.min(1, (c - q.s) * 6))
      if (q.fail) { if (c >= q.s + 0.7 && c < q.fail) T[q.id] = Math.min(0.9, (c - q.s - 0.7) / run); else if (c >= q.fail && c < q.fail + 0.9) T[q.id] = -1; continue }
      if (c >= q.s + 0.7 && c < q.e && T[q.id] >= 0) T[q.id] = Math.max(0.02, Math.min(0.98, (c - q.s - 0.7) / run))
      if (c >= q.e && c < q.land) { T[q.id] = 0.98; put(arc(wt, [(col - 1.5) * TS, WY + (row - 1.5) * TS, WZ + 0.4], 2, ease((c - q.e) / 0.8)), 1) }
      if (c >= q.land) T[q.id] = 1 + (c - q.land)
    }
    if (c > L - 0.9) for (let i = 0; i < 16; i++) if ((c - (L - 0.9)) / 0.8 > ((i * 7) % 16) / 16) T[i] = 0
    for (; n < PK;) put([0, 0, 0], 0)
    pa.needsUpdate = true
    const dead = c > t0 && c < t1
    workers.forEach((w, i) => {
      const off = i === DEAD && dead, k2 = off ? Math.exp(-(c - t0) * 1.2) : 1
      tmp.copy(cy); if (off) tmp.copy(red)
      w.mat.uniforms.uTint.value.set(tmp.r, tmp.g, tmp.b, i * 0.71)
      w.mat.uniforms.uEmit.value = off ? 0.12 + k2 * (0.5 + 0.5 * Math.sin(t * 30)) : 1
    })
    B.lamp(1)
  }
  return B
}

// ---------------------------------------------------------------- WebSocket-демон: операторы на постоянной связи
function daemon(ctx, d) {
  const B = base(ctx, d)
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  // Узел связи в центре.
  k.cyl(2.7, 0.55, 8, M.gun, { y: TOP, bevel: 0.14, smooth: false })
  k.cyl(1.5, 6.6, 28, { c: '#151a26', metal: 0.6, rough: 0.28 }, { y: TOP + 0.5, bevel: 0.1 })
  for (let i = 0; i < 6; i++) { k.ring(1.5, 1.95, 0.32, 40, i % 2 ? M.steel : M.dark, { y: TOP + 1.1 + i * 1.0 }); k.ring(1.5, 1.72, 0.09, 40, M.neon, { y: TOP + 1.52 + i * 1.0 }) }
  k.cyl(1.7, 0.4, 28, M.steel, { y: TOP + 7.1, bevel: 0.1 }); k.cyl(0.9, 0.5, 24, M.neon, { y: TOP + 7.5, top: 0.6, bevel: 0.1 })
  // Рабочие места.
  const st = [[-5.9, 4.2, 0.42], [5.9, 4.2, -0.42], [-6.0, -4.6, 0.75], [6.0, -4.6, -0.75]]
  st.forEach(([x, z, ry]) => k.at(x, TOP, z, () => {
    k.box(3.4, 0.16, 1.5, { c: '#2a3040', rough: 0.35 }, { y: 1.35, z: -0.1, bevel: 0.05 }); k.box(3.3, 0.05, 0.06, M.neon, { y: 1.4, z: 0.66, bevel: 0 })
    for (const s of [1, -1]) k.box(0.14, 1.35, 1.2, M.gun, { x: s * 1.5, z: -0.1, bevel: 0.03 })
    k.box(0.5, 0.06, 0.5, M.gun, { y: 1.51, z: 0.1, bevel: 0.02 }); k.beam([0, 1.5, -0.05], [0, 2.1, -0.15], 0.14, M.gun)
    k.at(0, 3.05, 0.0, () => { k.slab(shapes.round(3.1, 1.95, 0.14), 0.12, M.dark, { bevel: 0.03 }) }, { rx: -0.08 })
    k.box(1.3, 0.05, 0.42, M.dark, { y: 1.51, z: 0.4, bevel: 0.02 })
    k.beam([0, 3.9, -0.1], [0, 4.55, -0.1], 0.07, M.steel)
    // Стул и человек в наушниках, сидит сбоку от стола.
  }, { ry }))
  B.add(solid(k, hull))
  const person = (q) => {
    const skin = { c: '#8d95ad', rough: 0.55 }, cloth = { c: '#2d3a63', rough: 0.7 }
    q.cyl(0.5, 0.12, 16, M.gun, { bevel: 0.03 }); q.cyl(0.08, 0.8, 8, M.steel, { y: 0.1 }); q.cyl(0.52, 0.16, 18, M.dark, { y: 0.85, bevel: 0.05 })
    q.lathe([[0.0, 1.0], [0.42, 1.02], [0.46, 1.3], [0.42, 1.75], [0.5, 2.05], [0.42, 2.25], [0.16, 2.36], [0.13, 2.5]], 16, cloth)
    q.lathe([[0, 2.42], [0.2, 2.46], [0.31, 2.65], [0.33, 2.85], [0.27, 3.07], [0.13, 3.18], [0, 3.2]], 16, skin)
    q.at(0, 2.8, 0, () => { q.ring(0.35, 0.42, 0.12, 18, M.dark, { rx: Math.PI / 2, z: -0.06, a0: 0, a1: Math.PI }); for (const s of [1, -1]) q.cyl(0.13, 0.12, 12, M.neon, { x: s * 0.33, rz: -s * Math.PI / 2, bevel: 0.03 }) })
    q.beam([0.33, 2.7, 0], [0.2, 2.58, -0.32], 0.035, M.dark)
    for (const s of [1, -1]) { q.beam([s * 0.46, 2.0, 0], [s * 0.52, 1.6, -0.42], 0.17, cloth); q.beam([s * 0.52, 1.6, -0.42], [s * 0.26, 1.62, -0.85], 0.14, skin); q.beam([s * 0.2, 1.05, 0], [s * 0.24, 1.05, -0.6], 0.22, cloth); q.beam([s * 0.24, 1.05, -0.6], [s * 0.24, 0.1, -0.62], 0.18, cloth) }
  }
  const pk0 = B.kit()
  st.forEach(([x, z, ry]) => pk0.at(x + Math.sin(ry) * 1.75, TOP, z + Math.cos(ry) * 1.75, () => person(pk0), { ry: ry + 0.12, s: 0.98 }))
  B.add(solid(pk0, hull))

  const uOn = { value: new Float32Array([1, 1, 1, 1]), size: 4 }
  const screens = st.map(([x, z, ry], i) => { const h = new Group(); h.position.set(x, TOP + 3.05, z); h.rotation.set(-0.08, ry, 0, 'YXZ'); const s = chatScreen(ctx.U, 2.9, 1.76, d.color, i * 0.31 + 0.1); s.position.z = 0.13; h.add(s); B.g.add(h); B.add(s, h); return s })
  // Лампы «в сети».
  const lamps = st.map(([x, z]) => { const m = B.hull(); const q = B.kit(); q.lathe([[0, -0.3], [0.21, -0.21], [0.3, 0], [0.21, 0.21], [0, 0.3]], 16, { c: '#ffffff', glow: 0.7, kind: 'accent' }); const o = B.add(solid(q, m)); o.position.set(x, TOP + 4.8, z); return m })
  // Трубы связи: стекло, свет внутри и пакеты в обе стороны одновременно.
  const cur = [], iA = [], iB = [], iC = [], PPR = 5
  const H0 = [0, TOP + 6.6, 0]
  st.forEach(([x, z], i) => {
    const a = [x * 0.2, H0[1], z * 0.25], c = [x, TOP + 5.1, z], b = [x * 0.72, TOP + 10.2, z * 0.8]
    const pts = bezier(a, b, c, 26)
    cur.push({ pts, color: d.color, seed: i * 0.19 })
    const gk = B.kit(); gk.tube(pts, 0.3, 9, { c: '#1a2440', metal: 0.5, rough: 0.1 })
    const gm = fxMaterial(ctx.U, {
      uniforms: { uOn1: { value: 1 }, uC: { value: new Color(d.color) } },
      vertex: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `varying vec3 vN, vW; uniform float uOn1; uniform vec3 uC; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float f = pow(1. - abs(dot(N, V)), 2.); gl_FragColor = finishAdd((uC * f * (.12 + .5 * uOn1) + studio(reflect(-V, N), .1) * .10) * powerAt(uOrigin.xz) * fogFade(vW)); }`,
    })
    const tube = new Mesh(gk.build(), gm); tube.renderOrder = 7; B.add(tube); cur[i].tube = gm
    for (let j = 0; j < PPR * 2; j++) { iA.push(...a, j / PPR + i * 0.13); iB.push(...b, j < PPR ? 1 : -1); iC.push(...c, i) }
  })
  B.add(glowLines(ctx.U, cur, { w: 0.05, halo: 0.2, base: 0.35, gap: 5, speed: 0.6, uniforms: { uOnA: uOn }, gain: '(vId < .5 ? uOnA[0] : vId < 1.5 ? uOnA[1] : vId < 2.5 ? uOnA[2] : uOnA[3])' }))
  const pk = B.kit(); pk.lathe([[0, -0.3], [0.1, -0.24], [0.14, -0.1], [0.14, 0.1], [0.1, 0.24], [0, 0.3]], 10, { c: '#ffffff', glow: 1, kind: 'accent' })
  B.add(hullSwarm(ctx.U, pk.build(), { iA: [4, iA], iB: [4, iB], iC: [4, iC] }, iA.length / 4, /* glsl */ `
    attribute vec4 iA, iB, iC; uniform float uOnA[4]; ${BEZ}
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      int id = int(iC.w + .5); float on = uOnA[id];
      float s = fract(uTime * .20 + iA.w); float e = iB.w > 0. ? s : 1. - s;
      vec3 t = bezT(iA.xyz, iB.xyz, iC.xyz, e), r = normalize(cross(vec3(0., 1., 0.), t)), u = cross(t, r);
      p = bez(iA.xyz, iB.xyz, iC.xyz, e) + (r * p.x + u * p.z + t * p.y) * on * smoothstep(0., .06, min(s, 1. - s)) + u * iB.w * .12;
      if (iB.w < 0.) tint.rgb = vec3(.75, 1., .35);
    }`, { tint: d.color, uniforms: { uOnA: uOn } }))
  B.shade([[0, 0, 4.4, 4.4], ...st.map(([x, z, r]) => [x, z, 3.2, 1.3, r, 0.8]), ...st.map(([x, z, r]) => [x + Math.sin(r) * 1.75, z + Math.cos(r) * 1.75, 0.8, 0.8, 0, 0.8])])
  nameplate(ctx, B, 'WebSocket daemon')
  B.lampAt(0, 7, 2)
  const L = 14, OFF = 1
  const on = new Color('#37ff80'), off = new Color('#ff4a5e')
  B.update = (t) => {
    const c = t % L
    const v = 1 - ease(seg(c, 7, 7.25)) + ease(seg(c, 11, 11.5))
    for (let i = 0; i < 4; i++) {
      const o = i === OFF ? v : 1
      uOn.value[i] = o; screens[i].material.uniforms.uOn.value = o; cur[i].tube.uniforms.uOn1.value = o
      const q = o > 0.5 ? on : off
      lamps[i].uniforms.uTint.value.set(q.r, q.g, q.b, 0); lamps[i].uniforms.uEmit.value = o > 0.5 ? 1 : 0.35 + 0.6 * (Math.sin(t * 6) > 0)
    }
    B.lamp(1.15)
  }
  return B
}

// ---------------------------------------------------------------- ESP32: настоящий модуль с антенной и радаром
function esp(ctx, d) {
  const B = base(ctx, d), { labels } = ctx
  const hull = B.hull()
  const k = B.kit()
  platform(k)
  // Плата модуля приподнята на стойках.
  const PY = TOP + 1.3
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { k.cyl(0.26, 1.3, 12, M.gold, { x: a * 5.6, y: TOP, z: b * 3.4 }); k.cyl(0.36, 0.14, 12, M.steel, { x: a * 5.6, y: PY + 0.36, z: b * 3.4, bevel: 0.04 }) }
  k.box(12.4, 0.36, 8, { c: '#0d1a1c', rough: 0.35 }, { y: PY, bevel: 0.05, open: false })
  for (let i = 0; i < 19; i++) for (const s of [1, -1]) { k.box(0.34, 0.4, 0.3, M.gold, { x: -5 + i * 0.55, y: PY - 0.02, z: s * 3.92, bevel: 0.02 }) }
  // Экран модуля с гравировкой.
  k.box(6.2, 0.95, 5.6, M.brushed, { x: -1.5, y: PY + 0.36, bevel: 0.12 }); k.box(6.5, 0.12, 5.9, M.tin, { x: -1.5, y: PY + 0.36, bevel: 0.03 })
  // Память, кварц, USB, кнопки.
  k.box(1.7, 0.42, 2.4, M.epoxy, { x: 3, y: PY + 0.36, z: -1.4, bevel: 0.06 }); k.box(1.2, 0.36, 0.8, M.steel, { x: 3, y: PY + 0.36, z: 0.7, bevel: 0.12 })
  k.box(1.7, 0.75, 1.6, M.steel, { x: -5.7, y: PY + 0.36, z: 0, bevel: 0.14 }); k.box(0.1, 0.4, 1.1, M.epoxy, { x: -6.56, y: PY + 0.53, bevel: 0 })
  for (const s of [1, -1]) { k.box(0.8, 0.3, 0.8, M.tin, { x: 5, y: PY + 0.36, z: s * 2.9, bevel: 0.04 }); k.cyl(0.24, 0.2, 14, M.black, { x: 5, y: PY + 0.66, z: s * 2.9, bevel: 0.04 }) }
  for (let i = 0; i < 9; i++) k.box(0.26, 0.2, 0.4, i % 2 ? { c: '#a9855c', rough: 0.45 } : M.black, { x: 2.2 + (i % 3) * 0.55, y: PY + 0.36, z: 1.9 + Math.floor(i / 3) * 0.62, bevel: 0.02 })
  k.box(0.3, 0.16, 0.3, { c: '#ff4a5e', glow: 1, kind: 'blink' }, { x: 5.2, y: PY + 0.36, z: 1.2, bevel: 0 }); k.box(0.3, 0.16, 0.3, { c: '#37ff80', glow: 1, kind: 'blink' }, { x: 5.2, y: PY + 0.36, z: 0.5, bevel: 0 })
  // Антенна на разъёме.
  const ax = 4.7, az = -1.6
  k.cyl(0.42, 0.5, 20, M.gold, { x: ax, y: PY + 0.36, z: az, bevel: 0.06 }); k.cyl(0.52, 0.9, 6, M.gold, { x: ax, y: PY + 0.8, z: az, bevel: 0.06, smooth: false })
  k.cyl(0.46, 1.6, 20, M.black, { x: ax, y: PY + 1.7, z: az, bevel: 0.06 }); k.cyl(0.44, 7.2, 20, M.black, { x: ax, y: PY + 3.3, z: az, top: 0.27, bevel: 0.1 }); k.ring(0.4, 0.5, 0.12, 24, M.neon, { x: ax, y: PY + 3.24, z: az }); k.ring(0.24, 0.33, 0.1, 20, M.neon, { x: ax, y: PY + 10.1, z: az })
  B.add(solid(k, hull))
  const ink = '#f4f4f8', ly = PY + 1.325
  B.g.add(labels.mesh([
    { r: labels.text('ESP32-WROVER-IE', { weight: 700, size: 84 }), h: 0.62, at: [-4.2, ly, 1.7], ax: X, ay: NZ, align: 0, a: 1, ink },
    { r: labels.text('Wi-Fi + BT', { weight: 500, size: 56 }), h: 0.5, at: [-4.2, ly, 0.85], ax: X, ay: NZ, align: 0, a: 1, ink },
    { r: labels.draw('wifi', 160, 130, (x) => { x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 13; x.lineCap = 'round'; for (const r of [32, 62, 92]) { x.beginPath(); x.arc(80, 112, r, -Math.PI * 0.76, -Math.PI * 0.24); x.stroke() } x.beginPath(); x.arc(80, 110, 10, 0, 7); x.fill() }), h: 1.9, at: [0.4, ly, -1.2], ax: X, ay: NZ, a: 1, ink },
  ]))
  B.shade([[0, 0, 11.6, 7.4, 0, 0.95]])
  nameplate(ctx, B, 'Wi-Fi audit')
  // Волны и радар.
  const dm = B.add(domes(ctx.U, 13, d.color)); dm.position.set(ax, 0.3, az)
  const R = 15, rd = B.add(radar(ctx.U, R, d.color)); rd.position.set(ax, 0.09, az)
  // Найденные сети: роутеры с полосками сигнала.
  const nets = [[-6.2, 9.4, 4], [2.2, 11.4, 3], [11.6, 6.2, 4], [13.4, -3.4, 2], [-9.8, 3.6, 2], [9.6, -9.6, 3]]
  const rk = B.kit()
  nets.forEach(([x, z]) => rk.at(x, 0, z, () => {
    rk.box(1.7, 0.36, 1.1, M.dark, { y: 0.04, bevel: 0.08 }); rk.beam([-0.65, 0.3, -0.45], [-0.8, 1.6, -0.55], 0.1, M.black); rk.beam([0.65, 0.3, -0.45], [0.8, 1.6, -0.55], 0.1, M.black)
    for (let i = 0; i < 4; i++) rk.box(0.1, 0.05, 0.1, { c: '#37ff80', glow: 0.8, kind: 'blink' }, { x: -0.4 + i * 0.26, y: 0.4, z: 0.35, bevel: 0 })
  }))
  B.add(solid(rk, hull))
  const bar = B.kit(); bar.box(0.24, 1, 0.24, { c: '#ffffff', glow: 0.7, kind: 'accent' }, { bevel: 0 })
  const ba = [], bb = []
  nets.forEach(([x, z, q]) => { for (let i = 0; i < 4; i++) { ba.push(x - 0.54 + i * 0.36, 2.1, z, Math.atan2(-(z - az), x - ax)); bb.push(0.35 + i * 0.32, i < q ? 1 : 0) } })
  const uA = { value: 0 }
  B.add(hullSwarm(ctx.U, bar.build(), { iA: [4, ba], iB: [2, bb] }, ba.length / 4, /* glsl */ `
    attribute vec4 iA; attribute vec2 iB; uniform float uA;
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      float d = mod(uA - iA.w, 6.28318); float hit = exp(-d * 2.2) + .22 * step(d, 6.2);
      float up = smoothstep(0., .25, d) ;
      p.y *= iB.x * mix(.4, 1., up); p += iA.xyz;
      tint.rgb = mix(vec3(.05), mix(tint.rgb, vec3(1.), hit * .4), iB.y); pw *= mix(.3, .35 + hit * 1.5, iB.y);
    }`, { tint: d.color, uniforms: { uA } }))
  B.lampAt(1, 7, 4)
  B.update = (t) => { const a = t * 1.15; uA.value = a; rd.material.uniforms.uA.value = a; B.lamp(1 + 0.25 * Math.sin(t * 2)) }
  return B
}

const MAKERS = { parser, sender, novostroy, vault, nexus, cipher, daemon, esp }

export function* buildDistricts(ctx) {
  for (const d of DISTRICTS) {
    const B = MAKERS[d.id](ctx, d)
    B.g.updateMatrixWorld(true)
    yield B
  }
}
void AdditiveBlending; void Vector4
