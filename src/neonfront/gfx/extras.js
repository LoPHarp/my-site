// Оружие в руках и на земле, парашюты, точки захвата, авиация, лучи и пузыри.
import * as THREE from 'three'
import { Geo } from './geo.js'
import { GUNS } from './guns.js'
import { material, LIB, TEAM } from './shaders.js'
import { damp } from '../core/math.js'

const PI = Math.PI, N = { c: [1, 1, 1], team: 1 }
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
const trs = (x, y, z, rx, ry, rz, s = 1) => M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, s, s))

// Все модели оружия, гранат и снарядов: пачка на каждый вид
export class Pack {
  constructor(scene, mat, cap = 34) { this.scene = scene; this.mat = mat; this.cap = cap; this.m = {} }
  get(id) {
    let m = this.m[id]
    if (!m) {
      const src = GUNS[id].geo, g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k])
      const n = id === 'g_rotor' ? 96 : id.startsWith('n_') || id === 'rocket' || id === 'boltp' ? 40 : this.cap
      g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4)); g.setAttribute('iSkin', new THREE.InstancedBufferAttribute(new Float32Array(n), 1))
      m = this.m[id] = new THREE.InstancedMesh(g, this.mat, n); m.max = n; m.count = 0; m.frustumCulled = false; m.layers.enable(1); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m)
    }
    return m
  }
  begin() { for (const k in this.m) this.m[k].count = 0 }
  add(id, e, team = 0, tint = 1, skin = 0) { const m = this.get(id); if (m.count >= m.max) return; const i = m.count++; m.instanceMatrix.array.set(e, i * 16); m.geometry.attributes.iCol.setXYZW(i, tint, tint, tint, team); m.geometry.attributes.iSkin.array[i] = skin }
  put(id, x, y, z, rx, ry, rz, s, team, tint) { trs(x, y, z, rx, ry, rz, s); this.add(id, M4.elements, team, tint) }
  end() { for (const k in this.m) { const m = this.m[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iCol.needsUpdate = m.geometry.attributes.iSkin.needsUpdate = true } } }
}

// Парашют-крыло
function canopyGeo() {
  const g = new Geo(), n = Geo.lite ? 7 : 11, R = 3.6, H = 4.7
  for (let i = 0; i < n; i++) {
    const a0 = ((i / n) - 0.5) * 1.55, a1 = (((i + 1) / n) - 0.5) * 1.55, am = (a0 + a1) / 2, w = 2 * R * Math.sin((a1 - a0) / 2) * 1.02
    g.push(Math.sin(am) * R, H - R + Math.cos(am) * R, 0, 0, 0, -am)
    const t = i % 2 === 0, o = t ? { c: [1, 1, 1], team: 1, em: 0.1 } : { c: [0.08, 0.08, 0.09] }
    g.side([[-1.05, 0.0], [-0.95, 0.2], [-0.4, 0.3], [0.5, 0.18], [1.05, 0.02], [0.4, 0.0]], w, { ...o, bevel: 0 })
    g.pop()
  }
  for (const a of [-0.72, -0.4, -0.12, 0.12, 0.4, 0.72]) for (const z of [-0.8, 0.7]) g.tube([Math.sign(a) * 0.24, 1.75, 0], [Math.sin(a) * R, H - R + Math.cos(a) * R, z], 0.008, 3, { c: [0.3, 0.3, 0.3] })
  return g.build()
}
export class Canopies {
  constructor(scene, mat, n) { const g = canopyGeo(); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4); g.setAttribute('iCol', this.c); this.m = new THREE.InstancedMesh(g, mat, n); this.m.frustumCulled = false; this.m.layers.enable(1); this.m.count = 0; this.fall = []; scene.add(this.m) }
  add(x, y, z, yaw, rx, rz, s, sy, team) { const i = this.m.count; if (i >= this.c.count) return; this.m.count++; trs(x, y, z, rx, yaw, rz); S.set(s, s * sy, s); M4.compose(V, Q, S); this.m.setMatrixAt(i, M4); this.c.setXYZW(i, 1, 1, 1, team) }
  drop(a) { this.fall.push({ x: a.x, y: a.y, z: a.z, yaw: a.yaw, t: 0, team: a.team }) }
  update(dt) { for (let i = this.fall.length - 1; i >= 0; i--) { const f = this.fall[i]; f.t += dt; if (f.t > 1.6) { this.fall.splice(i, 1); continue } const k = f.t / 1.6; this.add(f.x + Math.sin(f.yaw) * k * 3.4, f.y - k * 0.6, f.z + Math.cos(f.yaw) * k * 3.4, f.yaw, k * 1.5, 0, 1 - k * 0.25, Math.max(0.05, 1 - k * 1.02), f.team) } this.m.visible = this.m.count > 0; if (this.m.count) { this.m.instanceMatrix.needsUpdate = true; this.c.needsUpdate = true } }
}

// Точки захвата: светящийся круг, столб света и голографический флаг с буквой
export class Zones {
  constructor(scene, sim) {
    this.sim = sim; this.list = []
    if (sim.mode === 'royale') { this.wall(scene); return }
    const rg = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true); rg.translate(0, 0.5, 0)
    const fg = new THREE.PlaneGeometry(3.4, 2.1, 14, 5); fg.translate(1.7, 0, 0)
    const pg = new Geo(); pg.cyl(0.06, 0.1, 9.4, 8, { y: 4.7, c: [0.16, 0.17, 0.19], metal: 0.6 }).cyl(0.4, 0.6, 0.5, 8, { y: 0.2, c: [0.12, 0.12, 0.14], metal: 0.4 }).ico(0.16, 1, { y: 9.5, c: [1, 1, 1], team: 1, em: 1 }).cyl(0.34, 0.34, 0.07, 8, { y: 0.47, c: [1, 1, 1], team: 1, em: 1 })
    const poles = pg.build(); this.pc = new THREE.InstancedBufferAttribute(new Float32Array(sim.flags.length * 4).fill(1), 4); poles.setAttribute('iCol', this.pc)
    this.poles = new THREE.InstancedMesh(poles, material(), sim.flags.length); this.poles.frustumCulled = false; this.poles.layers.enable(1); scene.add(this.poles)
    sim.flags.forEach((f, i) => {
      // шпиль стоит в центре карты, там мачта сбоку
      const h = sim.world.height(f.x, f.z), c = new THREE.Color(1, 1, 1), [px, pz] = spot(sim.world, f.x, f.z), ph = sim.world.height(px, pz)
      this.poles.setMatrixAt(i, trs(px, ph, pz, 0, 0, 0))
      const u = { uC: { value: c }, uK: { value: 0 }, uP: { value: 0 } }
      const ring = new THREE.Mesh(rg, material({ noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide, uniforms: u,
        vs: 'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fs: `varying vec3 vP; varying vec3 vW; uniform vec3 uC; uniform float uK, uP; ${LIB}
          void main(){ float y = vP.y, a = atan(vP.z, vP.x) / 6.28318 + .5; float s = step(.5, fract(a * 40. + uTime * .25)); float k = pow(1. - y, 3.) * (.16 + .1 * uK) + smoothstep(.035, .0, abs(y - .06)) * .45 * (.35 + .65 * s); k += smoothstep(.02, .0, abs(y - .5 - .4 * sin(uTime * 2.))) * uK * .3;
            vec3 c = uC * k * 1.5; c *= smoothstep(3., 9., length(vW - uCam)) * exp(-length(vW - uCam) * uFogK * .7);
            #ifdef LDR
            c = tone(c) * .8;
            #endif
            gl_FragColor = vec4(c, 0.); }` }))
      ring.position.set(f.x, h - 0.4, f.z); ring.scale.set(f.r, 3.4, f.r); ring.renderOrder = 4; scene.add(ring)
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 80; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.font = '900 62px Unbounded, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ABCDE'[f.i], 64, 44)
      const tx = new THREE.CanvasTexture(cv)
      const flag = new THREE.Mesh(fg, material({ noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide, uniforms: { ...u, uT: { value: tx } },
        vs: 'uniform float uTime; varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec3 p = position; float k = uv.x; p.z += sin(uTime * 4. - uv.x * 6.) * .28 * k; p.y += sin(uTime * 3. - uv.x * 4.) * .08 * k; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fs: `varying vec2 vU; varying vec3 vW; uniform vec3 uC; uniform float uK, uP; uniform sampler2D uT; ${LIB}
          void main(){ float t = texture2D(uT, vec2(gl_FrontFacing ? vU.x : 1. - vU.x, vU.y)).a; float e = max(smoothstep(.96, 1., max(abs(vU.x - .5), abs(vU.y - .5)) * 2.), 0.); float sc = .75 + .25 * sin(vU.y * 90. + uTime * 6.); float fill = step(vU.y, uP);
            vec3 c = uC * (.16 + .4 * fill) * sc + uC * e * 1.6 + (uC * .6 + .6) * t * 1.7; float a = .28 + t * .6; c *= exp(-length(vW - uCam) * uFogK * .6);
            #ifdef LDR
            c = tone(c);
            #endif
            gl_FragColor = vec4(c, a * .55); }` }))
      flag.position.set(px, ph + 8.2, pz); flag.renderOrder = 4; scene.add(flag)
      this.list.push({ f, ring, flag, u, col: c, px, pz, ph })
    })
    this.poles.instanceMatrix.needsUpdate = true
  }
  // стена круга в королевской битве
  wall(scene) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); g.translate(0, 0.5, 0)
    this.ringR = { value: 1 }
    const m = new THREE.Mesh(g, material({ noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide, uniforms: { uR: this.ringR },
      vs: 'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fs: `varying vec3 vP; varying vec3 vW; uniform float uR; ${LIB}
        void main(){ float y = vP.y, a = atan(vP.z, vP.x) * uR; float s = .5 + .5 * sin(a * .9 + vW.y * .8 - uTime * 2.6);
          float k = pow(1. - y, 1.3) * (.3 + .35 * pow(s, 4.)) + smoothstep(.02, 0., abs(y - .12 - .03 * sin(uTime * 1.3))) * .6;
          vec3 c = vec3(.2, .65, 1.) * k * 2.2; c *= smoothstep(1., 7., length(vW - uCam)) * exp(-length(vW - uCam) * uFogK * .35);
          #ifdef LDR
          c = tone(c) * .8;
          #endif
          gl_FragColor = vec4(c, k * .5); }` }))
    m.frustumCulled = false; m.renderOrder = 4; scene.add(m); this.ring = m
  }
  update(dt, cam) {
    if (this.ring) { const Z = this.sim.zone; this.ring.position.set(Z.x, -3, Z.z); this.ring.scale.set(Z.r, 34, Z.r); this.ringR.value = Z.r; return }
    for (const z of this.list) {
      const f = z.f, w = f.owner < 0 ? WHITE : TEAM[f.owner], k = 1 - Math.exp(-dt * 5); z.col.r += (w.r - z.col.r) * k; z.col.g += (w.g - z.col.g) * k; z.col.b += (w.b - z.col.b) * k
      z.u.uK.value = damp(z.u.uK.value, f.contested ? 1 : 0, 5, dt); z.u.uP.value = f.owner >= 0 ? 1 : Math.abs(f.p)
      const d = Math.hypot(cam.position.x - f.x, cam.position.z - f.z); z.ring.visible = d < 170; z.flag.visible = d < 260; z.flag.rotation.y = 0.6
      this.pc.setXYZW(f.i, z.col.r, z.col.g, z.col.b, 2)
    }
    this.pc.needsUpdate = true
  }
}
// свободное место под мачту рядом с центром точки
const spot = (w, x, z) => { for (let r = 0; r < 11; r += 0.8) for (let i = 0; i < 12; i++) { const X = x + Math.cos(i * 0.5236) * r, Z = z + Math.sin(i * 0.5236) * r, h = w.height(X, Z), e = { x: X, y: h, z: Z }; w.push(e, 1.1, 3); if (Math.hypot(e.x - X, e.z - Z) < 0.01 && w.ceiling(X, Z, h, 1, 1.4) > h + 14) return [X, Z] } return [x, z] }
const WHITE = new THREE.Color(0.85, 0.8, 0.75)

function jetGeo() {
  const g = new Geo(), H = [0.07, 0.072, 0.08]
  g.side([[-7, 0], [-4.6, 0.5], [-3.4, 0.95], [-1.6, 0.85], [5, 0.5], [5.6, 0], [4, -0.4], [-4, -0.4]], 1.1, { bevel: 0.25, c: H, metal: 0.3 }).side([[-4.4, 0.62], [-3.4, 1.05], [-2, 0.92], [-2, 0.6]], 0.7, { bevel: 0.12, c: [0.02, 0.05, 0.1], metal: 1 })
  for (const s of [-1, 1]) { const w = new THREE.Shape([[0.4, -2.2], [5, 2.6], [5, 3.6], [0.4, 3.4]].map(([x, z]) => new THREE.Vector2(x * s, -z))); const e = new THREE.ExtrudeGeometry(w, { depth: 0.1, bevelEnabled: false }); e.rotateX(-PI / 2); g.add(e, { y: -0.05, c: H, metal: 0.3 }); g.box(3.6, 0.03, 0.12, { x: s * 2.9, y: 0.08, z: 3.1, ry: -s * 0.05, ...N, em: 1 }); g.push(s * 0.75, 0.4, 4.2, 0, 0, -s * 0.35).side([[-0.9, 0], [0.6, 1.9], [1.3, 1.9], [1, 0]], 0.08, { bevel: 0.02, c: H }).pop(); g.cyl(0.36, 0.42, 1.2, 12, { axis: 'z', x: s * 0.45, y: 0.05, z: 5.4, c: [0.03, 0.03, 0.03], metal: 0.6 }).cyl(0.3, 0.3, 0.05, 12, { axis: 'z', x: s * 0.45, y: 0.05, z: 6.0, c: [1, 0.5, 0.2], em: 1 }) }
  return g.build()
}
// Самолёты, орбитальный луч, пузыри ЭМИ и чёрной дыры
export class Strikes {
  constructor(scene, mat) {
    const g = jetGeo(); this.c = new THREE.InstancedBufferAttribute(new Float32Array(6 * 4).fill(1), 4); g.setAttribute('iCol', this.c); this.jm = new THREE.InstancedMesh(g, mat, 6); this.jm.frustumCulled = false; this.jm.count = 0; scene.add(this.jm); this.jets = []
    this.scene = scene
    const add = (o) => material({ noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide, ...o })
    this.beamMat = add({ uniforms: { uC: { value: new THREE.Color() }, uK: { value: 0 } }, vs: 'varying vec3 vP, vN, vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fs: `varying vec3 vP, vN, vW; uniform vec3 uC; uniform float uK; uniform sampler2D uNoise; ${LIB}
      void main(){ float f = abs(dot(normalize(uCam - vW), normalize(vN))); float n = texture2D(uNoise, vec2(atan(vP.z, vP.x) * .3, vP.y * 1.2 + uTime * 1.6)).g; float k = pow(f, 2.5) * (.7 + n) * uK; vec3 c = uC * uC * k * 3.5 + vec3(1.6) * smoothstep(.82, 1., f) * uK * 2.; 
        #ifdef LDR
        c = tone(c);
        #endif
        gl_FragColor = vec4(c, 0.); }` })
    const cg = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); cg.translate(0, 0.5, 0); this.beam = new THREE.Mesh(cg, this.beamMat); this.beam.visible = false; this.beam.frustumCulled = false; this.beam.renderOrder = 8; scene.add(this.beam); this.laser = null
    const sg = new THREE.SphereGeometry(1, 32, 20)
    this.bub = Array.from({ length: 5 }, () => { const u = { uC: { value: new THREE.Color() }, uK: { value: 0 }, uD: { value: 0 } }; const m = new THREE.Mesh(sg, add({ side: THREE.FrontSide, uniforms: u, vs: 'varying vec3 vN, vW, vP; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }', fs: `varying vec3 vN, vW, vP; uniform vec3 uC; uniform float uK, uD; uniform sampler2D uNoise; ${LIB}
      void main(){ float f = 1. - abs(dot(normalize(uCam - vW), normalize(vN))); float n = texture2D(uNoise, vP.xy * .4 + vP.z * .3 + uTime * .1).g; vec3 c = uC * (pow(f, 3.) * 2.4 + smoothstep(.53, .58, n) * smoothstep(.63, .58, n) * 2. * (1. - uD)) * uK; float a = uD * smoothstep(1., .82, f);
        #ifdef LDR
        c = tone(c);
        #endif
        gl_FragColor = vec4(c, a); }` })); m.visible = false; m.renderOrder = 5; scene.add(m); return { m, u, t: 0, life: 0, r: 1, hole: null } })
    this.bi = 0
  }
  jet(x, z, y, yaw, team, delay = 2.6) { const sp = 125, fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const o of [0, 1]) this.jets.push({ x: x - fx * sp * delay + (o ? -fz * 16 - fx * 14 : 0), y: y + 44 + o * 4, z: z - fz * sp * delay + (o ? fx * 16 - fz * 14 : 0), fx: fx * sp, fz: fz * sp, yaw, team, t: 0, wing: o }) }
  bubble(x, y, z, r, c, life, hole) { const b = this.bub[this.bi = (this.bi + 1) % this.bub.length]; Object.assign(b, { t: 0, life, r, hole }); b.m.position.set(x, y, z); b.u.uC.value.setRGB(...c); b.u.uD.value = hole ? 1 : 0 }
  update(dt, fx, W) {
    this.jm.count = 0
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i]; j.t += dt; if (j.t > 7) { this.jets.splice(i, 1); continue }
      const up = Math.max(0, j.t - 3.1); j.x += j.fx * dt; j.z += j.fz * dt; j.y += up * up * 5 * dt
      if (this.jm.count < 6) { const n = this.jm.count++; this.jm.setMatrixAt(n, trs(j.x, j.y, j.z, Math.min(0.6, up * 0.3), j.yaw, up * 0.5 * (j.wing ? 1 : -1))); this.c.setXYZW(n, 1, 1, 1, Math.max(0, j.team)) }
      fx.glow(j.x + Math.sin(j.yaw) * 6.6, j.y, j.z + Math.cos(j.yaw) * 6.6, 1.5, 0.12, [1, 0.5, 0.2], 3)
      if (Math.random() < dt * 40) fx.smoke(j.x + Math.sin(j.yaw) * 7, j.y, j.z + Math.cos(j.yaw) * 7, 0, 0, 0, 0.7, 0.9, 1.6, [0.5, 0.5, 0.55], 0.25, 0, 1, 0)
    }
    this.jm.visible = this.jm.count > 0; if (this.jm.count) { this.jm.instanceMatrix.needsUpdate = true; this.c.needsUpdate = true }
    const L = this.laser, u = this.beamMat.uniforms
    u.uK.value = damp(u.uK.value, L ? 1 : 0, L ? 9 : 7, dt); this.beam.visible = u.uK.value > 0.02
    if (L) { const y = W.height(L.x, L.z); this.beam.position.set(L.x, y - 1, L.z); u.uC.value.copy(L.team >= 0 ? TEAM[L.team] : WHITE) }
    if (this.beam.visible) { const w = 2.3 * u.uK.value * (0.92 + 0.08 * Math.sin(performance.now() * 0.05)); this.beam.scale.set(w, 260, w) }
    for (const b of this.bub) {
      if (b.life <= 0) { b.m.visible = false; continue }
      b.t += dt; const k = b.t / b.life; if (k >= 1) { b.life = 0; b.m.visible = false; continue }
      b.m.visible = true
      if (b.hole) { const s = b.r * Math.min(1, b.t * 5) * (0.9 + 0.12 * Math.sin(b.t * 32)) * (k > 0.94 ? (1 - k) / 0.06 : 1); b.m.scale.setScalar(Math.max(0.01, s)); b.u.uK.value = 2.2 } else { b.m.scale.setScalar(Math.max(0.01, b.r * (1 - (1 - k) ** 3))); b.u.uK.value = (1 - k) ** 1.4 }
    }
  }
}
