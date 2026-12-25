// Единый материал игры: солнце с тенями, небо, точечные огни, туман, свечение.
import * as THREE from 'three'
import { SKIN_GLSL } from './skins.js'

export const TEAM = [new THREE.Color('#c6ff3d'), new THREE.Color('#7c5cff')]
export const NL = 8
const v3 = () => new THREE.Vector3()
export const U = {
  uTime: { value: 0 }, uCam: { value: v3() }, uSun: { value: v3().set(0.4, 0.3, -0.6).normalize() }, uSunCol: { value: v3() }, uTop: { value: v3() }, uHor: { value: v3() }, uGnd: { value: v3() }, uFog: { value: v3() }, uGlow: { value: v3() },
  uFogK: { value: 0.0042 }, uNight: { value: 0 }, uTeam: { value: [v3().set(0.56, 1, 0.045), v3().set(0.2, 0.107, 1)] },
  uSh0: { value: null }, uSh1: { value: null }, uM0: { value: new THREE.Matrix4() }, uM1: { value: new THREE.Matrix4() }, uShOn: { value: new THREE.Vector2(0, 0) }, uTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 1)) }, uLC: { value: Array.from({ length: NL }, v3) },
  uPass: { value: 0 }, uWind: { value: new THREE.Vector2(0.8, 0.35) }, uNoise: { value: null }, uCloudT: { value: null }, uHeight: { value: null }, uSplat: { value: null }, uMarks: { value: null }, uExpo: { value: 1 }, uWarp: { value: 0 },
}
export const LIB = /* glsl */`
uniform vec3 uCam, uSun, uSunCol, uTop, uHor, uGnd, uFog, uGlow; uniform float uFogK, uNight, uTime, uPass, uExpo;
uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}];
#ifdef SHADOWS
uniform highp sampler2DShadow uSh1; uniform mat4 uM1; uniform vec2 uShOn, uTexel;
#ifdef NEARSH
uniform highp sampler2DShadow uSh0; uniform mat4 uM0;
#endif
float shadow(vec3 W, float nl){
  float s = 1.;
  vec3 q = (uM1 * vec4(W + uSun * (.5 + 1.4 * (1. - nl)), 1.)).xyz;
  if (uShOn.y > .5 && all(greaterThan(q, vec3(.002))) && all(lessThan(q, vec3(.998)))) s = texture(uSh1, q);
  #ifdef NEARSH
  vec3 p = (uM0 * vec4(W + uSun * (.03 + .1 * (1. - nl)), 1.)).xyz;
  vec2 e = abs(p.xy - .5) * 2.; float k = 1. - smoothstep(.82, .98, max(e.x, e.y));
  if (uShOn.x > .5 && k > 0. && p.z < 1.) {
    float t = 0.; vec2 o = uTexel * .9;
    t += texture(uSh0, vec3(p.xy + vec2(-o.x, -o.y), p.z)); t += texture(uSh0, vec3(p.xy + vec2(o.x, -o.y), p.z));
    t += texture(uSh0, vec3(p.xy + vec2(-o.x, o.y), p.z)); t += texture(uSh0, vec3(p.xy + vec2(o.x, o.y), p.z));
    s = min(mix(s, 1., k * .85), mix(1., t * .25, k));
  }
  #endif
  return s;
}
#else
float shadow(vec3 W, float nl){ return 1.; }
#endif
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.);
  vec3 c = mix(uHor, uTop, pow(smoothstep(0., .62, h), .55));
  float s = max(dot(d, uSun), 0.);
  return c + uGlow * (pow(s, 5.) * .35 + pow(s, 40.) * .7);
}
vec3 fogged(vec3 c, vec3 W){
  vec3 d = W - uCam; float L = length(d); d /= L;
  float hk = exp(-max(W.y - 6., 0.) * .018);
  float f = 1. - exp(-pow(L * uFogK, 1.35) * hk);
  float s = max(dot(d, uSun), 0.);
  return mix(c, uFog + uGlow * (pow(s, 6.) * .42), f);
}
vec3 points(vec3 W, vec3 N){
  vec3 s = vec3(0.);
  for (int i = 0; i < ${NL}; i++) {
    #ifdef LITE
    if (i >= 4) break;
    #endif
    vec3 d = uLP[i].xyz - W; float r = uLP[i].w, q = dot(d, d);
    if (q < r * r) { float L = sqrt(q); float a = 1. - L / r; s += uLC[i] * a * a * (.35 + .65 * max(dot(N, d / L), 0.)); }
  }
  return s;
}
// тени облаков плывут по земле вместе с ветром
#ifndef LITE
uniform sampler2D uCloudT;
float cloudSun(vec3 W){ vec2 q = (W.xz + uSun.xz / max(uSun.y, .25) * -W.y) * .0036 + uTime * vec2(.006, .0026); return 1. - .62 * smoothstep(.47, .66, texture(uCloudT, q).r) * (1. - uNight); }
#else
float cloudSun(vec3 W){ return 1.; }
#endif
// em: свечение, metal: блеск
vec3 lit(vec3 alb, vec3 N, vec3 W, float em, float metal, float ao){
  vec3 V = normalize(uCam - W);
  float nl = dot(N, uSun), sh = (nl > 0. ? shadow(W, nl) : 0.) * cloudSun(W), d = max(nl, 0.) * sh;
  vec3 amb = mix(uGnd, uTop * 1.25 + uHor * .22, N.y * .5 + .5) + uHor * .3 * (1. - abs(N.y)) * (.5 + .5 * dot(normalize(N.xz + 1e-4), normalize(uSun.xz)));
  vec3 c = alb * (uSunCol * d + amb * ao);
  // просвет против солнца по краю силуэта
  float fr = pow(1. - max(dot(N, V), 0.), 3.);
  c += uSunCol * fr * max(dot(-V, uSun), 0.) * .16 * (.4 + sh);
  #ifndef LITE
  vec3 H = normalize(uSun + V);
  c += uSunCol * sh * pow(max(dot(N, H), 0.), mix(12., 70., metal)) * mix(.03, .6, metal) * step(0., nl);
  vec3 R = reflect(-V, N);
  c += skyCol(vec3(R.x, abs(R.y), R.z)) * mix(alb * 1.2, vec3(.6), .3) * (metal * .5 + fr * .12) * ao;
  #else
  c += amb * metal * .25;
  #endif
  c += alb * points(W, N);
  c += alb * em * (3.2 + uNight * 2.);
  return c;
}
vec3 tone(vec3 x){ x *= uExpo; return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.), vec3(1./2.2)); }
vec4 outp(vec3 c, float a){
  #ifdef LDR
  return vec4(tone(c), a);
  #else
  return vec4(min(c, vec3(40.)), a);
  #endif
}
`
const BONES = /* glsl */`
uniform highp sampler2D uBones; attribute float aBone; attribute float iRow; attribute float aVar;
mat4 boneM(float b, float r){ int x = int(b + .5) * 3, y = int(r + .5); vec4 a = texelFetch(uBones, ivec2(x, y), 0), c = texelFetch(uBones, ivec2(x + 1, y), 0), d = texelFetch(uBones, ivec2(x + 2, y), 0);
  return transpose(mat4(a, c, d, vec4(0., 0., 0., 1.))); }
`
// Качество выставляется один раз при старте через defines
export const DEF = {}
const all = []
export function setDefines(d) { for (const k in DEF) delete DEF[k]; Object.assign(DEF, d); for (const m of all) { for (const k of ['LITE', 'LDR', 'SHADOWS', 'NEARSH']) delete m.defines[k]; Object.assign(m.defines, d); m.needsUpdate = true } }

export function material(o = {}) {
  const m = new THREE.ShaderMaterial({
    defines: { ...DEF, ...(o.defines || {}) },
    uniforms: { ...U, ...(o.uniforms || {}) },
    vertexShader: o.vs || /* glsl */`
      attribute vec4 aM; attribute vec4 iCol; attribute float iSkin;
      varying float vSk; varying vec3 vP;
      uniform float uTime; uniform vec2 uWind; uniform vec3 uTeam[2];
      varying vec3 vW, vN; varying vec4 vC; varying float vMt;
      ${o.skin ? BONES : ''}
      void main(){
        vec3 col = color * color; float em = aM.x;
        #ifdef SKIN
          mat4 M = boneM(aBone, iRow); float hide = (aVar > .5 && abs(aVar - (aVar < 3.5 ? mod(iCol.w, 16.) : floor(iCol.w / 16.) + 3.)) > .5) ? 0. : 1.;
          vec4 w = M * vec4(position * hide, 1.); vN = normalize(mat3(M) * normal);
          col = aM.z > .5 ? uTeam[int(iCol.x + .5)] : col * mix(vec3(1.), iCol.x < .5 ? vec3(1.02,1.2,.62) : vec3(.86,.74,1.55), 1.) * (.82 + .36 * iCol.y);
          em += iCol.z * .5; vP = position + aBone * vec3(.31, .17, .23);
        #else
          mat4 M = modelMatrix * instanceMatrix;
          vec4 w = M * vec4(position, 1.); vN = normalize(mat3(M) * normal);
          if (aM.w > 0.) { float ph = dot(M[3].xz, vec2(.13, .17)); w.xz += uWind * aM.w * (sin(uTime * 1.3 + ph) * .5 + sin(uTime * 3.1 + ph * 2. + position.y * 2.) * .16 + .25); }
          col = aM.z > .5 ? (iCol.w < 1.5 ? uTeam[int(iCol.w + .5)] : iCol.rgb) : col * iCol.rgb; vP = position;
        #endif
        vC = vec4(col, em); vMt = aM.y; vW = w.xyz;
        // командные метки, огоньки и лицо не перекрашиваются
        vSk = (aM.z > .5 || aM.x > .05 || (abs(color.r - .42) < .02 && abs(color.g - .25) < .02)) ? 0. : iSkin;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: o.fs || /* glsl */`
      varying vec3 vW, vN; varying vec4 vC; varying float vMt; varying float vSk; varying vec3 vP;
      ${LIB}
      ${SKIN_GLSL}
      #if defined(TEX) && !defined(LITE)
      float th(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float tn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(th(i), th(i + vec3(1,0,0)), f.x), mix(th(i + vec3(0,1,0)), th(i + vec3(1,1,0)), f.x), f.y), mix(mix(th(i + vec3(0,0,1)), th(i + vec3(1,0,1)), f.x), mix(th(i + vec3(0,1,1)), th(i + vec3(1,1,1)), f.x), f.y), f.z); }
      // пятна, зерно и швы кладки: мир стоит на месте, поэтому считаем по мировым координатам
      vec3 surface(vec3 alb, vec3 n){
        float d = length(vW - uCam), near = 1. - smoothstep(14., 48., d);
        alb *= .84 + .32 * tn(vW * 1.15);
        if (near > 0.) alb *= 1. + (tn(vW * 9.) - .5) * .34 * near;
        #ifdef BRICK
        if (abs(n.y) < .5) { float row = vW.y / .27, u = dot(vW.xz, vec2(-n.z, n.x)) / .58 + mod(floor(row), 2.) * .5, k = 1. - smoothstep(22., 70., d);
          float seam = max(step(.86, fract(row)), step(.95, fract(u)));
          alb *= 1. - .3 * seam * k; alb *= 1. + (th(vec3(floor(u), floor(row), 3.)) - .5) * .3 * k * (1. - seam); }
        #endif
        return alb;
      }
      #endif
      void main(){
        if (uPass > .5) { gl_FragColor = vec4(1.); return; }
        vec3 alb = vC.rgb; float mt = vMt, em = vC.a;
        if (vSk > 1.5) reskin(vSk, vP, alb, mt, em);
        #if defined(TEX) && !defined(LITE)
        if (em < .05) alb = surface(alb, normalize(vN));
        #endif
        vec3 c = lit(alb, normalize(vN), vW, em, mt, 1.);
        gl_FragColor = outp(fogged(c, vW), 1.);
      }`,
    vertexColors: !o.noColor, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true, blending: o.blending ?? THREE.NormalBlending,
  })
  if (o.skin) m.defines.SKIN = 1
  if (o.premul) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation }
  all.push(m)
  return m
}
