// Общие куски шейдеров.
export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uPower, uFog, uDirect;
uniform vec3 uCursor;
uniform vec4 uRipple[3];
uniform vec3 uKey; uniform vec2 uYaw;

float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float powerAt(vec2 p){ return smoothstep(0., 7., uPower - length(p)); }
float frontAt(vec2 p){ float d = uPower - length(p); return smoothstep(-1.5, 0., d) * exp(-max(d, 0.) * .22) * mix(.10, 1., smoothstep(6., 20., length(p))); }

// Волна света от нажатия.
float rippleAt(vec2 p){
  float s = 0.;
  for (int i = 0; i < 3; i++) {
    float age = uTime - uRipple[i].z;
    if (age > 0. && age < 4.) {
      float d = length(p - uRipple[i].xy) - age * 30.;
      s += uRipple[i].w * exp(-d * d * (d > 0. ? 1.6 : .06)) * (1. - age / 4.);
    }
  }
  return s;
}

const vec3 VOID = vec3(.0016, .0016, .0028);
vec3 skyAt(vec3 d){
  float up = d.y * .5 + .5;
  vec3 c = VOID;
  c += vec3(.040, .024, .105) * pow(max(dot(d, normalize(vec3(.75, .12, -.65))), 0.), 5.) * .55;
  c += vec3(.030, .044, .008) * pow(max(dot(d, normalize(vec3(-.85, .05, -.5))), 0.), 7.) * .5;
  return c * (.35 + .65 * up);
}
vec3 applyFog(vec3 c, vec3 wp){
  vec3 v = wp - cameraPosition;
  float d = length(v);
  float f = 1. - exp(-pow(d * uFog, 1.6));
  return mix(c, skyAt(v / d), f);
}
float fogFade(vec3 wp){ float d = length(wp - cameraPosition); return exp(-pow(d * uFog, 1.6)); }

vec3 toScreen(vec3 c){
  c = 1. - exp(-c * 1.25);
  return pow(c, vec3(1. / 2.2));
}
vec4 finish(vec3 c, float a){ return vec4(uDirect > .5 ? toScreen(max(c, 0.)) : c, a); }
// Сложение света: в прямом режиме яркость сразу в экранных единицах.
vec4 finishAdd(vec3 c){ return vec4(uDirect > .5 ? pow(1. - exp(-max(c, 0.) * 1.15), vec3(1. / 1.55)) * .8 : c, 1.); }

// Студийный свет для отражений: мягкий верх, холодная и тёплая полосы. Дешевле, чем карта окружения.
vec3 studio(vec3 r, float rough){
  r = vec3(-r.x * uYaw.y + r.z * uYaw.x, r.y, -(r.x * uYaw.x + r.z * uYaw.y));
  float w = mix(.05, .75, rough);
  vec3 c = vec3(.010, .010, .016);
  c += vec3(.62, .66, .80) * smoothstep(.62 - w, .62 + w, r.y) * smoothstep(-.9 - w, .1 + w, -r.z * .4 + r.x * .25 + .1) * .55;
  float a = dot(r, normalize(vec3(-.78, .34, .52)));
  c += vec3(.55, .42, 1.) * smoothstep(.90 - w * .9, .95 + w * .5, a) * mix(1.6, .5, rough);
  float b = dot(r, normalize(vec3(.86, .22, -.30)));
  c += vec3(.72, .95, .38) * smoothstep(.91 - w * .9, .96 + w * .5, b) * mix(1.1, .35, rough);
  float d = abs(r.y - .16);
  c += vec3(.30, .33, .45) * smoothstep(.045 + w * .5, 0., d) * .5 * (1. - rough);
  return c;
}
`
