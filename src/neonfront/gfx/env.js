// Время суток, небо, облака, луна, дальние горы.
import * as THREE from 'three'
import { U, LIB, material } from './shaders.js'
import { lerp, smooth, clamp, noise2 } from '../core/math.js'

// цвета линейные: [солнце/луна, зенит, горизонт, отсвет земли, туман, сияние, экспозиция, плотность тумана]
const KEY = [
  [0, [3.9, 2.35, 1.12], [0.085, 0.19, 0.46], [0.72, 0.42, 0.24], [0.14, 0.11, 0.065], [0.42, 0.29, 0.22], [0.95, 0.46, 0.16], 0.8, 0.0025],
  [0.35, [3.5, 1.55, 0.55], [0.07, 0.12, 0.36], [0.85, 0.33, 0.17], [0.13, 0.085, 0.065], [0.42, 0.21, 0.18], [1.15, 0.4, 0.13], 0.88, 0.0029],
  [0.55, [1.5, 0.42, 0.18], [0.06, 0.08, 0.26], [0.85, 0.24, 0.2], [0.09, 0.06, 0.075], [0.4, 0.17, 0.2], [1.2, 0.32, 0.18], 1.05, 0.0033],
  [0.68, [0.0, 0.0, 0.0], [0.035, 0.045, 0.16], [0.34, 0.11, 0.22], [0.045, 0.035, 0.065], [0.15, 0.075, 0.15], [0.35, 0.1, 0.14], 1.35, 0.0034],
  [0.85, [0.3, 0.42, 0.85], [0.016, 0.024, 0.09], [0.09, 0.07, 0.2], [0.028, 0.03, 0.055], [0.05, 0.05, 0.13], [0.04, 0.05, 0.1], 1.6, 0.0032],
  [1, [0.38, 0.52, 1.0], [0.012, 0.02, 0.075], [0.055, 0.06, 0.17], [0.026, 0.03, 0.055], [0.036, 0.042, 0.115], [0.03, 0.045, 0.1], 1.7, 0.003],
]
export const MOON = new THREE.Vector3(0.42, 0.44, 0.62).normalize()

export function makeNoise() {
  // бесшовный шум: R крупный, G мелкий, B точки, A волокна
  const n = 256, d = new Uint8Array(n * n * 4)
  const tile = (x, z, p, seed) => { const a = (x / n) * p, b = (z / n) * p; const w = (i, j) => noise2(((i % p) + p) % p, ((j % p) + p) % p, seed); const ix = Math.floor(a), iz = Math.floor(b), fx = a - ix, fz = b - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(w(ix, iz), w(ix + 1, iz), u), lerp(w(ix, iz + 1), w(ix + 1, iz + 1), u), v) }
  // узлы noise2 в целых точках дают чистый хеш
  const f = (x, z, p, s) => { let v = 0, a = 0.5; for (let o = 0; o < 5; o++) { v += a * tile(x, z, p, s + o); a *= 0.5; p *= 2 } return v * 0.5 + 0.5 }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = (z * n + x) * 4
    d[i] = clamp(f(x, z, 4, 1), 0, 1) * 255; d[i + 1] = clamp(f(x, z, 16, 21), 0, 1) * 255; d[i + 2] = clamp(tile(x, z, 128, 5) * 0.5 + 0.5, 0, 1) * 255; d[i + 3] = clamp(f(x, z * 4, 8, 41), 0, 1) * 255
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
}

export class Env {
  constructor(scene) {
    this.tod = 0
    U.uNoise.value = makeNoise()
    U.uCloudT.value = U.uNoise.value
    this.mat = material({
      noColor: true, side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { uMoon: { value: MOON }, uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uCloud: { value: new THREE.Vector3(1, 1, 1) } },
      vs: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 600. + cameraPosition, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }`,
      fs: `varying vec3 vD; uniform sampler2D uNoise; uniform vec3 uMoon; uniform vec4 uFlash;
      ${LIB}
      float ridge(float a, float f, float s){ return texture2D(uNoise, vec2(a * f + s, .37 + s)).r * .75 + texture2D(uNoise, vec2(a * f * 3.7 + s, .61)).g * .25; }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = skyCol(d);
        float s = dot(d, uSun);
        // звёзды и дымка галактики
        if (uNight > .02 && d.y > 0.) {
          vec2 q = d.xz / (d.y + .35) * 2.2; float st = texture2D(uNoise, q * 1.7).b;
          c += vec3(.8,.9,1.2) * pow(smoothstep(.9, 1., st), 3.) * uNight * 1.6 * (.6 + .4 * sin(uTime * 2. + st * 900.));
          float g = texture2D(uNoise, q * .11 + .3).r; float band = exp(-pow(dot(d, normalize(vec3(.6,.2,-.75))) * 2.6, 2.)); c += vec3(.1,.07,.22) * smoothstep(.4,.8,g) * band * uNight * 1.4;
        }
        // планета с кольцом над горизонтом
        float md = dot(d, uMoon);
        if (md > .9) {
          vec3 X = normalize(cross(vec3(.25,1.,.1), uMoon)), Y = cross(uMoon, X); vec2 p = vec2(dot(d, X), dot(d, Y)) / .13; float r = length(p);
          float body = 1. - smoothstep(.985, 1.01, r);
          vec3 n = vec3(p, sqrt(max(0., 1. - r * r))); float li = max(dot(n, normalize(vec3(-.55, .5, .55))), 0.);
          float bands = texture2D(uNoise, vec2(p.y * .55 + p.x * .05, .2 + p.x * .02)).r;
          vec3 pc = mix(vec3(.5,.42,.85), vec3(.95,.72,.6), bands) * (li * 1.15 + .02) * mix(.32, 1., uNight);
          vec2 e = vec2(p.x * .9 + p.y * .43, p.y * .9 - p.x * .43); float rr = length(vec2(e.x, e.y * 4.6));
          float ring = smoothstep(1.3, 1.36, rr) * (1. - smoothstep(2.1, 2.25, rr)) * (.45 + .55 * texture2D(uNoise, vec2(rr * .9, .5)).g);
          float front = step(e.y, 0.);
          c = mix(c, c * .25 + pc, body * mix(.75, 1., uNight));
          c += vec3(.75,.68,.95) * ring * (1. - body * (1. - front)) * mix(.16, .5, uNight);
          c += vec3(.22,.2,.5) * pow(max(0., 1. - max(0., r - 1.) * .9), 3.) * .12 * (1. - body);
        }
        // солнце
        float disc = smoothstep(.99935, .9997, s) * (1. - uNight);
        c += uSunCol * disc * 14. * smoothstep(-.02, .02, d.y);
        // облака двумя слоями
        if (d.y > .01) {
          vec2 q = d.xz / (d.y + .12); float k = smoothstep(.01, .2, d.y);
          float a = texture2D(uNoise, q * .045 + uTime * .0006).r, b = texture2D(uNoise, q * .16 - uTime * .0011).g;
          float cl = smoothstep(.5, .78, a * .72 + b * .34) * k;
          float hi = smoothstep(.5, .85, texture2D(uNoise, vec2(q.x * .03, q.y * .11) + uTime * .0004).a) * k * .5;
          float edge = smoothstep(.5, .62, a * .72 + b * .34);
          vec3 under = uHor * .95 + uGlow * .5 * pow(max(s, 0.), 2.), top = uTop * 1.1 + uHor * .16;
          vec3 cc = mix(under + uSunCol * .1, top, edge * .75) + uGlow * pow(max(s, 0.), 12.) * (1. - edge) * 1.6;
          cc += uFlash.rgb * uFlash.a * .5;
          c = mix(c, cc, cl * .86); c = mix(c, under * 1.25 + uGlow * .2, hi * .55);
        }
        // горы вдали
        float az = atan(d.z, d.x) / 6.28318;
        float el = d.y;
        for (int i = 0; i < 3; i++) { float f = float(i); float h = (ridge(az, 3. + f * 2., f * .31) - .32) * (.21 - f * .045) + .012 - f * .008;
          float m = smoothstep(h + .0016, h - .0016, el); vec3 mc = mix(uFog * (.9 - f * .13) + uGlow * pow(max(s, 0.), 6.) * .3, uTop * .3 + uGnd * .3, .22 + f * .2);
          c = mix(c, mc, m); }
        float hz = smoothstep(.05, -.04, el); c = mix(c, uFog + uGlow * pow(max(s, 0.), 6.) * .42, hz * .9);
        c += uFlash.rgb * uFlash.a * pow(max(dot(d, normalize(vec3(cos(uFlash.x*0.+uTime*0.), .02, 0.))), 0.), 20.) * 0.;
        gl_FragColor = outp(c, 1.);
      }`,
    })
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.mat)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10
    scene.add(this.mesh)
    this.set(0)
  }
  set(t) {
    this.tod = t = clamp(t, 0, 1)
    let i = 0; while (i < KEY.length - 2 && t > KEY[i + 1][0]) i++
    const A = KEY[i], B = KEY[i + 1], k = clamp((t - A[0]) / (B[0] - A[0]), 0, 1)
    const mix = (u, j) => u.value.set(lerp(A[j][0], B[j][0], k), lerp(A[j][1], B[j][1], k), lerp(A[j][2], B[j][2], k))
    mix(U.uSunCol, 1); mix(U.uTop, 2); mix(U.uHor, 3); mix(U.uGnd, 4); mix(U.uFog, 5); mix(U.uGlow, 6)
    U.uExpo.value = lerp(A[7], B[7], k); U.uFogK.value = lerp(A[8], B[8], k)
    U.uNight.value = smooth(0.5, 0.85, t)
    this.isMoon = t > 0.68
    if (this.isMoon) U.uSun.value.copy(MOON)
    else { const el = lerp(0.3, 0.012, smooth(0, 0.68, t) * 0.4 + (t / 0.68) * 0.6), az = -2.72 + t * 0.2; U.uSun.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)) }
  }
}
