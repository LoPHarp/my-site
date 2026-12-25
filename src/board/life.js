// Жизнь над платой: воздушный трафик.
import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry } from 'three'
import { fxMaterial } from './fx.js'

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
