// Жизнь над платой: воздушный трафик и удары данных из процессора.
import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, Vector4 } from 'three'
import { fxMaterial } from './fx.js'

const SLOTS = 10
const FLY = 1.05 // секунды полёта от процессора до района

const strip = (segments, count, attrs = {}) => {
  const src = new PlaneGeometry(1, 1, segments, 1), g = new InstancedBufferGeometry()
  g.setAttribute('position', src.attributes.position); g.setIndex(src.index)
  for (const [n, [size, data]] of Object.entries(attrs)) g.setAttribute(n, new InstancedBufferAttribute(new Float32Array(data), size))
  g.instanceCount = count
  return g
}
const mesh = (g, m, order) => { const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o }

// Воздушный трафик: несколько «воздушных дорог», по каждой машины идут друг за другом в одну сторону.
const LANES = [
  // радиус по x, по z, высота, скорость (знак задаёт сторону), цвет
  [24, 19, 14.5, 0.12, '#c6ff3d'],
  [33, 25, 16.5, -0.09, '#8f74ff'],
  [42, 30, 14, 0.07, '#1fd6f5'],
  [29, 31, 19, -0.095, '#ffcf92'],
]
export function buildTraffic(U, rnd, count) {
  const a = [], b = [], c = []
  // Машины раздаются по дорогам по очереди: на слабом устройстве редеют все дороги одинаково.
  const per = Math.ceil(count / LANES.length)
  for (let i = 0; i < count; i++) {
    const [rx, rz, y, sp, ink] = LANES[i % LANES.length], n = Math.floor(i / LANES.length)
    const side = rnd() < 0.5 ? -1 : 1
    a.push(rx + side * 0.7, rz + side * 0.7, y + side * 0.35, ((n + rnd() * 0.7) / per) * Math.PI * 2)
    b.push(sp, 7 + rnd() * 6, rnd(), 0)
    const k = new Color(ink); c.push(k.r, k.g, k.b)
  }
  const mat = fxMaterial(U, {
    vertex: /* glsl */ `
      attribute vec4 iA, iB; attribute vec3 iC; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      vec3 at(float an){ return vec3(cos(an) * iA.x, iA.z + sin(an * 3.) * 1.1, sin(an) * iA.y); }
      void main(){
        float s = position.x + .5, side = position.y * 2.;
        float dir = sign(iB.x), len = iB.y / iA.x;
        float an = iA.w + uTime * iB.x - (1. - s) * len * dir;
        vec3 p = at(an), t = normalize(at(an + .02 * dir) - p);
        float dc = distance(cameraPosition, p);
        float wd = (.05 + .17 * s * s) * (1. + dc * .006);
        p += normalize(cross(t, cameraPosition - p)) * side * wd;
        vQ = vec2(s, side); vC = iC; vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float e = 1. - vQ.y * vQ.y;
        float head = smoothstep(.93, .995, vQ.x);
        float k = (pow(vQ.x, 2.2) * .55 + head * 1.5) * e * e;
        k *= smoothstep(6., 18., distance(cameraPosition, vW)) * powerAt(vec2(0.));
        gl_FragColor = finishAdd(mix(vC, vec3(1.), head * .55) * k * fogFade(vW * .75));
      }`,
  })
  return mesh(strip(14, count, { iA: [4, a], iB: [4, b], iC: [3, c] }), mat, 9)
}

// Удар данных: дуга от процессора в район, кольцо и искры в месте прихода.
export function buildStrikes(U, sparks) {
  const hit = Array.from({ length: SLOTS }, () => new Vector4(0, 0, 0, -99))
  const ink = Array.from({ length: SLOTS }, () => new Vector3(1, 1, 1))
  const uniforms = { uHit: { value: hit }, uInk: { value: ink } }
  const DECL = `uniform vec4 uHit[${SLOTS}]; uniform vec3 uInk[${SLOTS}];`
  const slots = (per) => { const a = []; for (let j = 0; j < per; j++) for (let i = 0; i < SLOTS; i++) a.push(i, j); return a }
  const HIDE = `gl_Position = vec4(2., 2., 2., 1.); return;`

  const arc = mesh(strip(40, SLOTS, { iS: [2, slots(1)] }), fxMaterial(U, {
    uniforms,
    vertex: /* glsl */ `
      ${DECL} attribute vec2 iS; varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vF;
      vec3 bz(vec3 a, vec3 b, vec3 c, float t){ float u = 1. - t; return a*u*u + b*2.*u*t + c*t*t; }
      void main(){
        int n = int(iS.x + .5); vec4 h = uHit[n];
        float x = (uTime - h.w) / ${FLY.toFixed(2)};
        vQ = vec2(0.); vC = uInk[n]; vW = vec3(0.); vF = 0.;
        if (x < 0. || x > 1.7) { ${HIDE} }
        float head = min(1., x * x * (3. - 2. * x) * step(x, 1.) + step(1., x));
        float tail = clamp((x - .7) * 1.1, 0., 1.);
        float s = position.x + .5, q = mix(tail, head, s);
        vec3 a = vec3(0., 5.4, 0.), c = vec3(h.x, .9, h.z), b = vec3(h.x * .5, 19., h.z * .5);
        vec3 p = bz(a, b, c, q), t = normalize(bz(a, b, c, min(1., q + .02)) - bz(a, b, c, max(0., q - .02)));
        float wd = (.18 + .75 * s * s) * (1. + distance(cameraPosition, p) * .007);
        p += normalize(cross(t, cameraPosition - p)) * position.y * 2. * wd;
        vQ = vec2(s, position.y * 2.); vW = p; vF = 1. - smoothstep(1.15, 1.7, x);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vF;
      void main(){
        float a = abs(vQ.y), core = smoothstep(.34, .0, a), halo = pow(1. - min(a, 1.), 2.6);
        float dash = .72 + .28 * step(.5, fract(vQ.x * 16. - uTime * 9.));
        float k = (pow(vQ.x, 1.7) * dash + smoothstep(.86, .98, vQ.x) * 1.8) * vF;
        gl_FragColor = finishAdd((vec3(1.) * core * .9 + vC * (core + halo * .75)) * k * 1.5 * fogFade(vW * .8));
      }`,
  }), 9)

  const ring = mesh(strip(1, SLOTS, { iS: [2, slots(1)] }), fxMaterial(U, {
    uniforms,
    vertex: /* glsl */ `
      ${DECL} attribute vec2 iS; varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vA;
      void main(){
        int n = int(iS.x + .5); vec4 h = uHit[n];
        float x = (uTime - h.w - ${FLY.toFixed(2)}) / 1.1;
        vQ = vec2(0.); vC = uInk[n]; vW = vec3(0.); vA = 0.;
        if (x < 0. || x > 1.) { ${HIDE} }
        float R = 3. + (1. - pow(1. - x, 3.)) * 13.;
        vec3 p = vec3(h.x + position.x * 2. * R, 1.05, h.z - position.y * 2. * R);
        vQ = position.xy * 2.; vW = p; vA = x;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vC; varying vec3 vW; varying float vA;
      void main(){
        float r = length(vQ), x = vA;
        float ring = exp(-pow((r - .9) * 16., 2.)) + exp(-pow((r - .62) * 30., 2.)) * .45;
        float flash = exp(-r * r * 9.) * pow(1. - x, 5.) * 1.6;
        gl_FragColor = finishAdd((vC * ring * pow(1. - x, 1.6) * 1.5 + mix(vC, vec3(1.), .5) * flash) * fogFade(vW));
      }`,
  }), 9)

  const spark = mesh(strip(1, SLOTS * sparks, { iS: [2, slots(sparks)] }), fxMaterial(U, {
    uniforms,
    vertex: /* glsl */ `
      ${DECL} attribute vec2 iS; varying vec2 vQ; varying vec3 vC; varying float vA;
      void main(){
        int n = int(iS.x + .5); vec4 h = uHit[n];
        float age = uTime - h.w - ${FLY.toFixed(2)};
        float life = .55 + hash11(iS.y * 3.7 + 1.) * .6;
        vQ = vec2(0.); vC = uInk[n]; vA = 0.;
        if (age < 0. || age > life) { ${HIDE} }
        float an = hash11(iS.y * 1.31 + iS.x * 7.) * 6.283, sp = 5. + hash11(iS.y + 17.) * 13., up = 6. + hash11(iS.y + 41.) * 14.;
        vec3 v = vec3(cos(an) * sp, up, sin(an) * sp);
        vec3 c = vec3(h.x, 1.2, h.z);
        vec3 p = c + v * age + vec3(0., -13. * age * age, 0.);
        vec3 t = normalize(v + vec3(0., -26. * age, 0.));
        vec3 side = normalize(cross(t, cameraPosition - p));
        p += t * position.x * 1.5 * (1. - age / life) + side * position.y * .16;
        vQ = position.xy * 2.; vA = age / life;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragment: /* glsl */ `
      varying vec2 vQ; varying vec3 vC; varying float vA;
      void main(){
        float k = (1. - abs(vQ.y)) * (1. - vA);
        gl_FragColor = finishAdd(mix(vC, vec3(1.), .45) * k * 2.4);
      }`,
  }), 9)

  let next = 0
  return {
    meshes: [arc, ring, spark],
    set count(n) { spark.geometry.instanceCount = SLOTS * Math.min(n, sparks) },
    // at: когда вылететь (можно в будущем), to: [x, z].
    fire(to, color, at) {
      const i = next; next = (next + 1) % SLOTS
      hit[i].set(to[0], 0, to[1], at); const c = new Color(color); ink[i].set(c.r, c.g, c.b)
      return at + FLY
    },
    clear() { hit.forEach((h) => (h.w = -99)) },
  }
}
