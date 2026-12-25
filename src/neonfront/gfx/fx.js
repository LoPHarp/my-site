// Частицы, трассеры, обломки, следы попаданий, вспышки света. Каждая группа рисуется одним вызовом.
import * as THREE from 'three'
import { material, U, LIB, NL } from './shaders.js'
import { clamp, lerp, smooth, TAU } from '../core/math.js'

const R = Math.random, rr = (a, b) => a + (b - a) * R()
const ST = 22 // x y z vx vy vz size grow life max r g b a heat type rot vr drag grav fade floor
export const PT = { smoke: 0, glow: 1, spark: 2, star: 3, ring: 4, flame: 5 }

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g }
const inst = (g, name, n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
const flush = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true }

export class Fx {
  constructor(scene, world, q) {
    this.world = world; this.q = q; this.k = [0.4, 0.7, 1, 1.25][q.level]
    this.N = q.parts; this.P = new Float32Array(this.N * ST); this.head = 0
    this.cap = this.N + (q.level ? 420 : 170)
    this.lights = []; this.beams = []; this.lampT = 0
    // --- частицы ---
    const g = this.pg = quad(); this.aP = inst(g, 'aP', this.cap, 4); this.aQ = inst(g, 'aQ', this.cap, 4); this.aR = inst(g, 'aR', this.cap, 4); this.aV = inst(g, 'aV', this.cap, 3)
    this.pm = material({
      noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide,
      vs: `attribute vec4 aP, aQ, aR; attribute vec3 aV; varying vec2 vU; varying vec4 vQ; varying vec4 vR; varying vec3 vW; varying vec3 vL;
        uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}];
        void main(){
          vU = position.xy; vQ = aQ; vR = aR; vec3 c = aP.xyz;
          vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec2 p = position.xy; float ty = aR.y;
          if (ty > 1.5 && ty < 2.5) { // искра вытянута по скорости
            vec3 v = aV; float L = length(v); vec3 d = L > .001 ? v / L : up; vec3 s = normalize(cross(d, cameraPosition - c) + 1e-5);
            c += s * p.x * aP.w + d * p.y * (aP.w + L * .022);
          } else if (ty > 3.5 && ty < 4.5) { c += vec3(p.x, 0., p.y) * aP.w; }
          else { float a = aR.x, cs = cos(a), sn = sin(a); p = mat2(cs, sn, -sn, cs) * p; if (ty > 4.5) p = position.xy * vec2(.62, 1.15); c += (rt * p.x + up * p.y) * aP.w; }
          vW = c; vL = vec3(0.);
          if (ty < .5) for (int i = 0; i < ${NL}; i++) { vec3 q = uLP[i].xyz - aP.xyz; float r = uLP[i].w * 1.15, l = length(q); if (l < r) { float k = 1. - l / r; vL += uLC[i] * k * k * .55; } }
          gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.);
          if (ty < .5 || ty > 4.5) gl_Position.z -= .0; else gl_Position.z -= .0015 * gl_Position.w;
        }`,
      fs: `varying vec2 vU; varying vec4 vQ; varying vec4 vR; varying vec3 vW; varying vec3 vL; uniform sampler2D uNoise;
      ${LIB}
      void main(){
        float r = length(vU), ty = vR.y; vec3 c = vec3(0.); float a = 0., add = 0.;
        if (ty < .5) {
          vec4 n = texture2D(uNoise, vU * .13 + vR.z * vec2(3.7, 7.1) + vR.w * .03);
          float dn = 1. - r; if (dn <= 0.) discard;
          a = smoothstep(.0, .6, dn * 1.3 + (n.r * .8 + n.g * .65 - .78) * .95) * smoothstep(0., .25, dn) * vQ.a;
          if (a < .004) discard;
          #ifdef LITE
          vec3 L = uTop * .9 + uHor * .45 + uSunCol * .3 * (.6 + .4 * vU.y);
          #else
          vec3 N = normalize(vec3(vU + (n.gr - .5) * 1.1, sqrt(max(.05, 1. - r * r)))); vec3 sv = (viewMatrix * vec4(uSun, 0.)).xyz;
          float w = clamp(dot(N, sv) * .55 + .45, 0., 1.);
          vec3 L = uSunCol * w * w * .85 + mix(uGnd * 1.4, uTop * 1.3 + uHor * .35, N.y * .5 + .5);
          vec3 V = normalize(vW - uCam); L += uSunCol * pow(max(dot(V, uSun), 0.), 8.) * (1. - a) * .9;
          #endif
          c = vQ.rgb * (L + vL);
          float h = vR.w * (.55 + .9 * n.g) * (1. - r * .55); // жар
          c += vec3(6.5, 1.9, .35) * h * h + vec3(3., 2.4, 1.4) * h * h * h * h * 2.2;
          c = fogged(c, vW); c *= a; add = h * .35;
        } else {
          float k;
          if (ty < 1.5) { k = 1. - r; if (k <= 0.) discard; k = k * k * (.35 + .65 * k); }
          else if (ty < 2.5) { float x = abs(vU.x), y = abs(vU.y); k = (1. - x) * (1. - x) * (1. - y * y); if (k <= 0.) discard; }
          else if (ty < 3.5) { float an = atan(vU.y, vU.x) + vR.z * 6.; float s = pow(abs(cos(an * 2.5 + sin(an) * .7)), 5.); k = max(0., 1. - r / (.32 + .68 * s)); k = k * k * 2.2 + max(0., 1. - r * 2.6); if (k <= 0.) discard; }
          else if (ty < 4.5) { k = smoothstep(.72, .93, r) * smoothstep(1., .95, r); if (k <= 0.) discard; }
          else { // язык пламени
            vec2 p = vec2(vU.x, vU.y * .5 + .5); float n = texture2D(uNoise, vec2(p.x * .16 + vR.z * 3., p.y * .14 - uTime * .42 + vR.z)).r, m = texture2D(uNoise, vec2(p.x * .4 + vR.z, p.y * .3 - uTime * .8)).g;
            float w = (1. - p.y) * .95 * smoothstep(0., .12, p.y); k = smoothstep(0., .38, w - abs(p.x + (n - .5) * p.y * 1.5) + (m - .5) * .5) * smoothstep(1., .55, p.y); if (k <= .01) discard;
            c = mix(vec3(2.1, .3, .04), vec3(3.6, 1.8, .42), smoothstep(.35, 1., k)) * k * vQ.a * vQ.rgb * (.12 + .88 * smoothstep(1., 7., length(vW - uCam))); // вблизи пламя не должно заливать экран
          }
          if (ty < 4.5) c = vQ.rgb * k * vQ.a;
          float L = length(vW - uCam); c *= exp(-L * uFogK * .55);
          a = 0.; add = 1.;
        }
        #ifdef LDR
        c = ty < .5 ? tone(c / max(a, .02)) * a : tone(c);
        #endif
        gl_FragColor = vec4(min(c, vec3(30.)), a * (1. - min(1., add)));
      }`,
    })
    const pm = new THREE.Mesh(g, this.pm); pm.frustumCulled = false; pm.renderOrder = 6; scene.add(pm); this.pmesh = pm
    this.ord = new Float32Array(this.cap); this.idx = new Uint16Array(this.cap); this.tmp = new Float32Array(this.cap * 15); this.n = 0
    // --- линии: трассеры, лучи, молнии ---
    this.LN = q.level ? 1000 : 380
    const l = this.lg = quad(); this.lA = inst(l, 'lA', this.LN, 4); this.lB = inst(l, 'lB', this.LN, 4); this.lC = inst(l, 'lC', this.LN, 4)
    this.lm = material({
      noColor: true, transparent: true, depthWrite: false, premul: true, side: THREE.DoubleSide,
      vs: `attribute vec4 lA, lB, lC; varying vec2 vU; varying vec4 vQ; varying vec3 vW; varying float vH;
        void main(){ vec3 a = lA.xyz, b = lB.xyz; float t = position.y * .5 + .5; vec3 p = mix(a, b, t), d = b - a; vec3 e = cameraPosition - p; float L = length(e);
          vec3 s = normalize(cross(d, e) + 1e-6); float w = max(lA.w, L * .0011); p += s * position.x * w; vU = vec2(position.x, t); vQ = lC; vQ.a *= min(1., lA.w / w + .25); vH = lB.w; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fs: `varying vec2 vU; varying vec4 vQ; varying vec3 vW; varying float vH; ${LIB}
        void main(){ float x = 1. - abs(vU.x); float k = x * x, core = smoothstep(.55, .95, x); float t = vH > .5 ? 1. : vU.y * vU.y * smoothstep(1., .97, vU.y);
          vec3 c = (vQ.rgb * k + vec3(.8) * core * (vQ.rgb + .4)) * vQ.a * t * exp(-length(vW - uCam) * uFogK * .4);
          #ifdef LDR
          c = tone(c);
          #endif
          gl_FragColor = vec4(c, 0.); }` })
    const lm = new THREE.Mesh(l, this.lm); lm.frustumCulled = false; lm.renderOrder = 7; scene.add(lm); this.ln = 0
    // --- следы на стенах ---
    this.DN = q.decals; const d = this.dg = quad(); this.dA = inst(d, 'dA', this.DN, 4); this.dB = inst(d, 'dB', this.DN, 4); this.dC = inst(d, 'dC', this.DN, 4); this.dPanel = new Array(this.DN).fill(null); this.dn = 0; this.dd = false
    this.dm = material({
      noColor: true, transparent: true, depthWrite: false, premul: true,
      vs: `attribute vec4 dA, dB, dC; varying vec2 vU; varying float vT; varying vec3 vW; varying vec3 vN; varying vec4 vC;
        void main(){ vec3 n = dB.xyz; vec3 u = normalize(abs(n.y) > .9 ? cross(n, vec3(1., 0., 0.)) : cross(vec3(0., 1., 0.), n)), v = cross(n, u); float a = dB.w, cs = cos(a), sn = sin(a);
          vec2 p = mat2(cs, sn, -sn, cs) * position.xy * dA.w; vec3 w = dA.xyz + u * p.x + v * p.y + n * .012; vU = position.xy; vC = dC; vT = dC.w; vW = w; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_Position.z -= .0004 * gl_Position.w; }`,
      fs: `varying vec2 vU; varying float vT; varying vec3 vW; varying vec3 vN; varying vec4 vC; uniform sampler2D uNoise; ${LIB}
        void main(){ float r = length(vU); if (r > 1.) discard; float n = texture2D(uNoise, vU * .21 + vW.xz * .13 + vW.y).g; vec3 c; float a;
          if (vT < .5) { float h = 1. - smoothstep(.16, .26, r + (n - .5) * .12), ch = 1. - smoothstep(.45, .85, r + (n - .5) * .9); a = max(h, ch * .8); vec3 al = mix(vC.rgb, vec3(.01), h); c = lit(al, vN, vW, 0., 0., 1.); }
          else if (vT < 1.5) { a = (1. - smoothstep(.2, 1., r + (n - .5) * .7)) * .82; c = lit(vec3(.012, .01, .009), vN, vW, 0., 0., 1.); }
          else { a = 1. - smoothstep(.3, .75, r + (n - .5) * 1.1); c = vC.rgb * 1.4 * a + lit(vC.rgb * .3, vN, vW, 0., 0., 1.); a *= .85; }
          if (a < .01) discard; c = fogged(c, vW);
          #ifdef LDR
          c = tone(c);
          #endif
          gl_FragColor = vec4(c * a, a); }` })
    const dm = new THREE.Mesh(d, this.dm); dm.frustumCulled = false; dm.renderOrder = 2; scene.add(dm)
    // --- обломки ---
    this.BN = q.debris; const bg = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), nb = bg.attributes.position.count; bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nb * 3).fill(1), 3)); bg.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(nb * 4), 4)); this.bC = new THREE.InstancedBufferAttribute(new Float32Array(this.BN * 4).fill(3), 4); bg.setAttribute('iCol', this.bC)
    this.bm = new THREE.InstancedMesh(bg, material(), this.BN); this.bm.frustumCulled = false; this.bm.layers.enable(1); this.bm.count = this.BN; scene.add(this.bm)
    this.D = Array.from({ length: this.BN }, () => ({ on: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, t: 0, life: 1, rest: false, smoke: 0 })); this.bh = 0; for (let i = 0; i < this.BN; i++) this.bm.setMatrixAt(i, ZERO)
    // --- тени-пятна для лёгкого режима ---
    if (!q.shNear) {
      this.SN = 60; const s = this.sg = quad(); this.sA = inst(s, 'sA', this.SN, 4); this.sB = inst(s, 'sB', this.SN, 4)
      this.sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 sA, sB; varying vec2 vU; varying float vK; void main(){ vU = position.xy; vK = sB.w; float c = cos(sB.x), s = sin(sB.x); vec2 p = position.xy * vec2(sA.w, sA.w * sB.y); p = mat2(c, -s, s, c) * p; gl_Position = projectionMatrix * viewMatrix * vec4(sA.xyz + vec3(p.x, .04, p.y), 1.); gl_Position.z -= .002 * gl_Position.w; }', fragmentShader: 'varying vec2 vU; varying float vK; void main(){ float r = length(vU); if (r > 1.) discard; gl_FragColor = vec4(0., 0., .01, (1. - r) * vK); }' })
      const m = new THREE.Mesh(s, this.sm); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); this.sn = 0
    }
    this.motes = Array.from({ length: q.level ? 70 : 0 }, () => [R() * 40, R() * 14, R() * 40, R() * 6])
  }

  // ---------- выпуск ----------
  p(type, x, y, z, vx, vy, vz, size, grow, life, r, g, b, a, heat = 0, drag = 1.2, grav = 0, delay = 0) {
    const P = this.P, i = this.head * ST; this.head = (this.head + 1) % this.N
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = vx; P[i + 4] = vy; P[i + 5] = vz; P[i + 6] = size; P[i + 7] = grow; P[i + 8] = life; P[i + 9] = life; P[i + 10] = r; P[i + 11] = g; P[i + 12] = b; P[i + 13] = a; P[i + 14] = heat; P[i + 15] = type; P[i + 16] = R() * TAU; P[i + 17] = (R() - 0.5) * (type ? 0 : 1.1); P[i + 18] = drag; P[i + 19] = grav; P[i + 20] = R(); P[i + 21] = -delay
  }
  smoke(x, y, z, vx, vy, vz, size, grow, life, c, a, heat, drag, grav, delay) { this.p(0, x, y, z, vx, vy, vz, size, grow, life, c[0], c[1], c[2], a, heat, drag, grav, delay) }
  glow(x, y, z, size, life, c, k = 1, grow = 0) { this.p(1, x, y, z, 0, 0, 0, size, grow, life, c[0] * k, c[1] * k, c[2] * k, 1) }
  star(x, y, z, size, life, c, k = 1) { this.p(3, x, y, z, 0, 0, 0, size, size * 2, life, c[0] * k, c[1] * k, c[2] * k, 1) }
  sparks(x, y, z, nx, ny, nz, n, sp, c, k = 3, size = 0.018, life = 0.5, spread = 0.8, grav = -14) { n = Math.max(1, Math.round(n * this.k)); for (let i = 0; i < n; i++) { const s = sp * rr(0.35, 1); this.p(2, x, y, z, (nx + (R() - 0.5) * 2 * spread) * s, (ny + (R() - 0.5) * 2 * spread) * s, (nz + (R() - 0.5) * 2 * spread) * s, size * rr(0.6, 1.2), 0, life * rr(0.5, 1.2), c[0] * k, c[1] * k, c[2] * k, 1, 0, 1.4, grav) } }
  ring(x, y, z, r, life, c, k = 1) { this.p(4, x, y, z, 0, 0, 0, r * 0.15, r * 1.6 / life, life, c[0] * k, c[1] * k, c[2] * k, 1, 0, 0, 0) }
  light(x, y, z, r, c, k, life, fol = null) { if (this.lights.length > 40) this.lights.shift(); this.lights.push({ x, y, z, r, c, k, life, t: 0, fol }) }
  beam(a, b, w, c, life, k = 1, hold = 1) { if (this.beams.length > 60) this.beams.shift(); this.beams.push({ a, b, w, c, life, t: 0, k, hold }) }
  line(ax, ay, az, bx, by, bz, w, r, g, b, a, solid = 0) {
    if (this.ln >= this.LN) return
    const i = this.ln++ * 4, A = this.lA.array, B = this.lB.array, C = this.lC.array
    A[i] = ax; A[i + 1] = ay; A[i + 2] = az; A[i + 3] = w; B[i] = bx; B[i + 1] = by; B[i + 2] = bz; B[i + 3] = solid; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = a
  }
  bolt(ax, ay, az, bx, by, bz, w, c, k, jag = 0.16) { // ломаная молния
    const L = Math.hypot(bx - ax, by - ay, bz - az), n = clamp(Math.round(L * 1.3), 3, 12); let px = ax, py = ay, pz = az
    for (let i = 1; i <= n; i++) { const t = i / n, j = i === n ? 0 : L * jag * 0.35 * Math.sin(Math.PI * t) + 0.05, x = lerp(ax, bx, t) + (R() - 0.5) * j, y = lerp(ay, by, t) + (R() - 0.5) * j, z = lerp(az, bz, t) + (R() - 0.5) * j; this.line(px, py, pz, x, y, z, w, c[0] * k, c[1] * k, c[2] * k, 1, 1); px = x; py = y; pz = z }
  }
  chunk(x, y, z, vx, vy, vz, sx, sy, sz, c, life = 5, smoke = 0) {
    const i = this.bh, d = this.D[i]; this.bh = (i + 1) % this.BN
    Object.assign(d, { on: true, x, y, z, vx, vy, vz, rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: rr(-9, 9), wy: rr(-9, 9), wz: rr(-9, 9), sx, sy, sz, t: 0, life: life * rr(0.7, 1.2), rest: false, smoke })
    this.bC.setXYZW(i, c[0], c[1], c[2], 3); this.bC.needsUpdate = true
  }
  decal(x, y, z, nx, ny, nz, size, type, c, panel) {
    const i = this.dn % this.DN; this.dn++
    this.dA.setXYZW(i, x, y, z, size); this.dB.setXYZW(i, nx, ny, nz, R() * TAU); this.dC.setXYZW(i, c[0], c[1], c[2], type); this.dPanel[i] = panel || null; this.dd = true
  }
  clearDecals(panel) { for (let i = 0; i < this.DN; i++) if (this.dPanel[i] === panel) { this.dA.setW(i, 0); this.dPanel[i] = null; this.dd = true } }
  shade(x, y, z, r, k, yaw = 0, asp = 1) { if (!this.sg || this.sn >= this.SN) return; this.sA.setXYZW(this.sn, x, y, z, r); this.sB.setXYZW(this.sn, yaw, asp, 0, k); this.sn++ }

  explosion(x, y, z, r, kind, near) {
    const k = this.k, gy = this.world.height(x, z), low = y - gy < 2.5, col = KINDS[kind] || KINDS.def, big = r / 7, f = near ? 1 : 0.55
    const nk = 1 - 0.5 * U.uNight.value; this.glow(x, y + 0.3, z, r * 1.1, 0.14, col.f, 4 * nk); this.star(x, y + 0.4, z, r * 0.7, 0.11, col.f, 4 * nk)
    this.light(x, y + 1.6, z, r * 4.2, col.f, 8 * nk, 0.5)
    if (low) this.ring(x, gy + 0.25, z, r * 1.5, 0.42, col.f, 0.5)
    const n = Math.round(13 * k * f * Math.min(1.5, big + 0.3))
    if (col.fire) {
      // огненный шар: клубы пламени, которые разлетаются и гаснут, потом искры-угли и второе кольцо
      for (let i = 0; i < Math.round(12 * k * f * Math.min(1.8, big + 0.4)); i++) { const a = R() * TAU, e = R() * 1.4, s = rr(2, 8) * big; this.p(1, x, y + 0.5, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1, Math.sin(a) * Math.cos(e) * s, r * rr(0.16, 0.34), r * 0.45, rr(0.16, 0.42), 3.2 * nk, rr(0.8, 1.7) * nk, 0.25 * nk, 0.9, 0, 3.5, 0, rr(0, 0.06)) }
      for (let i = 0; i < Math.round(22 * k * f * Math.min(1.8, big + 0.3)); i++) this.p(1, x + rr(-1, 1) * big, y + 0.6, z + rr(-1, 1) * big, rr(-4, 4) * big, rr(2, 9) * big, rr(-4, 4) * big, rr(0.04, 0.09), 0, rr(0.8, 2.2), 3.4, 1.3, 0.2, 1, 0, 0.9, -3.5, rr(0, 0.15))
      if (low && r > 4.5) { this.ring(x, gy + 0.5, z, r * 2.4, 0.6, [0.7, 0.65, 0.6], 0.3); for (let i = 0; i < Math.round(5 * k * big); i++) { const a = R() * TAU, s = rr(3, 9); this.chunk(x, gy + 0.4, z, Math.cos(a) * s, rr(9, 17), Math.sin(a) * s, 0.09, 0.09, 0.09, [0.06, 0.04, 0.03], 3, 1) } }
      // грибовидный столб дыма у больших взрывов
      if (r > 6.5) for (let i = 0; i < Math.round(9 * k * f); i++) this.smoke(x + rr(-1, 1), y + 0.8 + i * 0.25, z + rr(-1, 1), rr(-0.7, 0.7), rr(3, 6), rr(-0.7, 0.7), r * 0.13, r * 0.1, rr(3, 5.5), [0.11, 0.095, 0.085], 0.6, 0.25, 0.7, 0.1, i * 0.05)
    }
    if (col.fire) {
      for (let i = 0; i < n; i++) { const a = R() * TAU, e = R() * 1.3 - 0.1, s = rr(3, 10) * big; this.smoke(x + Math.cos(a) * r * 0.08, y + 0.3, z + Math.sin(a) * r * 0.08, Math.cos(a) * Math.cos(e) * s, Math.abs(Math.sin(e)) * s + 1.5, Math.sin(a) * Math.cos(e) * s, r * rr(0.12, 0.2), r * rr(0.1, 0.2), rr(0.7, 1.3), [0.05, 0.045, 0.045], 0.95, rr(0.9, 1.35), 3.2, 1.6) }
      const m = Math.round(8 * k * f); for (let i = 0; i < m; i++) this.smoke(x + rr(-0.2, 0.2) * r, y + rr(0.2, 0.9), z + rr(-0.2, 0.2) * r, rr(-1.4, 1.4), rr(1.6, 4.6) * Math.sqrt(big), rr(-1.4, 1.4), r * rr(0.14, 0.24), r * 0.09, rr(2, 4.2), [0.075, 0.07, 0.07], 0.62, 0.25, 0.9, 0.35, rr(0.02, 0.2))
    } else for (let i = 0; i < n * 1.4; i++) { const a = R() * TAU, e = (R() - 0.3) * 2, s = rr(3, 11) * big; this.p(1, x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, r * rr(0.1, 0.2), -r * 0.12, rr(0.3, 0.7), col.f[0] * 1.6, col.f[1] * 1.6, col.f[2] * 1.6, 1, 0, 3, 0) }
    if (low) {
      const m = Math.round(11 * k * f); for (let i = 0; i < m; i++) { const a = (i / m) * TAU + R() * 0.4, s = rr(6, 11) * big; this.smoke(x + Math.cos(a) * r * 0.2, gy + 0.35, z + Math.sin(a) * r * 0.2, Math.cos(a) * s, rr(0.3, 1.4), Math.sin(a) * s, r * 0.12, r * 0.14, rr(1.1, 2.2), [0.3, 0.215, 0.14], 0.42, 0, 2.6, 0.2) }
      const c = Math.round(9 * k * big); for (let i = 0; i < c; i++) { const a = R() * TAU, s = rr(2, 7), q = rr(0.07, 0.2); this.chunk(x, gy + 0.3, z, Math.cos(a) * s, rr(6, 13), Math.sin(a) * s, q, q * 0.8, q, [0.1, 0.062, 0.038], 3.4) }
    }
    this.sparks(x, y + 0.3, z, 0, 0.5, 0, 16 * f * Math.min(1.6, big + 0.4), 20, col.f, 4, 0.03, 0.75, 1, -16)
    if (kind === 'vehicle') for (let i = 0; i < 14 * k; i++) { const a = R() * TAU, s = rr(3, 9); this.chunk(x, y + 0.6, z, Math.cos(a) * s, rr(6, 15), Math.sin(a) * s, rr(0.1, 0.6), rr(0.04, 0.12), rr(0.2, 0.9), [0.03, 0.03, 0.032], 9, i < 5 ? 1 : 0) }
  }

  // ---------- кадр ----------
  update(dt, cam, sim, focus, t) {
    const P = this.P, W = this.world, tmp = this.tmp; let n = 0
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, E = cam.matrixWorld.elements, dx = -E[8], dy = -E[9], dz = -E[10]
    const push = (x, y, z, s, r, g, b, a, rot, ty, seed, heat, vx, vy, vz) => {
      if (n >= this.cap) return
      const d = (x - cx) * dx + (y - cy) * dy + (z - cz) * dz; if (d < -s || (d < s * 0.7 && ty === 0 && d < 1.2)) return
      const o = n * 15; tmp[o] = x; tmp[o + 1] = y; tmp[o + 2] = z; tmp[o + 3] = s; tmp[o + 4] = r; tmp[o + 5] = g; tmp[o + 6] = b; tmp[o + 7] = a; tmp[o + 8] = rot; tmp[o + 9] = ty; tmp[o + 10] = seed; tmp[o + 11] = heat; tmp[o + 12] = vx; tmp[o + 13] = vy; tmp[o + 14] = vz
      this.ord[n] = ty === 0 ? d : d - 0.6; this.idx[n] = n; n++
    }
    this.push = push
    for (let i = 0; i < P.length; i += ST) {
      if (P[i + 8] <= 0) continue
      if (P[i + 21] < 0) { P[i + 21] = Math.min(0, P[i + 21] + dt); continue }
      const L = (P[i + 8] -= dt); if (L <= 0) continue
      const k = Math.exp(-P[i + 18] * dt), ty = P[i + 15]
      P[i + 3] *= k; P[i + 4] = P[i + 4] * k + P[i + 19] * dt; P[i + 5] *= k
      P[i] += P[i + 3] * dt; P[i + 1] += P[i + 4] * dt; P[i + 2] += P[i + 5] * dt
      if (ty === 0) { P[i] += 0.5 * dt; P[i + 2] += 0.22 * dt; const h = W.height(P[i], P[i + 2]) + P[i + 6] * 0.3; if (P[i + 1] < h) P[i + 1] = h } else if (ty === 2 && P[i + 19] < 0) { const h = W.height(P[i], P[i + 2]) + 0.02; if (P[i + 1] < h) { P[i + 1] = h; P[i + 4] *= -0.4; P[i + 3] *= 0.5; P[i + 5] *= 0.5 } }
      P[i + 6] = Math.max(0.001, P[i + 6] + P[i + 7] * dt * (ty === 0 ? 0.4 + 0.6 * L / P[i + 9] : 1)); P[i + 16] += P[i + 17] * dt
      const u = 1 - L / P[i + 9], fade = ty === 0 ? Math.min(1, u * 14) * (1 - u) ** 1.25 : ty === 4 ? (1 - u) ** 2 : 1 - u * u, ht = P[i + 14] * Math.max(0, 1 - u * 2.6) 
      push(P[i], P[i + 1], P[i + 2], P[i + 6], P[i + 10], P[i + 11], P[i + 12], P[i + 13] * fade, P[i + 16], ty, P[i + 20], ht, P[i + 3], P[i + 4], P[i + 5])
    }
    this.zones(sim, t, push, dt)
    // пылинки и светлячки в воздухе
    const nt = U.uNight.value
    for (const m of this.motes) {
      const x = cx + ((((m[0] + t * 0.7 + Math.sin(t * 0.4 + m[3]) - cx) % 40) + 40) % 40) - 20, z = cz + ((((m[2] + t * 0.3 - cz) % 40) + 40) % 40) - 20, y = W.height(x, z) + 0.3 + ((m[1] + Math.sin(t * 0.7 + m[3] * 3) * 0.6) % 9)
      const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + m[3] * 9); push(x, y, z, nt > 0.5 ? 0.035 : 0.022, lerp(1.6, 0.9, nt), lerp(0.8, 1.7, nt), lerp(0.35, 0.3, nt), (nt > 0.5 ? tw * 1.3 : 0.55 + 0.4 * tw), 0, 1, 0, 0, 0, 0, 0)
    }
    // сортировка от дальних к ближним
    const id = this.idx.subarray(0, n), ord = this.ord; if (this.q.level) id.sort((a, b) => ord[b] - ord[a])
    const A = this.aP.array, B = this.aQ.array, C = this.aR.array, V = this.aV.array
    for (let i = 0; i < n; i++) { const o = id[i] * 15, j = i * 4; A[j] = tmp[o]; A[j + 1] = tmp[o + 1]; A[j + 2] = tmp[o + 2]; A[j + 3] = tmp[o + 3]; B[j] = tmp[o + 4]; B[j + 1] = tmp[o + 5]; B[j + 2] = tmp[o + 6]; B[j + 3] = tmp[o + 7]; C[j] = tmp[o + 8]; C[j + 1] = tmp[o + 9]; C[j + 2] = tmp[o + 10]; C[j + 3] = tmp[o + 11]; V[i * 3] = tmp[o + 12]; V[i * 3 + 1] = tmp[o + 13]; V[i * 3 + 2] = tmp[o + 14] }
    this.pg.instanceCount = this.n = n; this.pmesh.visible = n > 0; if (n) { flush(this.aP, n); flush(this.aQ, n); flush(this.aR, n); flush(this.aV, n) }
    // лучи
    for (let i = this.beams.length - 1; i >= 0; i--) { const b = this.beams[i]; b.t += dt; if (b.t > b.life) { this.beams.splice(i, 1); continue } const k = (1 - b.t / b.life) ** 1.6; this.line(b.a[0], b.a[1], b.a[2], b.b[0], b.b[1], b.b[2], b.w * (0.4 + 0.6 * k), b.c[0] * b.k, b.c[1] * b.k, b.c[2] * b.k, k, b.hold) }
    this.lg.instanceCount = this.ln; if (this.ln) { flush(this.lA, this.ln); flush(this.lB, this.ln); flush(this.lC, this.ln) } this.ln = 0
    if (this.dd) { this.dd = false; this.dA.needsUpdate = this.dB.needsUpdate = this.dC.needsUpdate = true } this.dg.instanceCount = Math.min(this.dn, this.DN)
    if (this.sg) { this.sg.instanceCount = this.sn; if (this.sn) { flush(this.sA, this.sn); flush(this.sB, this.sn) } this.sn = 0 }
    this.stepChunks(dt)
    this.stepLights(dt, cam, sim, focus, t)
  }
  zones(sim, t, push, dt) {
    const lite = !this.q.level
    for (const s of this.world.smokes) { const m = lite ? 9 : 20; for (let i = 0; i < m; i++) { const a = i * 2.399, q = Math.sqrt((i + 0.5) / m), sw = t * 0.12 + i; const x = s.x + Math.cos(a + sw * 0.3) * q * s.r * 0.8, z = s.z + Math.sin(a + sw * 0.3) * q * s.r * 0.8, y = s.y + ((i * 0.37) % 1) * s.r * 0.55 + Math.sin(sw) * 0.2 - 0.3; push(x, y, z, s.r * (lite ? 0.62 : 0.48), 0.55, 0.57, 0.62, 0.62, sw * 0.4, 0, (i * 0.17) % 1, 0, 0, 0, 0) } }
    for (const f of sim.fires) { const m = Math.max(1, Math.round((f.big ? 15 : 3) * (lite ? 0.45 : 1))), k = Math.min(1, f.t * 4) * Math.min(1, (f.life - f.t) * 1.5); for (let i = 0; i < m; i++) { const a = i * 2.399, q = Math.sqrt((i + 0.3) / m) * f.r, x = f.x + Math.cos(a) * q, z = f.z + Math.sin(a) * q, h = (f.big ? 0.95 : 0.55) * (0.75 + 0.35 * Math.sin(t * 7 + i * 2)) * k; push(x, this.world.height(x, z) + h * 0.85, z, h, 1, 1, 1, 1, 0, 5, (i * 0.173) % 1, 0, 0, 0, 0) } if (R() < dt * (f.big ? 9 : 2) * this.k) this.smoke(f.x + rr(-1, 1) * f.r * 0.6, f.y + 1.2, f.z + rr(-1, 1) * f.r * 0.6, 0, 1.8, 0, 0.5, 0.7, 2, [0.05, 0.045, 0.045], 0.4, 0, 0.5, 0.4); if (R() < dt * 8 * this.k) this.sparks(f.x + rr(-1, 1) * f.r * 0.5, f.y + 0.4, f.z + rr(-1, 1) * f.r * 0.5, 0, 1, 0, 1, 4, FIRE, 3, 0.014, 1.2, 0.3, 1.5) }
    for (const h of sim.holes) { // чёрная дыра: закрученный диск
      const k = smooth(0, 0.3, h.t) * (1 + 0.1 * Math.sin(t * 30)); const m = lite ? 18 : 46
      for (let i = 0; i < m; i++) { const u = (i / m + t * 0.55) % 1, r = (1 - u) * h.r * 0.62 + 0.45, a = i * 2.399 + u * 9 + t * 4; push(h.x + Math.cos(a) * r, h.y + Math.sin(a * 0.5 + i) * 0.12 * r, h.z + Math.sin(a) * r, 0.05 + 0.16 * u, 2.2 * u + 0.5, 0.45, 3.2, k * Math.min(1, u * 5), 0, 2, 0, 0, -Math.sin(a) * 22, 0, Math.cos(a) * 22) }
      push(h.x, h.y, h.z, 2.6 * k, 0.8, 0.25, 2, 0.5, 0, 1, 0, 0, 0, 0, 0)
    }
  }
  stepChunks(dt) {
    let ch = false
    for (let i = 0; i < this.BN; i++) {
      const d = this.D[i]; if (!d.on) continue
      d.t += dt; ch = true
      if (d.t > d.life) { d.on = false; this.bm.setMatrixAt(i, ZERO); continue }
      if (!d.rest) {
        d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt
        const m = Math.min(d.sx, d.sy, d.sz) * 0.5, h = this.world.height(d.x, d.z) + m
        if (d.y < h) { d.y = h; if (Math.abs(d.vy) < 2.2) { d.rest = true; if (d.sy <= d.sx && d.sy <= d.sz) { d.rx = d.rz = rr(-0.12, 0.12) } } else { d.vy *= -0.34; d.vx *= 0.55; d.vz *= 0.55; d.wx *= 0.5; d.wz *= 0.5 } }
        if (d.smoke && R() < dt * 26) this.smoke(d.x, d.y, d.z, 0, 0.6, 0, 0.18, 0.5, 1, [0.06, 0.055, 0.055], 0.5, 0.7, 1, 0.3)
      }
      const s = d.t > d.life - 0.5 ? (d.life - d.t) * 2 : 1
      M4.compose(V3.set(d.x, d.y, d.z), Q.setFromEuler(E3.set(d.rx, d.ry, d.rz)), S3.set(d.sx * s, d.sy * s, d.sz * s)); this.bm.setMatrixAt(i, M4)
    }
    if (ch) this.bm.instanceMatrix.needsUpdate = true
  }
  stepLights(dt, cam, sim, focus, t) {
    const L = this.cand || (this.cand = []); L.length = 0; const nt = U.uNight.value
    const add = (x, y, z, r, c, k) => { const d = Math.hypot(x - focus.x, z - focus.z); if (d > 110 + r) return; L.push({ x, y, z, r, c, k, s: (k * r) / (6 + d) }) }
    for (let i = this.lights.length - 1; i >= 0; i--) { const l = this.lights[i]; l.t += dt; if (l.t > l.life) { this.lights.splice(i, 1); continue } const u = 1 - l.t / l.life; if (l.fol) { l.x = l.fol.x; l.y = l.fol.y; l.z = l.fol.z } add(l.x, l.y, l.z, l.r, l.c, l.k * u * u) }
    for (const f of sim.fires) add(f.x, f.y + 1, f.z, f.big ? 12 : 6, FIRE, (f.big ? 4 : 2) * (0.85 + 0.15 * Math.sin(t * 17 + f.x)) * Math.min(1, f.life - f.t))
    for (const h of sim.holes) add(h.x, h.y, h.z, 14, VIO, 7)
    if (nt > 0.05) for (const l of this.world.lamps) add(l.x, l.y - 0.4, l.z, 13, LAMP, 2.6 * nt)
    L.sort((a, b) => b.s - a.s)
    for (let i = 0; i < NL; i++) { const l = L[i]; if (l) { U.uLP.value[i].set(l.x, l.y, l.z, l.r); U.uLC.value[i].set(l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k) } else { U.uLP.value[i].set(0, -999, 0, 0.01); U.uLC.value[i].set(0, 0, 0) } }
  }
}
export const FIRE = [1, 0.42, 0.1], VIO = [0.5, 0.18, 1], LAMP = [1, 0.62, 0.28]
const KINDS = { def: { f: [1, 0.55, 0.2], fire: 1 }, plasma: { f: [0.85, 0.2, 1] }, harpoon: { f: [0.25, 1, 0.5] }, hole: { f: [0.5, 0.2, 1] }, sticky: { f: [1, 0.4, 0.12], fire: 1 } }
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -99, 0), M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), S3 = new THREE.Vector3()
