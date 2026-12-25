// Подбор нагрузки: сначала по видеокарте, дальше по настоящей скорости кадров.
export const TIERS = {
  low: { name: 'low', lite: true, dpr: 1, px: 0.55e6, post: false, dof: false, mirror: false, samples: 0, city: 0, dust: 90, traffic: 0 },
  lite: { name: 'lite', lite: true, dpr: 1.5, px: 1.0e6, post: false, dof: false, mirror: false, samples: 0, city: 0, dust: 180, traffic: 8 },
  mid: { name: 'mid', lite: false, dpr: 1.25, px: 1.4e6, post: true, dof: false, mirror: false, samples: 2, city: 0.6, dust: 420, traffic: 14 },
  high: { name: 'high', lite: false, dpr: 2, px: 3.4e6, post: true, dof: true, mirror: true, samples: 4, city: 1, dust: 900, traffic: 22 },
}
export const ORDER = ['low', 'lite', 'mid', 'high']

export function gpuName(gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info')
  return String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '')
}

export function guess(gl) {
  const gpu = gpuName(gl)
  const coarse = matchMedia('(pointer: coarse)').matches
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low'
  if (coarse) {
    // Свежие телефоны тянут свечение, старые (Mi A3: Adreno 610) сразу получают лёгкую версию.
    const adreno = /adreno\D*(\d{3})/i.exec(gpu)
    if (adreno) return +adreno[1] >= 730 ? 'mid' : 'lite'
    if (/apple/i.test(gpu)) return 'mid'
    if (/mali-g7(1[0-9]|[89])|immortalis|xclipse/i.test(gpu)) return 'mid'
    return 'lite'
  }
  if (mem <= 4 || cores <= 2) return 'lite'
  // Всё лучшее включаем только на отдельной видеокарте: встроенную (ноутбук) оно грузит до предела.
  return /nvidia|geforce|quadro|rtx|radeon (\(tm\) )?(rx|pro)|arc(\(tm\))? a\d|apple m\d/i.test(gpu) ? 'high' : 'mid'
}

// Следит за временем кадра и просит снизить нагрузку, если телефон или компьютер стабильно не успевает.
export class Governor {
  constructor(onDrop, onCap) { this.onDrop = onDrop; this.onCap = onCap; this.off = false; this.before = 0; this.reset() }
  // Первые кадры после старта и смены качества не считаем: в них дособираются шейдеры.
  reset(wait = 0.8) { this.wait = wait; this.skip = 4; this.n = 0; this.sum = 0; this.bad = 0; this.long = 0 }
  tick(dt) {
    if (this.off) return
    // Один длинный кадр значит, что вкладка спала; несколько подряд значат, что устройство не тянет.
    if (dt > 0.25) { if (++this.long < 4) return } else this.long = 0
    if (this.skip > 0) { this.skip--; this.wait -= dt; return }
    if (this.wait > 0) { this.wait -= dt; return }
    this.sum += Math.min(dt, 1); this.n++
    if (this.n < 24 && this.sum < 0.9) return
    const ms = (this.sum / this.n) * 1000
    this.n = 0; this.sum = 0; this.ms = ms
    // Снизили нагрузку, а время кадра то же и ровно 30 кадров в секунду: это экономия батареи, а не слабая видеокарта.
    if (this.before && ms > this.before * 0.93 && ms > 31.5 && ms < 35.5) { this.off = true; this.onCap(); return }
    this.bad = ms > 23 ? this.bad + (ms > 60 ? 3 : ms > 36 ? 2 : 1) : Math.max(0, this.bad - 1)
    if (this.bad >= 3) { this.before = ms; this.onDrop(ms); this.reset() }
  }
}
