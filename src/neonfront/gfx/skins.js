// Раскраски бойца и оружия. id уходит в шейдер (0 и 1: без раскраски), sw: два цвета для кнопки.
export const SKINS = [
  { id: 0, key: 'std', sw: ['#4a5238', '#2b2e33'] },
  { id: 2, key: 'desert', sw: ['#b08d55', '#6d5332'] },
  { id: 3, key: 'forest', sw: ['#3f5a2a', '#1d2b17'] },
  { id: 4, key: 'arctic', sw: ['#e8eef4', '#8d9bab'] },
  { id: 5, key: 'shadow', sw: ['#16161c', '#050507'] },
  { id: 6, key: 'gold', sw: ['#ffd66b', '#a8761a'] },
  { id: 7, key: 'neon', sw: ['#0d1626', '#19c8ff'] },
  { id: 8, key: 'tiger', sw: ['#e0751c', '#140d08'] },
  { id: 9, key: 'carbon', sw: ['#3a404c', '#12141a'] },
  { id: 10, key: 'lava', sw: ['#4a0d0d', '#ff6a12'] },
]
export const skinOk = (id) => (SKINS.some((s) => s.id === id) ? id : 0)

// Фрагмент шейдера. d: яркость исходной детали, чтобы накладки и швы читались поверх раскраски.
export const SKIN_GLSL = /* glsl */`
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void reskin(float id, vec3 p, inout vec3 a, inout float mt, inout float em){
  float d = clamp(sqrt(dot(a, vec3(.333))) / .09, .45, 1.9);
  if (id < 2.5) a = mix(vec3(.17,.11,.05), vec3(.075,.046,.022), step(.52, vn(p * 11.))) * d;
  else if (id < 3.5) a = mix(mix(vec3(.04,.07,.022), vec3(.012,.022,.01), step(.5, vn(p * 9.))), vec3(.08,.05,.022), step(.62, vn(p * 14. + 7.))) * d;
  else if (id < 4.5) a = mix(vec3(.46,.5,.55), vec3(.13,.16,.2), step(.56, vn(p * 10.))) * d;
  else if (id < 5.5) { a = vec3(.004,.004,.006) * d; mt = .8; }
  else if (id < 6.5) { a = vec3(.6,.35,.05) * d; mt = .95; em += .014; }
  else if (id < 7.5) { float l = step(.86, fract(p.y * 13. + p.x * 5.)); a = vec3(.006,.008,.016) * d + l * vec3(0.,.3,.5); em += l * .6; mt = .4; }
  else if (id < 8.5) a = mix(vec3(.36,.105,.006), vec3(.006,.004,.003), step(.55, fract(p.z * 7. + p.y * 5. + vn(p * 8.) * 1.7))) * d;
  else if (id < 9.5) { vec3 q = floor(p * 60.); a = mix(vec3(.006,.007,.01), vec3(.04,.046,.058), mod(q.x + q.y + q.z, 2.)) * d; mt = .65; }
  else { float l = 1. - smoothstep(.015, .06, abs(vn(p * 13.) - .5)); a = vec3(.04,.004,.004) * d + l * vec3(.7,.14,0.); em += l * .55; }
}
`
