import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector4,
} from 'three'
import { COMMON } from './glsl.js'
import { hullMaterial } from './materials.js'

export const BEZ = /* glsl */ `
vec3 bez(vec3 a, vec3 b, vec3 c, float t){ float u = 1. - t; return a*u*u + b*2.*u*t + c*t*t; }
vec3 bezT(vec3 a, vec3 b, vec3 c, float t){ return normalize(2.*(1.-t)*(b-a) + 2.*t*(c-b)); }
`

// Геометрия из набора деталей + данные на каждый экземпляр: { iA: [размер, Float32Array] }.
export function instanced(geo, attrs, count) {
  const g = new InstancedBufferGeometry()
  for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n])
  if (geo.index) g.setIndex(geo.index)
  for (const n in attrs) g.setAttribute(n, new InstancedBufferAttribute(new Float32Array(attrs[n][1]), attrs[n][0]))
  g.instanceCount = count
  return g
}

export function hullSwarm(U, geo, attrs, count, animate, opt = {}) {
  const m = new Mesh(instanced(geo, attrs, count), hullMaterial(U, { ...opt, animate }))
  m.frustumCulled = false
  m.layers.enable(1)
  return m
}

export function fxMaterial(U, { vertex, fragment, uniforms = {}, blend = AdditiveBlending, depthWrite = false, side = DoubleSide, transparent = true }) {
  return new ShaderMaterial({
    transparent, depthWrite, blending: blend, side,
    uniforms: { ...U, uOrigin: { value: new Vector4() }, ...uniforms },
    vertexShader: `${COMMON}\n uniform vec4 uOrigin;\n${vertex}`,
    fragmentShader: `${COMMON}\n uniform vec4 uOrigin;\n${fragment}`,
  })
}

// Светящиеся нити в воздухе: лента, повёрнутая к камере. curves: [{ pts, color, seed }]
export function glowLines(U, curves, { w = 0.09, halo = 0.4, base = 0.4, speed = 0.4, gap = 6, uniforms = {}, gain = '1.' } = {}) {
  const p = [], t = [], r = [], c = [], ix = []
  curves.forEach(({ pts, color, seed = 0, k = 1 }, ci) => {
    const col = new Color(color)
    let len = 0
    const cum = pts.map((q, i) => (i ? (len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2])) : 0))
    pts.forEach((q, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      for (const s of [1, -1]) { p.push(...q); t.push(...d, ci); r.push(s, cum[i], len, seed); c.push(col.r, col.g, col.b, k) }
      if (i) { const e = p.length / 3 - 4; ix.push(e, e + 1, e + 2, e + 2, e + 1, e + 3) }
    })
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('aT', new BufferAttribute(new Float32Array(t), 4))
  g.setAttribute('aRun', new BufferAttribute(new Float32Array(r), 4))
  g.setAttribute('aInk', new BufferAttribute(new Float32Array(c), 4))
  g.setIndex(ix)
  const mat = fxMaterial(U, {
    uniforms: { uHalo: { value: halo }, uCore: { value: w / 2 / halo }, uBase: { value: base }, uSpeed: { value: speed }, uGap: { value: gap }, uGain: { value: 1 }, ...uniforms },
    vertex: /* glsl */ `
      attribute vec4 aT, aRun, aInk; uniform float uHalo; varying vec4 vR, vI; varying vec3 vW; varying float vId;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        vec3 t = normalize(mat3(modelMatrix) * aT.xyz);
        vec3 s = normalize(cross(t, cameraPosition - w.xyz));
        w.xyz += s * aRun.x * uHalo;
        vR = aRun; vI = aInk; vW = w.xyz; vId = aT.w;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: /* glsl */ `
      varying vec4 vR, vI; varying vec3 vW; varying float vId; uniform float uCore, uBase, uSpeed, uGap, uGain;
      ${Object.keys(uniforms).map((n) => `uniform ${uniforms[n].type || 'float'} ${n}${uniforms[n].size ? `[${uniforms[n].size}]` : ''};`).join('\n')}
      void main(){
        float s = abs(vR.x), fw = fwidth(s);
        float core = smoothstep(uCore + fw, uCore - fw, s), halo = pow(1. - s, 3.);
        float x = fract(vR.y / uGap - uTime * uSpeed + vR.w * 7.);
        float pulse = pow(x, 9.) * smoothstep(1., .97, x);
        float k = (uBase + pulse * 2.2) * vI.a * uGain * powerAt(uOrigin.xz) * (${gain});
        k *= smoothstep(0., .4, vR.y) * smoothstep(0., .4, vR.z - vR.y);
        gl_FragColor = finishAdd((mix(vI.rgb, vec3(1.), pulse * .5) * core + vI.rgb * halo * .4) * k * fogFade(vW));
      }`,
  })
  const m = new Mesh(g, mat)
  m.renderOrder = 6
  return m
}

export const bezier = (a, b, c, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1, 2].map((k) => a[k] * u * u + b[k] * 2 * u * t + c[k] * t * t) })

// Поток сообщений через ворота парсера.
export function cardFlow(U, count, rnd) {
  const a = [], b = []
  for (let i = 0; i < count; i++) {
    a.push((i + rnd() * 0.6) / count, rnd(), rnd(), rnd())
    const h = rnd()
    b.push(h < 0.5 ? 0 : h < 0.8 ? 1 : h < 0.9 ? 2 : 3, rnd(), rnd(), rnd())
  }
  const g = instanced(new PlaneGeometry(1, 1, 1, 1), { iA: [4, a], iB: [4, b] }, count)
  const mat = fxMaterial(U, {
    blend: 1, depthWrite: true,
    vertex: /* glsl */ `
      attribute vec4 iA, iB; varying vec2 vQ; varying vec3 vW; varying vec4 vS; varying vec4 vH; varying float vSh;
      void main(){
        float t = fract(uTime * .042 + iA.x);
        float x = mix(-11.5, 11.6, t), x0 = x;
        float gk = iB.x < 2.5 ? -4.5 + iB.x * 4.5 : 99.;
        float dead = max(x - gk, 0.);
        float gold = iB.x > 2.5 ? smoothstep(4.1, 4.9, x) : 0.;
        x = min(x, gk) + dead * .42;
        float near = smoothstep(-11.2, -5.2, x0);
        float narrow = 1. - .45 * smoothstep(-5., 5., x0);
        float y = 4.35 + (iA.y - .5) * mix(6.6, 3.0 * narrow, near) + sin(uTime * 1.3 + iA.w * 40.) * .10;
        float z = (iA.z - .5) * mix(7., 3.6 * narrow, near);
        y -= dead * dead * .42;
        float scr = smoothstep(7.4, 9.4, x0) * step(2.5, iB.x);
        y = mix(y, 4.7, scr); z = mix(z, 1.2, scr);
        float sc = mix(1., 1.25, gold) * smoothstep(0., .05, t) * (1. - smoothstep(9.7, 10.6, x0)) * step(.42, y);
        vec3 p = vec3(position.xy * vec2(1.55, .92) * sc, 0.);
        float ry = .30 + (iB.y - .5) * .5 * (1. - near * .5) + dead * (iB.z - .5) * 1.4;
        float rz = (iB.w - .5) * .22 * (1. - near * .6) - dead * (iB.w - .3) * 1.2;
        float rx = dead * (iB.y - .5) * 2.2;
        p.xy = mat2(cos(rz), sin(rz), -sin(rz), cos(rz)) * p.xy;
        p.yz = mat2(cos(rx), sin(rx), -sin(rx), cos(rx)) * p.yz;
        p.xz = mat2(cos(ry), -sin(ry), sin(ry), cos(ry)) * p.xz;
        p += vec3(x, y, z);
        vec4 w = modelMatrix * vec4(p, 1.);
        vQ = uv; vW = w.xyz; vH = vec4(iA.yzw, iB.w); vSh = (.7 + .3 * cos(ry)) ;
        float scan = 0.; for (int i = 0; i < 3; i++) { float q = x0 - (-4.5 + float(i) * 4.5); scan += exp(-q * q * 2.6) * step(x0, gk + .8); }
        vS = vec4(smoothstep(.0, .5, dead), gold, scan, clamp(dead * .26 - .12, 0., 1.));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vW; varying vec4 vS, vH; varying float vSh;
      float bar(vec2 p, vec2 a, float w, float h){ vec2 d = abs(p - vec2(a.x + w * .5, a.y)) - vec2(w * .5 - h, 0.); float r = length(max(d, 0.)) - h; float f = fwidth(p.x); return smoothstep(f, -f, r); }
      void main(){
        vec2 p = (vQ - .5) * vec2(1.55, .92);
        vec2 q = abs(p) - vec2(1.55, .92) * .5 + .16; float r = length(max(q, 0.)) - .16;
        float f = fwidth(p.x) + .0005;
        if (r > 0.) discard;
        float n = hash21(floor(vQ * vec2(34., 20.)) + vH.xy * 91.);
        float burn = vS.w * 1.25; if (n < burn) discard;
        float ember = smoothstep(burn + .22, burn, n) * step(.001, vS.w);
        vec3 bg = vec3(.030, .036, .055), ink = vec3(.34, .40, .55);
        vec3 red = vec3(1., .10, .07), gold = vec3(1., .55, .16);
        bg = mix(bg, red * .16, vS.x); ink = mix(ink, vec3(1., .42, .32), vS.x);
        bg = mix(bg, vec3(.34, .15, .03), vS.y); ink = mix(ink, vec3(1., .82, .5), vS.y);
        vec3 c = bg;
        float av = smoothstep(f, -f, length(p - vec2(-.52, .17)) - .12);
        vec3 avc = .5 + .5 * cos(6.283 * (vH.x + vec3(0., .33, .67)));
        c = mix(c, mix(avc * .5 + .1, ink, max(vS.x, vS.y)), av);
        float tx = bar(p, vec2(-.32, .22), .30 + vH.y * .3, .035) * .9 + bar(p, vec2(-.32, .09), .55 + vH.z * .4, .028) * .5 + bar(p, vec2(-.64, -.12), .8 + vH.w * .45, .028) * .5 + bar(p, vec2(-.64, -.26), .5 + vH.x * .5, .028) * .5;
        c += ink * tx;
        float edge = smoothstep(-.035 - f, -.012, r);
        c += edge * mix(mix(vec3(.10, .12, .19), red * 1.6, vS.x), gold * 2.6, vS.y);
        c *= vSh * (1. + vS.y * .9);
        c += vec3(1., .62, .25) * vS.z * (.10 + edge * 1.5 + tx * .5);
        c += vec3(1., .28, .06) * ember * 4.;
        gl_FragColor = finish(applyFog(c * powerAt(uOrigin.xz), vW), 1.);
      }`,
  })
  mat.transparent = false
  const m = new Mesh(g, mat)
  m.frustumCulled = false
  m.layers.enable(1)
  return m
}

// Плоскость сканера с бегущими строками.
export function scanPlane(U, w, h, color) {
  const mat = fxMaterial(U, {
    uniforms: { uC: { value: new Color(color) }, uFlash: { value: 0 } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform vec3 uC; uniform float uFlash;
      void main(){
        float sweep = fract(vQ.y * .5 - uTime * .35); sweep = pow(sweep, 10.);
        float lines = .5 + .5 * sin(vQ.y * 120.);
        vec2 e = min(vQ, 1. - vQ); float edge = exp(-min(e.x, e.y) * 16.);
        float a = .05 + lines * .035 + sweep * .5 + edge * .35 + uFlash;
        gl_FragColor = finishAdd(uC * a * powerAt(uOrigin.xz) * fogFade(vW));
      }`,
  })
  const m = new Mesh(new PlaneGeometry(w, h), mat)
  m.renderOrder = 7
  return m
}

// Купола радиоволн.
export function domes(U, radius, color, n = 4) {
  const geo = instanced(new SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), { iA: [1, Array.from({ length: n }, (_, i) => i / n)] }, n)
  const mat = fxMaterial(U, {
    uniforms: { uC: { value: new Color(color) }, uR: { value: radius } },
    vertex: /* glsl */ `attribute float iA; varying vec3 vN, vW; varying float vK; uniform float uR;
      void main(){ float k = fract(uTime * .16 + iA); vK = k; vec4 w = modelMatrix * vec4(position * uR * k * vec3(1., .92, 1.), 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec3 vN, vW; varying float vK; uniform vec3 uC;
      void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1. - abs(dot(V, normalize(vN))), 3.5);
        float base = exp(-max(vW.y, 0.) * 1.3) * .5;
        gl_FragColor = finishAdd(uC * (f * .42 + base * .8) * smoothstep(0., .12, vK) * pow(1. - vK, 1.5) * powerAt(uOrigin.xz) * fogFade(vW)); }`,
  })
  const m = new Mesh(geo, mat)
  m.frustumCulled = false
  m.renderOrder = 8
  return m
}

// Радар на земле: круги, деления и луч.
export function radar(U, radius, color) {
  const mat = fxMaterial(U, {
    uniforms: { uC: { value: new Color(color) }, uR: { value: radius }, uA: { value: 0 } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform vec3 uC; uniform float uR, uA;
      void main(){
        float r = length(vQ), f = fwidth(r); if (r > uR) discard;
        float a = atan(vQ.y, vQ.x);
        float st = uR / 4.; float ring = smoothstep(.05 + f, .02, abs(fract(r / st + .5) - .5) * st);
        float tick = smoothstep(.10, .05, abs(fract(a * 36. / 6.28318) - .5)) * step(uR - .7, r);
        float d = mod(uA - a, 6.28318);
        float beam = pow(1. - d / 6.28318, 7.) * smoothstep(0., .03, d);
        float front = smoothstep(.035, .0, min(d, 6.28318 - d));
        float k = ring * .30 + tick * .7 + beam * .34 + front * .8;
        k *= smoothstep(uR, uR - .3, r) * smoothstep(3., 5., r);
        gl_FragColor = finishAdd(uC * k * powerAt(uOrigin.xz) * fogFade(vW));
      }`,
  })
  const m = new Mesh(new PlaneGeometry(radius * 2, radius * 2), mat)
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 5
  return m
}

// Экран с перепиской: сообщения с двух сторон и «печатает».
export function chatScreen(U, w, h, color, seed) {
  const mat = fxMaterial(U, {
    blend: 1, transparent: false, depthWrite: true,
    uniforms: { uC: { value: new Color(color) }, uOn: { value: 1 }, uS: { value: seed }, uAsp: { value: w / h } },
    vertex: `varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; uniform vec3 uC; uniform float uOn, uS, uAsp;
      float rr(vec2 p, vec2 c, vec2 b, float r){ vec2 d = abs(p - c) - b + r; float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; float f = fwidth(p.y) + .001; return smoothstep(f, -f, s); }
      void main(){
        vec2 p = vec2(vQ.x * uAsp, vQ.y);
        float t = uTime * .42 + uS * 9.;
        float row = floor(t), k = fract(t);
        float shift = smoothstep(0., .22, k);
        vec3 c = vec3(.006, .009, .020);
        for (int i = 0; i < 6; i++) {
          float id = row - float(i);
          float h = hash11(id * 1.7 + uS * 31.), side = step(.5, hash11(id * 3.1 + uS * 7.));
          float y = .22 + (float(i) - 1. + shift) * .165;
          float w = .42 + h * .5;
          float grow = i == 0 ? smoothstep(.05, .3, k) : 1.;
          vec2 ce = vec2(side > .5 ? uAsp - .08 - w * .5 : .08 + w * .5, y);
          float m = rr(p, ce, vec2(w * .5, .062) * grow, .045) * step(.1, y);
          vec3 b = side > .5 ? uC * .85 : vec3(.11, .13, .19);
          c = mix(c, b, m);
          float ln = rr(p, ce + vec2(-w * .06, .018), vec2(w * .36, .010), .01) + rr(p, ce + vec2(-w * .14, -.018), vec2(w * .26, .010), .01);
          c += m * ln * (side > .5 ? vec3(.9) : uC * .9);
        }
        c = mix(c, vec3(.012, .018, .04), step(p.y, .125));
        for (int i = 0; i < 3; i++) { float d = smoothstep(.022, .014, length(p - vec2(.13 + float(i) * .065, .066))); c += uC * d * (.35 + 1.4 * pow(.5 + .5 * sin(uTime * 7. - float(i) * 1.1), 3.)) * smoothstep(.45, .6, k); }
        c = mix(c, vec3(.02, .03, .07), step(.9, p.y)); c += uC * smoothstep(.028, .018, length(p - vec2(.1, .95))) * 1.4;
        vec3 off = vec3(.004) + vec3(.03, .004, .006) * (hash21(floor(vQ * vec2(90., 60.)) + floor(uTime * 12.)));
        c = mix(off, c * 1.5, uOn);
        gl_FragColor = finish(applyFog(c * powerAt(uOrigin.xz), vW), 1.);
      }`,
  })
  const m = new Mesh(new PlaneGeometry(w, h), mat)
  m.layers.enable(1)
  return m
}

// Мягкие тени под деталями на подставке: [x, z, ширина, глубина, поворот, сила]
export function contact(U, list, y) {
  const p = [], q = [], ix = []
  for (const [x, z, w, d, ry = 0, k = 1] of list) {
    const e = 1.5, c = Math.cos(ry), s = Math.sin(ry), b = p.length / 3
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = u * (w / 2 + e), lz = v * (d / 2 + e); p.push(x + lx * c + lz * s, y, z - lx * s + lz * c); q.push(lx, lz, w / 2, d / 2, k) }
    ix.push(b, b + 2, b + 1, b, b + 3, b + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  g.setAttribute('aQ', new BufferAttribute(new Float32Array(q.flatMap((v, i) => (i % 5 < 4 ? [v] : []))), 4))
  g.setAttribute('aK', new BufferAttribute(new Float32Array(q.filter((v, i) => i % 5 === 4)), 1))
  g.setIndex(ix)
  const m = new Mesh(g, fxMaterial(U, {
    blend: 1,
    vertex: `attribute vec4 aQ; attribute float aK; varying vec4 vQ; varying float vK; void main(){ vQ = aQ; vK = aK; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
    fragment: `varying vec4 vQ; varying float vK; void main(){ vec2 d = abs(vQ.xy) - vQ.zw; float o = length(max(d, 0.)); float a = d.x < 0. && d.y < 0. ? 1. : pow(max(1. - o / 1.5, 0.), 2.2); gl_FragColor = vec4(0., 0., 0., a * .82 * vK); }`,
  }))
  m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; m.material.polygonOffsetUnits = -1
  m.renderOrder = 1
  return m
}

export { CylinderGeometry }
