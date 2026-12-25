import { AdditiveBlending, Color, DoubleSide, FrontSide, ShaderMaterial, Vector3, Vector4 } from 'three'
import { COMMON } from './glsl.js'

// Основной материал всех «железных» деталей: металл, пластик, окна, светодиоды.
// Вид рисунка задаётся на вершинах (aMat.w): 0 гладко, 1 окна, 2 шлифованный металл, 3 мигающие огни, 4 свет цвета района, 5 ровный свет.
export function hullMaterial(U, { tint = '#c6ff3d', instanced = false, side = FrontSide, animate = '', uniforms = {} } = {}) {
  return new ShaderMaterial({
    side,
    defines: { ...(instanced && { INST: 1 }), ...(animate && { ANIM: 1 }) },
    uniforms: {
      ...U,
      uTint: { value: new Vector4(...new Color(tint).toArray(), 0) },
      uLamp: { value: new Vector4(0, 5, 0, 0) }, // место лампы района и сила
      uOrigin: { value: new Vector3() },
      uRise: { value: 1 },
      uBoost: { value: 0 },
      uEmit: { value: 1 },
      ...uniforms,
    },
    vertexShader: /* glsl */ `
      ${COMMON}
      attribute vec3 aColor; attribute vec4 aMat;
      uniform vec4 uTint; uniform vec3 uOrigin; uniform float uRise;
      #ifdef INST
        attribute vec4 iTint;
      #endif
      varying vec3 vW, vN, vL, vLN, vC; varying vec4 vM, vT; varying float vP;
      ${animate}
      void main(){
        vec3 p = position, nn = normal;
        vL = p; vLN = normal; vC = aColor * aColor; vM = aMat;
        #ifdef INST
          vec3 o = instanceMatrix[3].xyz;
          float d = uPower - length(o.xz) - 1.;
          float g = clamp(d / 11., 0., 1.);
          float rise = 1. - pow(1. - g, 3.) * cos(g * 9.);
          p.y *= mix(.03, 1., rise);
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
          vN = normalize(mat3(instanceMatrix) * normal);
          vT = iTint; vP = powerAt(o.xz);
        #else
          vT = uTint; vP = powerAt(uOrigin.xz);
          #ifdef ANIM
            animate(p, nn, vT, vP);
          #endif
          p.y *= uRise;
          vec4 w = modelMatrix * vec4(p, 1.);
          vN = normalize(mat3(modelMatrix) * nn);
        #endif
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec4 uLamp; uniform float uBoost, uEmit;
      varying vec3 vW, vN, vL, vLN, vC; varying vec4 vM, vT; varying float vP;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        if (!gl_FrontFacing) N = -N;
        float kind = floor(vM.w * 10. + .5);
        float metal = vM.x, rough = vM.y, glow = vM.z;
        vec3 alb = vC, tint = vT.rgb;
        vec3 emit = vec3(0.);

        if (kind == 1.) { // окна
          vec3 an = abs(vLN);
          if (an.y < .5) {
            vec2 q = vec2(an.x > an.z ? vL.z : vL.x, vL.y) / vec2(.30, .40);
            vec2 fw = fwidth(q);
            vec2 c = floor(q), f = fract(q) - .5;
            float seed = vT.w + dot(floor(vLN * 2.5), vec3(3., 7., 11.));
            float h = hash21(c + seed * 17.3), h2 = hash21(c * 1.7 + seed * 5.1);
            float row = hash21(vec2(c.y, seed));
            float room = hash21(vec2(floor(c.x / 3.), c.y) + seed * 3.);
            float on = row > .86 ? step(.12, h) : step(.70 - vM.z * .5, room * .7 + h * .3);
            on *= (.25 + .75 * h2 * h2) * (.86 + .14 * sin(uTime * (.3 + h) + h * 40.));
            vec2 b = smoothstep(vec2(.40, .30) + fw * .6, vec2(.40, .30) - fw * .6, abs(f));
            float win = b.x * b.y;
            float far = smoothstep(.45, 1.1, max(fw.x, fw.y));
            float m = mix(win * on, row > .86 ? .30 : .085, far);
            vec3 wc = mix(mix(vec3(1., .62, .28), vec3(.62, .78, 1.), step(.74, room)), tint, .38);
            emit += wc * m * 1.25 * vP;
            metal = mix(metal, .4, win); rough = mix(rough, .12, win);
          }
        } else if (kind == 2.) { // шлифовка
          float s = hash21(vec2(floor(vL.x * 34.), 3.)) * .5 + hash21(vec2(floor(vL.x * 11.), 9.)) * .5;
          rough = clamp(rough + (s - .5) * .16, .04, 1.);
          alb *= .92 + .16 * s;
        } else if (kind == 3.) { // огни
          float h = hash21(floor(vL.xy * 3.1) + floor(vL.z * 2.3) + vT.w * 9.);
          float bl = step(.35, fract(uTime * (.35 + h * 1.4) + h * 7.));
          emit += mix(vC, tint, .35) * glow * (.35 + 5. * bl) * vP;
        } else if (kind == 4.) {
          emit += tint * glow * 5.5 * vP * (1. + uBoost * .7);
        } else if (kind == 5.) {
          emit += vC * glow * 5.5 * vP;
        }
        if (kind == 0. || kind == 2.) emit += vC * glow * 4. * vP;

        float ndv = max(dot(N, V), 0.);
        vec3 R = reflect(-V, N);
        vec3 F0 = mix(vec3(.045), alb, metal);
        vec3 F = F0 + (1. - F0) * pow(1. - ndv, 5.) * (1. - rough * .8);
        vec3 env = studio(R, rough);
        float ao = mix(.30, 1., smoothstep(-.2, 2.4, vW.y));
        vec3 amb = mix(vec3(.006, .006, .010), vec3(.036, .040, .058), N.y * .5 + .5);
        float key = max(dot(N, uKey), 0.);
        float rim = pow(max(dot(N, normalize(vec3(-.8 * uYaw.y + .55 * uYaw.x, .15, .8 * uYaw.x + .55 * uYaw.y))), 0.), 2.);
        vec3 light = amb + vec3(.42, .45, .58) * key * .34 + vec3(.24, .20, .46) * rim * .30;

        // Лампа района и свет дорожек снизу.
        vec3 Lp = uLamp.xyz - vW; float d2 = dot(Lp, Lp); Lp /= sqrt(d2);
        float lamp = uLamp.w / (1. + d2 * .035);
        float lam = max(dot(N, Lp) * .7 + .3, 0.);
        vec3 lc = mix(tint, vec3(dot(tint, vec3(.3, .5, .2))), .28);
        light += lc * lamp * lam * .95 * (1. + uBoost * .6);
        light += tint * exp(-max(vW.y, 0.) * .75) * (.10 + .28 * max(-N.y * .5 + .5, 0.)) * vP;

        vec3 c = alb * (1. - metal * .85) * light * ao;
        c += F * env * mix(.55, 1.25, metal) * ao;
        c += F * tint * lamp * pow(max(dot(R, Lp), 0.), mix(60., 6., rough)) * 1.4;
        c += emit * uEmit;

        float rp = rippleAt(vW.xz);
        c += tint * rp * (.022 + .6 * pow(1. - ndv, 3.));
        c += tint * frontAt(vW.xz) * .5 * (.2 + pow(1. - ndv, 2.));
        float cd = length(vW.xz - uCursor.xy);
        c += tint * uCursor.z * exp(-cd * cd * .035) * (.05 + .35 * pow(1. - ndv, 3.));
        gl_FragColor = finish(applyFog(c, vW), 1.);
      }`,
  })
}

// Дорожки платы: ленты со свечением и бегущими сигналами.
export function traceMaterial(U) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { ...U },
    vertexShader: /* glsl */ `
      ${COMMON}
      attribute vec4 aRun; // поперёк, путь, длина, случайное число
      attribute vec4 aInk; // цвет и яркость
      attribute vec2 aOpt; // доля сердцевины, направление
      varying vec4 vR, vI; varying vec2 vO; varying vec3 vW;
      void main(){ vR = aRun; vI = aInk; vO = aOpt; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec4 vR, vI; varying vec2 vO; varying vec3 vW;
      void main(){
        float s = abs(vR.x), d = vR.y, len = vR.z, seed = vR.w;
        float hw = vO.x; // полуширина сердцевины в долях ленты
        float over = max(max(-d, d - len), 0.) / .55;
        float r = length(vec2(s, over));
        float fw = fwidth(s) + .0001;
        float core = smoothstep(hw + fw, hw - fw, r);
        float halo = pow(max(1. - r, 0.), 2.6);
        float P = 15. + seed * 26.;
        float x = fract(vO.y * d / P - uTime * (.16 + .2 * hash11(seed * 91.)) + seed * 13.);
        float pulse = pow(x, 14.) * smoothstep(1., .985, x);
        float pw = powerAt(vW.xz);
        float fr = frontAt(vW.xz);
        vec3 ink = vI.rgb; float a = vI.a;
        float cd = length(vW.xz - uCursor.xy);
        float cur = uCursor.z * exp(-cd * cd * .02);
        float rp = rippleAt(vW.xz);
        float lum = pw * a * (.34 + .10 * sin(uTime * .7 + seed * 50.)) + pw * pulse * (1.1 + a * 1.6) + fr * 2.2 + cur * .85 + rp * 1.5;
        vec3 hot = mix(ink, vec3(1.), clamp(pulse * .75 + fr * .5, 0., .8));
        vec3 c = hot * core * lum * 1.25 + ink * halo * lum * .34;
        gl_FragColor = finishAdd(c * fogFade(vW));
      }`,
  })
}

// Плата: сетка как на фоне сайта, запечённый свет и тени, отражения (только на сильных машинах).
export function groundMaterial(U, { light, ao, reflect }) {
  return new ShaderMaterial({
    uniforms: {
      ...U,
      tLight: { value: light }, tAO: { value: ao }, tRefl: { value: reflect.texture }, uReflM: { value: reflect.matrix }, uRefl: { value: 0 },
      uSize: { value: new Vector4(1, 1, 0, 0) },
    },
    vertexShader: /* glsl */ `
      ${COMMON}
      uniform mat4 uReflM; varying vec3 vW; varying vec4 vRc; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vRc = uReflM * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tLight, tAO, tRefl; uniform float uRefl; uniform vec4 uSize;
      varying vec3 vW; varying vec4 vRc; varying vec3 vN;
      float grid(vec2 p, float w){ vec2 q = abs(fract(p - .5) - .5); vec2 f = fwidth(p); vec2 g = smoothstep(f * (w + .9), f * w * .4, q); return max(g.x, g.y) * smoothstep(.55, .12, max(f.x, f.y)); }
      void main(){
        vec2 p = vW.xz;
        vec2 uv = p / uSize.xy + .5;
        float ao = texture2D(tAO, uv).r;
        vec3 L = texture2D(tLight, uv).rgb;
        float pw = powerAt(p);
        vec3 V = normalize(cameraPosition - vW);
        float n = hash21(floor(p * 11.)) * .5 + hash21(floor(p * 3.7)) * .5;
        vec3 alb = vec3(.0062, .0062, .0100) * (.86 + .28 * n);
        vec2 g4 = p / 4.;
        float g = grid(g4, .6);
        vec2 q = abs(fract(g4 - .5) - .5) * 4.; vec2 fq = fwidth(p);
        float pad = smoothstep(.12 + fq.x, .12 - fq.x, max(q.x, q.y)) * smoothstep(.5, .1, fq.x);
        float cd = length(p - uCursor.xy);
        float cur = uCursor.z * exp(-cd * cd * .012);
        float rp = rippleAt(p);
        vec3 c = alb * (.6 + 2.2 * max(dot(vec3(0., 1., 0.), normalize(vec3(-.45, .8, .42))), 0.)) * ao;
        c += vec3(.040, .043, .050) * (g * .30 + pad * .9) * (.35 + .65 * ao);
        c += L * pw * (.030 + alb * 6.) * ao;
        c += L * pw * (g * .16 + pad * .5);
        c += vec3(.56, 1., .05) * ((g * .16 + pad * .7) * (cur + rp * 1.4) + rp * .035 + cur * .012);
        c += vec3(.56, 1., .05) * frontAt(p) * (.05 + g * .5 + pad);
        float fr = pow(1. - max(V.y, 0.), 4.);
        if (uRefl > 0.) {
          vec2 r = vRc.xy / vRc.w;
          float jitter = (hash21(floor(p * 19.)) - .5) * .004;
          float lod = 1.6 + n * 1.2;
          vec3 R = textureLod(tRefl, r + jitter, lod).rgb * .7 + textureLod(tRefl, r - jitter, lod + 2.).rgb * .3;
          c += min(R, vec3(6.)) * uRefl * (.20 + .80 * fr) * mix(.45, 1., ao) * (.7 + .6 * n);
        } else {
          c += studio(reflect(-V, vec3(0., 1., 0.)), .5) * (.02 + .25 * fr) * ao;
        }
        gl_FragColor = finish(applyFog(c, vW), 1.);
      }`,
  })
}

// Надписи краской по плате и деталям.
export function decalMaterial(U, map) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...U, tMap: { value: map } },
    vertexShader: /* glsl */ `${COMMON}
      attribute vec4 aInk; varying vec2 vUv; varying vec4 vI; varying vec3 vW;
      void main(){ vUv = uv; vI = aInk; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform sampler2D tMap; varying vec2 vUv; varying vec4 vI; varying vec3 vW;
      void main(){
        float m = texture2D(tMap, vUv).r;
        float pw = mix(.25, 1., powerAt(vW.xz));
        vec3 c = vI.rgb * (vI.a * pw + rippleAt(vW.xz) * .6);
        gl_FragColor = finish(applyFog(c, vW), m);
      }`,
  })
}

// Луч света (конус или столб).
export function beamMaterial(U, { color, power = 1, height = 1, soft = 2 }) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { ...U, uColor: { value: new Color(color) }, uK: { value: power }, uH: { value: height }, uSoft: { value: soft } },
    vertexShader: /* glsl */ `${COMMON}
      varying vec3 vW, vN; varying float vY; uniform float uH;
      void main(){ vY = position.y / uH; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform vec3 uColor; uniform float uK, uSoft; varying vec3 vW, vN; varying float vY;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec2 vh = normalize(V.xz + 1e-4), nh = normalize(vN.xz + 1e-4);
        float f = pow(abs(dot(vh, nh)), uSoft);
        float y = clamp(vY, 0., 1.);
        float a = f * pow(1. - y, 1.8) * smoothstep(0., .02, y);
        a *= .85 + .15 * sin(vW.y * 1.7 - uTime * 3.);
        gl_FragColor = finishAdd(uColor * a * uK * fogFade(vW));
      }`,
  })
}

// Мягкие ореолы: светятся и без постобработки.
export function haloMaterial(U) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...U },
    vertexShader: /* glsl */ `${COMMON}
      attribute vec4 iPos; attribute vec4 iInk; varying vec2 vQ; varying vec3 vC;
      void main(){
        vQ = position.xy;
        vec4 mv = viewMatrix * vec4(iPos.xyz, 1.);
        mv.xy += position.xy * iPos.w; mv.z += iPos.w * 1.1;
        float dc = length(cameraPosition - iPos.xyz);
        vC = iInk.rgb * iInk.a * powerAt(iPos.xz) * fogFade(iPos.xyz) * smoothstep(1.8, 4.5, dc / iPos.w);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying vec2 vQ; varying vec3 vC;
      void main(){ float r = length(vQ); float a = pow(max(1. - r, 0.), 2.4); gl_FragColor = finishAdd(vC * a); }`,
  })
}

export function dustMaterial(U) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ...U },
    vertexShader: /* glsl */ `${COMMON}
      uniform vec2 uRes; attribute vec4 aSeed; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + uTime * (.12 + aSeed.x * .35), 34.);
        p.x += sin(uTime * .21 + aSeed.y * 40.) * 1.6; p.z += cos(uTime * .17 + aSeed.z * 40.) * 1.6;
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float s = (.035 + aSeed.w * .07) * projectionMatrix[1][1] * uRes.y * .5 / max(-mv.z, .1);
        gl_PointSize = clamp(s, 1.2, 26.);
        vA = powerAt(p.xz) * smoothstep(0., 3., p.y) * smoothstep(34., 24., p.y) * min(s / 1.2, 1.) * smoothstep(1., 5., -mv.z) * (.35 + .65 * sin(uTime * (.5 + aSeed.x) + aSeed.y * 60.) * .5 + .5);
        vA /= 1. + s * s * .012;
        vC = mix(vec3(.62, .55, 1.), vec3(.75, 1., .35), step(.55, aSeed.y));
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      varying float vA; varying vec3 vC;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = finishAdd(vC * vA * smoothstep(1., .2, r) * .5); }`,
  })
}
