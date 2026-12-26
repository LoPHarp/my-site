import { CylinderGeometry, Group, Mesh, PlaneGeometry, Vector3 } from 'three'
import { Kit, M, shapes } from './kit.js'
import { beamMaterial, hullMaterial } from './materials.js'
import { fxMaterial, hullSwarm } from './fx.js'
import { LIME, SLOT, rad } from './layout.js'

const X = [1, 0, 0], NZ = [0, 0, -1]

// Кристалл процессора: светящийся план блоков, по нему бегут вспышки.
function dieMaterial(U) {
  return fxMaterial(U, {
    blend: 1, transparent: false, depthWrite: true,
    uniforms: { uOpen: { value: 0 } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform float uOpen;
      vec4 cell(vec2 p, out float id){ // делим квадрат на блоки разного размера
        vec2 lo = vec2(0.), hi = vec2(1.); id = 1.;
        for (int i = 0; i < 6; i++) {
          float h = hash21(vec2(id, 3.7)); vec2 s = hi - lo; float cut = mix(.32, .68, h);
          if (s.x > s.y) { float m = lo.x + s.x * cut; if (p.x < m) { hi.x = m; id = id * 2.; } else { lo.x = m; id = id * 2. + 1.; } }
          else { float m = lo.y + s.y * cut; if (p.y < m) { hi.y = m; id = id * 2.; } else { lo.y = m; id = id * 2. + 1.; } }
          if (i > 3 && hash11(id) < .35) break;
        }
        return vec4(lo, hi);
      }
      void main(){
        float id; vec4 b = cell(vQ, id);
        vec2 d = min(vQ - b.xy, b.zw - vQ); float e = min(d.x, d.y); float f = fwidth(vQ.x) + .0004;
        float h = hash11(id * .37), h2 = hash11(id * 1.91);
        vec2 q = (vQ - b.xy) * mix(60., 170., h);
        float tex = h2 < .4 ? step(.5, fract(q.x)) : h2 < .7 ? step(.35, fract(q.x)) * step(.35, fract(q.y)) : step(.5, fract(q.x + q.y));
        tex = mix(tex, .5, smoothstep(.3, .9, fwidth(q.x)));
        float act = pow(.5 + .5 * sin(uTime * (.8 + h * 2.4) + h2 * 40.), 4.);
        vec3 lime = vec3(.56, 1., .05), vio = vec3(.20, .11, 1.), cy = vec3(.05, .75, 1.);
        vec3 col = h < .55 ? lime : h < .8 ? vio : cy;
        float in_ = smoothstep(.0035, .0035 + f * 2., e);
        vec3 c = vec3(.004) + col * in_ * (.05 + tex * (.10 + act * 1.15));
        c += vec3(1., .72, .35) * (1. - in_) * .05;
        float sw = fract(uTime * .22); c += lime * exp(-abs(vQ.x + vQ.y - sw * 2.6 + .3) * 16.) * in_ * 1.1;
        gl_FragColor = finish(applyFog(c * (.4 + 1.5 * uOpen) * smoothstep(-1., 4., uPower), vW), 1.);
      }`,
  })
}

export function buildCore({ U, labels, quality }) {
  const g = new Group()
  const hull = hullMaterial(U, { tint: LIME })
  hull.uniforms.uLamp.value.set(0, 2.6, 0, 1.1)

  const k = new Kit()
  // Гнездо, рычаг, ножки.
  k.box(17, 0.5, 17, M.epoxy, { bevel: 0.2 })
  k.box(15.4, 0.42, 15.4, M.board, { y: 0.5, bevel: 0.08 })
  for (let s = 0; s < 4; s++) k.at(0, 0, 0, () => {
    for (let i = 0; i < 22; i++) k.box(0.26, 0.1, 0.9, M.gold, { x: -7.56 + i * 0.72, y: 0.03, z: 8.75, bevel: 0 })
    k.box(15.6, 0.07, 0.09, M.neon, { y: 0.92, z: 7.62, bevel: 0 })
    for (let i = 0; i < 13; i++) k.box(0.42, 0.24, 0.24, i % 3 ? { c: '#a9855c', rough: 0.45 } : M.black, { x: -5.4 + i * 0.9, y: 0.92, z: 6.55, bevel: 0.03 })
    k.box(1.1, 0.5, 1.1, M.dark, { x: 6.6, y: 0.92, z: 6.6, bevel: 0.1 })
    k.cyl(0.3, 0.08, 14, M.steel, { x: 6.6, y: 1.42, z: 6.6, bevel: 0.03 })
  }, { ry: (s * Math.PI) / 2 })
  k.box(11, 0.32, 11, { c: '#101820', metal: 0.5, rough: 0.2 }, { y: 0.92, bevel: 0.08 })
  k.tube([[8.9, 0.6, -7], [8.9, 0.6, 7.4], [8.9, 0.6, 7.9], [8.4, 0.6, 8.3]], 0.11, 7, M.steel)
  g.add(solid(k, hull))

  const die = new Mesh(new PlaneGeometry(9.8, 9.8), dieMaterial(U))
  die.rotation.x = -Math.PI / 2; die.position.y = 1.27; die.layers.enable(1)
  g.add(die)

  // Стеклянные слои между кристаллом и крышкой.
  const layers = []
  for (let i = 0; i < 2; i++) {
    const f = new Kit()
    const o = shapes.round(10.6 - i * 0.6, 10.6 - i * 0.6, 0.6), n = shapes.round(10.0 - i * 0.6, 10.0 - i * 0.6, 0.5)
    f.at(0, 0, 0, () => f.frame(o, n, 0.1, M.gun), { rx: -Math.PI / 2 })
    f.at(0, 0, 0, () => f.frame(n, shapes.round(9.9 - i * 0.6, 9.9 - i * 0.6, 0.45), 0.05, M.neon, { z: 0.02 }), { rx: -Math.PI / 2 })
    for (let j = 0; j < 7; j++) { const p = -3.9 + j * 1.3; f.box(0.05, 0.03, 9.6, M.neonDim, { x: p, y: 0.03, bevel: 0 }); f.box(9.6, 0.03, 0.05, M.neonDim, { z: p, y: 0.03, bevel: 0 }) }
    const m = solid(f, hull); layers.push(m); g.add(m)
  }

  // Крышка с именем.
  const lid = new Group()
  const l = new Kit()
  l.box(12.4, 0.46, 12.4, M.brushed, { bevel: 0.14, open: false })
  l.box(10, 0.34, 10, M.brushed, { y: 0.46, bevel: 0.2 })
  l.box(11.9, 0.05, 11.9, M.neon, { y: -0.05, bevel: 0, open: false })
  l.cyl(0.62, 0.05, 28, { c: LIME, glow: 0.75, kind: 'light' }, { x: -3.35, y: 0.8, z: 0.05 })
  l.ring(0.7, 0.8, 0.06, 28, M.gun, { x: -3.35, y: 0.8, z: 0.05 })
  const lidMesh = solid(l, hull)
  lid.add(lidMesh)
  const name = labels.text('Denys', { weight: 700, size: 150 })
  const small = labels.text('LoPHarp', { weight: 500, size: 60 })
  const ink = '#0a0b0d'
  lid.add(labels.mesh([
    { r: name, h: 2.05, at: [-2.4, 0.812, 0], ax: X, ay: NZ, ink, a: 1, align: 0 },
    { r: small, h: 0.62, at: [-3.95, 0.812, 3.9], ax: X, ay: NZ, ink, a: 1, align: 0 },
    { r: labels.text('2026', { weight: 500, size: 60 }), h: 0.62, at: [4.1, 0.812, 3.9], ax: X, ay: NZ, ink, a: 1, align: 1 },
  ]))
  g.add(lid)

  // Луч вверх и свет в щели.
  const beam = new Mesh(new CylinderGeometry(3.4, 2.6, 60, 32, 1, true).translate(0, 30, 0), beamMaterial(U, { color: LIME, power: 0.17, height: 60, soft: 3.4 }))
  beam.renderOrder = 9; beam.position.y = 5.6
  const inner = new Mesh(new CylinderGeometry(0.16, 0.34, 60, 20, 1, true).translate(0, 30, 0), beamMaterial(U, { color: '#e9ffb0', power: 0.22, height: 60, soft: 2.4 }))
  inner.renderOrder = 9; inner.position.y = 5.6
  g.add(beam, inner)

  const update = (t, dt, s) => {
    const o = s.open
    const bob = Math.sin(t * 0.7) * 0.14 * o
    lid.position.y = 1.28 + o * 3.5 + bob
    lid.rotation.y = 0
    lid.rotation.z = Math.sin(t * 0.43) * 0.018 * o; lid.rotation.x = Math.cos(t * 0.37) * 0.018 * o
    layers.forEach((m, i) => { m.position.y = 1.3 + o * (1.1 + i * 1.15) + bob * (0.4 + i * 0.3) })
    die.material.uniforms.uOpen.value = o
    hull.uniforms.uLamp.value.w = 0.25 + o * 1.5
    hull.uniforms.uEmit.value = 0.3 + 0.7 * Math.min(1, s.power / 10)
    beam.material.uniforms.uK.value = 0.075 * o; inner.material.uniforms.uK.value = 0.34 * o
  }
  return { group: g, update }
}

export function solid(kit, mat) {
  const m = new Mesh(kit.build(), mat)
  m.layers.enable(1)
  return m
}

// Свободное место: гнездо с контактами и призрак будущей детали.
export function buildSlot({ U, labels, quality, text }) {
  const g = new Group()
  g.position.set(SLOT.pos[0], 0, SLOT.pos[1])
  g.rotation.y = rad(SLOT.yaw)
  const hull = hullMaterial(U, { tint: SLOT.color })
  hull.uniforms.uOrigin.value.set(SLOT.pos[0], 0, SLOT.pos[1])
  hull.uniforms.uLamp.value.set(SLOT.pos[0], 4, SLOT.pos[1], 0.5)
  const k = new Kit()
  const flat = { rx: -Math.PI / 2 }
  k.at(0, 0, 0, () => k.frame(shapes.round(16, 16, 1), shapes.round(13.2, 13.2, 0.5), 0.95, M.dark), flat)
  k.at(0, 0.95, 0, () => k.frame(shapes.round(14.2, 14.2, 0.7), shapes.round(13.9, 13.9, 0.65), 0.05, M.neon), flat)
  k.box(13.2, 0.3, 13.2, M.epoxy, { bevel: 0 })
  for (const s of [1, -1]) for (const r of [1, -1]) { k.cyl(0.42, 0.12, 16, M.steel, { x: s * 7.35, z: r * 7.35, y: 0.95, bevel: 0.04 }); k.box(0.6, 0.02, 0.1, M.epoxy, { x: s * 7.35, z: r * 7.35, y: 1.07, bevel: 0 }) }
  k.at(-7.4, 0, -7.4, () => {}, {})
  k.box(1.4, 0.5, 3, M.gun, { x: -8.3, y: 0.1, z: 0, bevel: 0.1 }); k.box(1.4, 0.5, 3, M.gun, { x: 8.3, y: 0.1, z: 0, bevel: 0.1 })
  g.add(solid(k, hull))

  // Контакты: поле золотых штырьков, по которому ходит волна.
  const pin = new Kit(); pin.cyl(0.13, 0.42, 6, M.gold, { y: 0, bevel: 0.05 })
  const n = quality.lite ? 11 : 17, st = 12 / (n - 1), a = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!(Math.abs(i - (n - 1) / 2) < n * 0.14 && Math.abs(j - (n - 1) / 2) < n * 0.14)) a.push(-6 + i * st, 0.3, -6 + j * st)
  const pins = hullSwarm(U, pin.build(), { iA: [3, a] }, a.length / 3, /* glsl */ `
    attribute vec3 iA; uniform float uSlot;
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      float w = sin(length(iA.xz) * 1.1 - uTime * 2.2);
      p.y *= 1. + max(w, 0.) * .8;
      p += iA;
      vM.z = smoothstep(.55, 1., w) * (.10 + uSlot * .30);
    }`, { tint: SLOT.color, uniforms: {} })
  pins.material.uniforms.uOrigin.value.copy(hull.uniforms.uOrigin.value)
  pins.material.uniforms.uLamp.value.copy(hull.uniforms.uLamp.value)
  g.add(pins)

  // Призрак: пунктирный контур будущей детали. При наведении на кнопку она собирается из кубиков и садится в гнездо.
  const ghost = new Group()
  const box = new Kit(); box.box(12.2, 1.5, 12.2, M.neon, { bevel: 0, open: false })
  const gm = fxMaterial(U, {
    uniforms: { uIn: { value: 0 } },
    vertex: `varying vec3 vW, vL; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec3 vW, vL; uniform float uIn, uSlot;
      void main(){
        vec3 p = vec3(vL.x, vL.y - .75, vL.z), e = vec3(6.1, .75, 6.1) - abs(p);
        float lo = min(e.x, min(e.y, e.z)), hi = max(e.x, max(e.y, e.z)), mid = e.x + e.y + e.z - lo - hi;
        float f = fwidth(p.x) + fwidth(p.y) + fwidth(p.z);
        float edge = smoothstep(.055 + f, .02, mid);
        float run = e.x > 1. ? p.x : e.z > 1. ? p.z : p.y;
        float dash = smoothstep(.32, .38, abs(fract(run * .55 - uTime * .35) - .5) + uSlot * .4 + step(hi, 1.2));
        vec2 g = abs(fract(p.xz * .41) - .5); float w = fwidth(p.x) * .41 + fwidth(p.z) * .41;
        float grid = smoothstep(.5 - w - .012, .5, max(g.x, g.y)) * step(e.y, .01);
        float a = edge * dash * .9 + grid * .035 * (1. - uSlot) + .010;
        gl_FragColor = finishAdd(vec3(.56, 1., .05) * a * uIn * powerAt(uOrigin.xz) * fogFade(vW));
      }`,
  })
  gm.uniforms.uOrigin.value.set(SLOT.pos[0], 0, SLOT.pos[1], 0)
  const gh = new Mesh(box.build(), gm); gh.renderOrder = 8
  ghost.add(gh); g.add(ghost)

  const cube = new Kit(), m2 = quality.lite ? 8 : 12, cs = 11.9 / m2, ca = []
  cube.box(cs * 0.93, 1.3, cs * 0.93, { c: '#14141a', metal: 0.55, rough: 0.32 }, { bevel: quality.lite ? 0 : 0.07 })
  for (let i = 0; i < m2; i++) for (let j = 0; j < m2; j++) ca.push(-5.95 + (i + 0.5) * cs, Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1, -5.95 + (j + 0.5) * cs)
  const cubes = hullSwarm(U, cube.build(), { iA: [3, ca] }, ca.length / 3, /* glsl */ `
    attribute vec3 iA; uniform float uSlot;
    void animate(inout vec3 p, inout vec3 n, inout vec4 tint, inout float pw){
      float k = clamp(uSlot * 1.75 - iA.y * .75, 0., 1.); k = 1. - pow(1. - k, 3.);
      float a = (1. - k) * (iA.y * 7. - 3.5), c = cos(a), s = sin(a);
      p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
      p *= k;
      vec3 o = vec3(iA.x, .1, iA.z);
      o.xz *= 1. + (1. - k) * (.5 + iA.y); o.y += (1. - k) * (5. + iA.y * 9.);
      p += o;
      float r = max(abs(iA.x), abs(iA.z));
      vM.z = (1. - k) * .5 + smoothstep(.6, 1., sin(r * 1.3 - uTime * 3.)) * .22 * k;
    }`, { tint: SLOT.color, uniforms: {} })
  cubes.material.uniforms.uOrigin.value.copy(hull.uniforms.uOrigin.value)
  cubes.material.uniforms.uLamp.value.copy(hull.uniforms.uLamp.value)
  ghost.add(cubes)

  const col = new Mesh(new CylinderGeometry(8.4, 6.2, 26, 4, 1, true).rotateY(Math.PI / 4).translate(0, 13, 0), beamMaterial(U, { color: SLOT.color, power: 0.1, height: 26, soft: 0.8 }))
  col.renderOrder = 9; col.position.y = 0.6
  g.add(col)

  const lab = labels.text(text, { weight: 700, size: 92 })
  const hh = Math.min(1.3, 14 / lab.k)
  g.add(labels.mesh([{ r: lab, h: hh, at: [0, 0.06, 9.6], ax: X, ay: NZ, a: 0.9, ink: LIME }]))

  let take = 0, flash = 0, landed = false
  const ease = (x) => x * x * (3 - 2 * x)
  const update = (t, dt, s) => {
    take = Math.min(1, Math.max(0, take + dt * (s.take ? 0.62 : -1.1)))
    U.uSlot.value = take
    const near = s.near, fall = ease(Math.max(0, (take - 0.62) / 0.38)), down = fall * fall
    // Деталь села: вспышка и волна по всей плате.
    if (take >= 1 && !landed) { landed = true; flash = 1; const o = U.uRipple.value.reduce((m, v) => (v.z < m.z ? v : m)); o.set(SLOT.pos[0], SLOT.pos[1], t, 1.4) }
    if (take < 0.7) landed = false
    flash *= Math.exp(-dt * 1.6)
    cubes.visible = take > 0.001
    ghost.position.y = (6.2 + Math.sin(t * 0.9) * 0.4) * (1 - down) + 0.62 * down
    ghost.rotation.y = Math.sin(t * 0.35) * 0.18 * (1 - ease(Math.min(1, take * 1.6)))
    gm.uniforms.uIn.value = (0.45 + near * 0.55) * (1 + flash * 1.5)
    col.material.uniforms.uK.value = 0.012 + near * 0.022 + take * 0.02 + flash * 0.16
    hull.uniforms.uBoost.value = take * 0.6 + flash
    hull.uniforms.uLamp.value.w = 0.45 + take * 0.7 + flash * 2
    cubes.material.uniforms.uLamp.value.w = 0.7 + flash * 2
  }
  return { group: g, update, center: new Vector3(SLOT.pos[0], 2, SLOT.pos[1]) }
}
