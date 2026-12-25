// Земля, вода, пшеница и трава. Трава целиком живёт на видеокарте и «едет» за камерой.
import * as THREE from 'three'
import { U, LIB, material } from './shaders.js'
import { GN, CELL, HALF, WATER } from '../sim/world.js'
import { makeRng } from '../core/math.js'

const LANDCOL = /* glsl */`
uniform sampler2D uSplat, uMarks, uNoise;
vec3 ground(vec3 W, vec3 N, out vec4 sp, out vec2 mk){
  vec2 uv = (W.xz + ${HALF}.) / ${HALF * 2}.; sp = texture2D(uSplat, uv); mk = texture2D(uMarks, uv).rg;
  vec3 a = texture2D(uNoise, W.xz * .011).rgb, b = texture2D(uNoise, W.xz * .083).rgb, c = texture2D(uNoise, W.xz * .47).rgb;
  float fine = c.g * .6 + b.g * .4;
  vec3 g = mix(vec3(.105,.125,.032), vec3(.215,.185,.055), a.r * 1.3 - .15) * (.62 + fine * .8);
  vec3 dirt = mix(vec3(.17,.115,.068), vec3(.26,.18,.105), b.r) * (.66 + c.g * .7);
  vec3 wheat = mix(vec3(.5,.31,.085), vec3(.72,.47,.14), b.g) * (.6 + c.g * .75);
  vec3 rock = mix(vec3(.15,.135,.125), vec3(.27,.24,.21), b.g) * (.6 + c.g * .8);
  vec3 r = mix(g, wheat, smoothstep(.25, .75, sp.g));
  r = mix(r, dirt, clamp(sp.b * .85 * (.55 + b.r) + smoothstep(.46, .62, a.g * b.r * 2.) * .35, 0., 1.));
  vec3 road = mix(vec3(.13,.105,.085), vec3(.21,.17,.13), c.g);
  r = mix(r, road, smoothstep(.2, .75, sp.r + (b.g - .5) * .5));
  r = mix(r, rock, smoothstep(.86, .72, N.y + (b.g - .5) * .16));
  r = mix(r, vec3(.2,.16,.1) * (.6 + c.g * .6), smoothstep(${(WATER + 0.9).toFixed(2)}, ${(WATER + 0.1).toFixed(2)}, W.y));
  r = mix(r, vec3(.018,.015,.014) + c.g * .012, clamp(mk.r * (1.1 + (c.g - .5) * .9), 0., .94));
  r *= 1. - mk.g * .42;
  return r;
}`

export class Land {
  constructor(scene, world, q) {
    this.world = world; this.scene = scene
    const hf = new Float32Array(world.h)
    const half = new Uint16Array(GN * GN); for (let i = 0; i < hf.length; i++) half[i] = THREE.DataUtils.toHalfFloat(hf[i])
    const ht = U.uHeight.value = new THREE.DataTexture(half, GN, GN, THREE.RedFormat, THREE.HalfFloatType)
    ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true
    const sp = U.uSplat.value = new THREE.DataTexture(world.splat, GN, GN, THREE.RGBAFormat)
    sp.minFilter = sp.magFilter = THREE.LinearFilter; sp.needsUpdate = true
    this.marks = new THREE.WebGLRenderTarget(q.marks, q.marks, { format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
    U.uMarks.value = this.marks.texture
    this.markQ = []
    this.terrain(q); this.water(); this.grass(q)
  }
  terrain(q) {
    const w = this.world, C = 32, V = C + 1
    const idx = [1, 2, 4].map((s) => {
      const a = []
      for (let z = 0; z < C; z += s) for (let x = 0; x < C; x += s) { const i = z * V + x; a.push(i, i + s * V, i + s, i + s, i + s * V, i + s * V + s) }
      // юбка закрывает щели между уровнями детализации
      const edge = (f) => { for (let k = 0; k < C; k += s) f(k, k + s) }, B = V * V
      edge((a0, b0) => { a.push(a0, b0, B + a0, b0, B + b0, B + a0) })
      edge((a0, b0) => { const o = C * V; a.push(o + a0, B + V + a0, o + b0, o + b0, B + V + a0, B + V + b0) })
      edge((a0, b0) => { a.push(a0 * V, B + 2 * V + a0, b0 * V, b0 * V, B + 2 * V + a0, B + 2 * V + b0) })
      edge((a0, b0) => { a.push(a0 * V + C, b0 * V + C, B + 3 * V + a0, b0 * V + C, B + 3 * V + b0, B + 3 * V + a0) })
      return new THREE.BufferAttribute(new Uint16Array(a), 1)
    })
    this.mat = material({
      noColor: true, uniforms: { }, vs: `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fs: `varying vec3 vW, vN; ${LIB} ${LANDCOL}
      void main(){ if (uPass > .5) { gl_FragColor = vec4(1.); return; }
        vec3 N = normalize(vN); vec4 sp; vec2 mk; vec3 c = ground(vW, N, sp, mk);
        #ifndef LITE
        float h0 = texture2D(uNoise, vW.xz * .31).g, hx = texture2D(uNoise, vW.xz * .31 + vec2(.012, 0.)).g, hz = texture2D(uNoise, vW.xz * .31 + vec2(0., .012)).g;
        float nk = 1. - smoothstep(20., 90., length(vW - uCam)); N = normalize(N + vec3(h0 - hx, 0., h0 - hz) * 1.5 * nk);
        // вблизи: зерно и камешки
        float gk = 1. - smoothstep(10., 46., length(vW - uCam));
        if (gk > 0.) { float g1 = texture2D(uNoise, vW.xz * 1.9).g, g2 = texture2D(uNoise, vW.xz * .83 + .37).g; c *= 1. + (g1 - .5) * .9 * gk; c = mix(c, c * 2.1 + .02, smoothstep(.71, .79, g2) * gk * (1. - sp.g)); c *= 1. - .35 * smoothstep(.31, .23, g2) * gk; }
        #endif
        vec3 o = lit(c, N, vW, 0., 0., 1.);
        o += vec3(1., .22, .03) * smoothstep(.75, 1., mk.r) * smoothstep(.55, .8, texture2D(uNoise, vW.xz * .4 + uTime * .02).g) * .0;
        gl_FragColor = outp(fogged(o, vW), 1.); }`,
    })
    this.chunks = []
    for (let cz = 0; cz < 8; cz++) for (let cx = 0; cx < 8; cx++) {
      const P = new Float32Array((V * V + 4 * V) * 3), N = new Float32Array(P.length)
      const put = (k, i, j, dy) => {
        const x = i * CELL - HALF, z = j * CELL - HALF, H = (a, b) => w.h[Math.min(GN - 1, Math.max(0, b)) * GN + Math.min(GN - 1, Math.max(0, a))]
        P[k * 3] = x; P[k * 3 + 1] = H(i, j) + dy; P[k * 3 + 2] = z
        const dx = H(i + 1, j) - H(i - 1, j), dz = H(i, j + 1) - H(i, j - 1), l = Math.hypot(dx, 2 * CELL, dz)
        N[k * 3] = -dx / l; N[k * 3 + 1] = (2 * CELL) / l; N[k * 3 + 2] = -dz / l
      }
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) put(j * V + i, cx * C + i, cz * C + j, 0)
      for (let k = 0; k < V; k++) { put(V * V + k, cx * C + k, cz * C, -2.5); put(V * V + V + k, cx * C + k, cz * C + C, -2.5); put(V * V + 2 * V + k, cx * C, cz * C + k, -2.5); put(V * V + 3 * V + k, cx * C + C, cz * C + k, -2.5) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(idx[0]); g.computeBoundingSphere()
      const m = new THREE.Mesh(g, this.mat); m.layers.enable(2); m.matrixAutoUpdate = false; m.renderOrder = 2
      m.userData = { x: cx * 64 - HALF + 32, z: cz * 64 - HALF + 32, l: 0 }
      this.scene.add(m); this.chunks.push(m)
    }
    this.idx = idx; this.lodK = q.level === 0 ? 0.55 : q.level === 1 ? 0.8 : 1.2
  }
  water() {
    const m = material({
      noColor: true, transparent: true, depthWrite: false, vs: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fs: `varying vec3 vW; uniform sampler2D uNoise, uHeight; ${LIB}
      void main(){ if (uPass > .5) discard;
        float dep = ${WATER.toFixed(2)} - texture2D(uHeight, (vW.xz + ${HALF}. + 1.) / ${GN * CELL}.).r; if (dep < 0.) discard;
        vec2 p = vW.xz; float a = texture2D(uNoise, p * .05 + uTime * vec2(.011, .007)).g, b = texture2D(uNoise, p * .11 - uTime * vec2(.013, .017)).g;
        // третья, мелкая рябь и пологая волна, что идёт по озеру
        float cc = texture2D(uNoise, p * .31 + uTime * vec2(-.021, .033)).g, sw = sin(dot(p, vec2(.21, .13)) + uTime * 1.3 + a * 5.);
        vec3 N = normalize(vec3((a - .5) * .32 + (b - .5) * .2 + (cc - .5) * .16 + sw * .035, 1., (b - .5) * .32 - (a - .5) * .14 + (cc - .5) * .13 + sw * .025)), V = normalize(uCam - vW), R = reflect(-V, N); R.y = abs(R.y);
        float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 4.);
        vec3 c = mix(vec3(.02, .045, .05) * (uTop * 6. + .1), skyCol(R), fr);
        float sh = shadow(vW, 1.) * cloudSun(vW); c += uSunCol * (pow(max(dot(R, uSun), 0.), 340.) * 3.2 + pow(max(dot(R, uSun), 0.), 40.) * .18 + step(.83, cc) * pow(max(dot(R, uSun), 0.), 12.) * .5) * sh;
        c += points(vW, N) * .25;
        float foam = smoothstep(.34, .05, dep + (a - .5) * .5) + smoothstep(.82, .98, sin(dep * 17. - uTime * 2.1 + b * 4.)) * smoothstep(.75, .2, dep) * .6; foam = min(foam, 1.); c = mix(c, (uHor + uTop) * .8, foam * .5);
        gl_FragColor = outp(fogged(c, vW), clamp(.35 + dep * 1.4, 0., .95)); }`,
    })
    // водой накрываются только те клетки 8×8 м, где есть низина
    const pos = [], idx = [], S = 8, W = this.world
    for (let z = -HALF; z < HALF; z += S) for (let x = -HALF; x < HALF; x += S) {
      let low = false
      for (let b = 0; b <= S && !low; b += 2) for (let a = 0; a <= S && !low; a += 2) low = W.height(x + a, z + b) < WATER + 0.1
      if (!low) continue
      const n = pos.length / 3; pos.push(x, WATER, z, x + S, WATER, z, x, WATER, z + S, x + S, WATER, z + S); idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
    const w = new THREE.Mesh(g, m); w.renderOrder = 5; this.scene.add(w)
  }
  grass(q) {
    const rng = makeRng(3)
    const mk = (count, range, near, blades) => {
      const g = new THREE.InstancedBufferGeometry()
      // пучок: несколько изогнутых травинок
      const P = [], A = []
      for (let b = 0; b < blades; b++) {
        const an = (b / blades) * Math.PI * 2 + b, r = near ? 0.05 + rng() * 0.27 : 0.12 + rng() * 0.5, ox = Math.cos(an) * r, oz = Math.sin(an) * r, lean = 0.12 + rng() * 0.22, wd = near ? 0.017 : 0.045, h = 0.75 + rng() * 0.4
        const dx = Math.cos(an + 1.57), dz = Math.sin(an + 1.57), lx = Math.cos(an) * lean, lz = Math.sin(an) * lean
        const V = (t, s, wdk) => { P.push(ox + dx * s * wd * wdk + lx * t * t, t * h, oz + dz * s * wd * wdk + lz * t * t); A.push(t) }
        V(0, -1, 1); V(0, 1, 1); V(0.62, 1, 0.9); V(0, -1, 1); V(0.62, 1, 0.9); V(0.62, -1, 0.9)
        // колос
        V(0.62, -1, near ? 1.9 : 1.5); V(0.62, 1, near ? 1.9 : 1.5); V(1.08, 0, 1)
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 1))
      const O = new Float32Array(count * 4)
      const side = Math.ceil(Math.sqrt(count))
      for (let i = 0; i < count; i++) { O[i * 4] = (((i % side) + rng()) / side) * range * 2; O[i * 4 + 1] = ((((i / side) | 0) + rng()) / side) * range * 2; O[i * 4 + 2] = rng(); O[i * 4 + 3] = rng() }
      // перемешиваем, чтобы «мало травы» редило поле равномерно, а не отрезало полосу
      for (let i = count - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; for (let k = 0; k < 4; k++) { const t = O[i * 4 + k]; O[i * 4 + k] = O[j * 4 + k]; O[j * 4 + k] = t } }
      g.setAttribute('iO', new THREE.InstancedBufferAttribute(O, 4)); g.instanceCount = count; g.userData.full = count
      const m = material({
        noColor: true, side: THREE.DoubleSide, defines: near ? { NEAR: 1 } : {}, uniforms: { uRange: { value: range }, uActors: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uCenter: { value: new THREE.Vector2() } },
        vs: `attribute vec4 iO; attribute float aT; uniform float uRange, uTime; uniform vec2 uWind, uCenter; uniform vec3 uCam; uniform vec4 uActors[6]; uniform highp sampler2D uHeight; uniform sampler2D uSplat, uMarks, uNoise;
        varying vec3 vW; varying vec4 vC; varying float vT;
        void main(){
          vec2 p = iO.xy - uRange; p = p + floor((uCenter - p) / (uRange * 2.) + .5) * uRange * 2.;
          vec2 uv = (p + ${HALF}.) / ${HALF * 2}.; vec4 sp = texture2D(uSplat, uv); vec2 mk = texture2D(uMarks, uv).rg;
          float h = texture2D(uHeight, (p + ${HALF}. + 1.) / ${GN * CELL}.).r;
          float d = length(p - uCam.xz), wheat = smoothstep(.3, .8, sp.g), pat = texture2D(uNoise, p * .021).r;
          float big = wheat * (.84 + iO.z * .2), small = (1. - wheat) * (1. - smoothstep(.15, .5, sp.r)) * (1. - sp.b * .92) * smoothstep(.34, .6, pat + iO.w * .16) * (.22 + iO.z * .34);
          #ifndef NEAR
          small *= .0; big *= smoothstep(${(q.grassR * 0.72).toFixed(1)}, ${(q.grassR * 0.95).toFixed(1)}, d);
          #endif
          float s = (big + small) * step(${(WATER + 0.35).toFixed(2)}, h) * (1. - smoothstep(uRange * .8, uRange * .99, max(abs(p.x - uCenter.x), abs(p.y - uCenter.y))));
          s *= 1. - clamp(mk.r * 1.25, 0., 1.); s *= 1. - mk.g * .78;
          vec3 q = position; float a = iO.z * 6.28; float ca = cos(a), sa = sin(a); q.xz = mat2(ca, sa, -sa, ca) * q.xz;
          float wide = mix(1., 1.2, wheat) * (1. + d * .045);
          #ifndef NEAR
          wide = 1.4 + d * .012;
          #endif
          q.xz *= wide * (.4 + .6 * s); q.y *= s;
          // волны ветра по полю
          float gust = texture2D(uNoise, p * .013 - uWind * uTime * .022).r; float k = aT * aT * s;
          vec2 bend = uWind * (gust * .75 - .12 + sin(uTime * 2. + p.x * .7 + p.y * .5 + iO.w * 3.) * .035) * k;
          #ifdef NEAR
          for (int i = 0; i < 6; i++) { vec2 e = p - uActors[i].xz; float l = length(e), r = uActors[i].w; if (l < r && abs(h - uActors[i].y) < 2.) { float f = 1. - l / r; bend += normalize(e + .001) * f * 1.15 * aT * s; q.y *= 1. - f * .72; } }
          #endif
          q.xz += bend; q.y -= dot(bend, bend) * .32;
          vec4 w = vec4(p.x + q.x, h - .03 + q.y, p.y + q.z, 1.);
          vec3 wc = mix(vec3(.26,.155,.045), vec3(.62,.41,.16), aT) * (.7 + iO.w * .55), gc = mix(vec3(.05,.07,.016), vec3(.24,.25,.07), aT) * (.75 + iO.w * .5);
          gc = mix(gc, gc * vec3(1.35,1.02,.6), pat); vC = vec4(mix(gc, wc, wheat), mix(.45, 1., aT));
          vC.rgb = mix(vC.rgb, vec3(.02), clamp(mk.r * 1.6, 0., .9)); vW = w.xyz; vT = aT;
          gl_Position = s < .03 ? vec4(0., 0., -2., 1.) : projectionMatrix * viewMatrix * w;
        }`,
        fs: `varying vec3 vW; varying vec4 vC; varying float vT; ${LIB}
        void main(){ if (uPass > .5) { gl_FragColor = vec4(1.); return; }
          vec3 V = normalize(uCam - vW); float sh = shadow(vW, .8);
          vec3 amb = uTop * .7 + uHor * .34 + uGnd * .5;
          float back = pow(max(dot(-V, uSun), 0.), 3.);
          vec3 c = vC.rgb * (uSunCol * sh * (.19 + .15 * vT + back * .12 * vT) + amb * vC.a) * vC.a;
          c += vC.rgb * points(vW, vec3(0.,1.,0.)) * .8;
          gl_FragColor = outp(fogged(c, vW), 1.); }`,
      })
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; this.scene.add(mesh)
      return mesh
    }
    this.near = mk(q.grass, q.grassR, true, q.level > 1 ? 5 : 4)
    this.far = mk(q.far, 150, false, q.level ? 5 : 4)
  }
  // 0: без травы, 1: редкая, 2: вся
  setGrass(k) { for (const m of [this.near, this.far]) { m.visible = k > 0; m.geometry.instanceCount = Math.floor(m.geometry.userData.full * (k === 1 ? 0.4 : 1)) } }
  // Гарь, следы и вмятины рисуются в отдельную карту
  mark(x, z, r, scorch, press, yaw = 0, len = 0) { if (this.markQ.length < 80) this.markQ.push([x, z, r, scorch, press, yaw, len]) }
  update(r, cam, focus, actors) {
    for (const c of this.chunks) {
      const d = Math.hypot(cam.position.x - c.userData.x, cam.position.z - c.userData.z) / this.lodK, l = d < 95 ? 0 : d < 190 ? 1 : 2
      if (l !== c.userData.l) { c.userData.l = l; c.geometry.setIndex(this.idx[l]) }
    }
    const fx = focus.x, fz = focus.z
    for (const m of [this.near, this.far]) m.material.uniforms.uCenter.value.set(fx, fz)
    const A = this.near.material.uniforms.uActors.value
    for (let i = 0; i < 6; i++) { const a = actors[i]; a ? A[i].set(a.x, a.y, a.z, a.r) : A[i].set(0, -99, 0, 0) }
    if (this.markQ.length) this.flush(r)
  }
  flush(r) {
    if (!this.ms) {
      this.ms = new THREE.Scene(); this.mc = new THREE.OrthographicCamera(-HALF, HALF, -HALF, HALF, -10, 10)
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
      this.mA = new THREE.InstancedBufferAttribute(new Float32Array(80 * 4), 4); this.mB = new THREE.InstancedBufferAttribute(new Float32Array(80 * 4), 4)
      g.setAttribute('iA', this.mA); g.setAttribute('iB', this.mB)
      const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.MaxEquation,
        vertexShader: 'attribute vec4 iA, iB; varying vec2 vP; varying vec4 vB; void main(){ vP = position.xy; vB = iB; float c = cos(iB.z), s = sin(iB.z); vec2 q = position.xy * vec2(iA.z, iA.z + iB.w); q = vec2(q.x * c + q.y * s, -q.x * s + q.y * c); gl_Position = vec4((iA.xy + q) / ' + HALF + '., 0., 1.); }',
        fragmentShader: 'varying vec2 vP; varying vec4 vB; float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9, 78.2))) * 43758.5); } void main(){ float r = length(vP); float a = atan(vP.y, vP.x); float e = 1. - smoothstep(.25, .8 + .2 * sin(a * 7. + vB.x * 9.) * sin(a * 3.), r); if (vB.w > .1) e = 1. - smoothstep(.7, 1., max(abs(vP.x), abs(vP.y))); gl_FragColor = vec4(vB.x * e, vB.y * e, 0., 1.); }' })
      this.mm = new THREE.Mesh(g, m); this.mm.frustumCulled = false; this.ms.add(this.mm)
      r.setRenderTarget(this.marks); r.clear()
    }
    const n = this.markQ.length
    this.markQ.forEach(([x, z, R, s, p, y, l], i) => { this.mA.setXYZW(i, x, z, R, 0); this.mB.setXYZW(i, s, p, y, l) })
    this.markQ.length = 0; this.mA.needsUpdate = this.mB.needsUpdate = true; this.mm.geometry.instanceCount = n
    r.setRenderTarget(this.marks); r.render(this.ms, this.mc); r.setRenderTarget(null)
  }
}
