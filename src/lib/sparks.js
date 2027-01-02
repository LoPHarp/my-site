// Искры на холсте. Всё считается от времени, ничего не накапливается: одна и та же секунда всегда выглядит одинаково.
const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 24634.6345; return v - Math.floor(v) }

export function createSparks(canvas, { light }) {
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(window.devicePixelRatio || 1, light ? 1.5 : 1.25)
  const dots = new Map()
  // Светящаяся точка рисуется один раз и потом только копируется: это намного дешевле теней.
  const dot = (color) => {
    if (!dots.has(color)) {
      const c = document.createElement('canvas')
      c.width = c.height = 64
      const x = c.getContext('2d')
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#fff'); g.addColorStop(0.2, color); g.addColorStop(1, 'transparent')
      x.fillStyle = g
      x.fillRect(0, 0, 64, 64)
      dots.set(color, c)
    }
    return dots.get(color)
  }
  // Символы кода тоже рисуются по одному разу.
  const SIGNS = ['0', '1', '{', '}', '<', '>', '/', '=', ';', '(', ')', '#', '$', '&']
  const glyphs = new Map()
  const glyph = (color, n) => {
    const sign = SIGNS[Math.abs(n) % SIGNS.length]
    const key = color + sign
    if (!glyphs.has(key)) {
      const c = document.createElement('canvas')
      c.width = c.height = 48
      const x = c.getContext('2d')
      x.font = '700 36px ui-monospace, Menlo, Consolas, monospace'
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillStyle = color
      x.shadowColor = color
      x.shadowBlur = 9
      x.fillText(sign, 24, 26)
      glyphs.set(key, c)
    }
    return glyphs.get(key)
  }
  return {
    resize(w, h) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) },
    clear(view) {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(view.s * dpr, 0, 0, view.s * dpr, view.x * dpr, view.y * dpr)
      ctx.globalCompositeOperation = 'lighter'
    },
    burst(age, x, y, { count, speed, life, colors }) {
      if (age <= 0 || age >= life) return
      for (let i = 0; i < count; i++) {
        const mine = life * (0.45 + rnd(i, 1) * 0.55)
        if (age >= mine) continue
        const a = rnd(i, 2) * Math.PI * 2
        const far = speed * (0.15 + rnd(i, 3)) * (1 - Math.exp(-age * 2.6)) / 1.6
        const left = 1 - age / mine
        const size = (6 + rnd(i, 4) * 20) * (0.4 + left)
        ctx.globalAlpha = left
        ctx.drawImage(dot(colors[i % colors.length]), x + Math.cos(a) * far - size / 2, y + Math.sin(a) * far + 90 * age * age - size / 2, size, size)
      }
      ctx.globalAlpha = 1
    },
    // Струя кода из точки в блок: символы летят по дуге и рассыпаются по месту будущего текста.
    codeStream(age, from, to, color, { count, fly, spread }) {
      if (age <= 0 || age >= fly + 0.75) return
      for (let i = 0; i < count; i++) {
        const v = (age - rnd(i, 11) * 0.5) / fly
        if (v <= 0 || v >= 1.25) continue
        const k = Math.min(1, v)
        const e = k * k * (3 - 2 * k)
        const tx = to.x + (rnd(i, 12) - 0.5) * spread.x
        const ty = to.y + (rnd(i, 13) - 0.5) * spread.y
        const bx = (from.x + tx) / 2 + (rnd(i, 14) - 0.5) * 90
        const by = Math.min(from.y, ty) - 150 - rnd(i, 15) * 70
        const size = 20 + rnd(i, 16) * 16
        ctx.globalAlpha = v > 1 ? 1 - (v - 1) * 4 : Math.min(1, v * 6)
        ctx.drawImage(glyph(color, i + Math.floor(age * 12)), (1 - e) ** 2 * from.x + 2 * (1 - e) * e * bx + e * e * tx - size / 2, (1 - e) ** 2 * from.y + 2 * (1 - e) * e * by + e * e * ty - size / 2, size, size)
      }
      ctx.globalAlpha = 1
    },
    // Кольца вокруг значка: «отсюда».
    pulse(age, x, y, color) {
      if (age <= 0 || age >= 1) return
      ctx.strokeStyle = color
      for (let i = 0; i < 2; i++) {
        const k = age * 1.4 - i * 0.3
        if (k <= 0 || k >= 1) continue
        ctx.globalAlpha = 1 - k
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.arc(x, y, 14 + k * 42, 0, Math.PI * 2)
        ctx.stroke()
      }
      const size = 70 * Math.sin(age * Math.PI)
      ctx.globalAlpha = 0.9
      ctx.drawImage(dot(color), x - size / 2, y - size / 2, size, size)
      ctx.globalAlpha = 1
    },
    stream(time, from, to, color, count) {
      const img = dot(color)
      for (let i = 0; i < count; i++) {
        const k = (time * (0.35 + rnd(i, 5) * 0.4) + rnd(i, 6)) % 1
        const size = 8 + rnd(i, 7) * 14
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85
        ctx.drawImage(img, from.x + (to.x - from.x) * k - size / 2, from.y + (to.y - from.y) * k + (rnd(i, 8) - 0.5) * 260 * (1 - Math.abs(2 * k - 1) * 0.3) - size / 2, size, size)
      }
      ctx.globalAlpha = 1
    },
  }
}
