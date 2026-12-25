// Четыре уровня графики. 0: слабый телефон, 3: мощный компьютер.
export const LEVELS = [
  { level: 0, name: 'lite', dpr: 1, post: false, aa: false, msaa: 0, bloom: 0, shNear: 0, shFar: 1024, grass: 3000, grassR: 20, far: 1500, parts: 260, decals: 40, debris: 50, view: 170, perTeam: 8, density: 0.45, marks: 512, seg: 0 },
  { level: 1, name: 'low', dpr: 1.25, post: true, aa: false, msaa: 0, bloom: 4, shNear: 1024, shFar: 1024, grass: 13000, grassR: 26, far: 5000, parts: 500, decals: 80, debris: 90, view: 260, perTeam: 10, density: 0.7, marks: 1024, seg: 1 },
  { level: 2, name: 'mid', dpr: 1.5, post: true, aa: true, msaa: 4, bloom: 5, shNear: 2048, shFar: 2048, grass: 34000, grassR: 34, far: 12000, parts: 900, decals: 160, debris: 160, view: 380, perTeam: 12, density: 1, marks: 1024, seg: 1 },
  { level: 3, name: 'high', dpr: 2, post: true, aa: true, msaa: 4, bloom: 6, shNear: 3072, shFar: 2048, grass: 60000, grassR: 42, far: 20000, parts: 1400, decals: 240, debris: 220, view: 480, perTeam: 14, density: 1, marks: 1024, seg: 1 },
]
export function detect() {
  const ua = navigator.userAgent, touch = matchMedia('(pointer: coarse)').matches, mobile = touch && /Android|iPhone|iPad|Mobile/i.test(ua) || /iPhone|iPad/.test(ua)
  let gpu = ''
  try { const c = document.createElement('canvas').getContext('webgl2'), e = c && c.getExtension('WEBGL_debug_renderer_info'); gpu = c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : 'none'; c && c.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* нет данных о видеокарте */ }
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4
  let l
  if (gpu === 'none') l = -1
  else if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) l = 0
  else if (mobile) {
    l = 1
    const a = gpu.match(/Adreno.*?(\d{3})/i)
    if (a && (+a[1] < 640 || (+a[1] >= 700 && +a[1] < 720))) l = 0
    if (/Mali-(T|G3|G5[0-7])|PowerVR|Adreno.*[345]\d\d/i.test(gpu) || cores < 8 || mem <= 4 && !/Apple/.test(gpu)) l = 0
    if (/Apple/.test(gpu)) l = 1
    if (/Adreno.*(74|75|8[3-9])\d|Immortalis/i.test(gpu)) l = 2
  } else {
    l = 2
    if (/RTX|RX [5-9]\d{3}|RX 9|GTX 1[06][678]0|GTX 1080|Apple M[1-9]|Arc/i.test(gpu)) l = 3
    if (/Intel.*(HD|UHD)|GT [1-9]|GeForce (MX|9\d\dM|8\d\d)|Vega [0-9]\b|Radeon\(TM\) Graphics/i.test(gpu) || cores <= 4) l = 1
  }
  return { level: l, mobile: !!mobile, touch, gpu }
}
// Следит за частотой кадров и подстраивает разрешение
export class Governor {
  constructor(max, min = 0.5) { this.max = max; this.top = max; this.up = false; this.scale = 1; this.min = min; this.acc = 0; this.n = 0; this.slow = 0; this.cool = 2.5; this.fps = 60 }
  tick(dt) {
    if (dt > 0.25) return false
    this.acc += dt; this.n++
    if (this.acc < 0.8) return false
    const fps = this.fps = this.n / this.acc; this.acc = this.n = 0
    this.cool -= 0.8
    if (this.cool > 0) return false
    if (fps < 42 && this.scale > this.min) { this.scale = Math.max(this.min, this.scale * (fps < 26 ? 0.75 : 0.88)); if (this.up) this.top = this.scale; this.up = false; this.cool = 1.6; return true }
    if (fps < 24 && this.scale <= this.min) this.slow++
    // подняли и сразу стало медленно: выше этого больше не лезем, иначе картинка скачет туда-сюда
    if (fps > 57 && this.scale < this.top) { this.scale = Math.min(this.top, this.scale * 1.07); this.up = true; this.cool = 6; return true }
    return false
  }
}
