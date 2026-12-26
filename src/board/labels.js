import { CanvasTexture, BufferAttribute, BufferGeometry, Color, LinearFilter, LinearMipmapLinearFilter, Mesh } from 'three'
import { decalMaterial } from './materials.js'

// Все надписи сцены рисуются в одну картинку и ложатся на детали одним вызовом на район.
const FONT = '"Unbounded Variable", "Greek Display", system-ui, sans-serif'

const W = 2048, H = 2048

export class Labels {
  constructor(U, aniso) {
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H
    this.x = this.c.getContext('2d')
    this.x.fillStyle = '#000'; this.x.fillRect(0, 0, W, H)
    this.tex = new CanvasTexture(this.c)
    this.tex.minFilter = LinearMipmapLinearFilter; this.tex.magFilter = LinearFilter; this.tex.anisotropy = aniso
    this.mat = decalMaterial(U, this.tex)
    this.row = [2, 2, 0]
    this.cache = new Map()
  }

  // Кладёт текст в картинку, возвращает место и пропорции.
  text(str, { weight = 600, size = 64, mono = false } = {}) {
    const key = str + weight + size + mono
    if (this.cache.has(key)) return this.cache.get(key)
    const x = this.x
    x.font = `${weight} ${size}px ${mono ? 'ui-monospace, Menlo, Consolas, monospace' : FONT}`
    const w = Math.ceil(x.measureText(str).width) + 8, h = Math.ceil(size * 1.3)
    return this.put(key, w, h, () => { x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(str, 4, h / 2 + size * 0.04) })
  }

  draw(key, w, h, fn) { return this.cache.get(key) || this.put(key, w, h, () => fn(this.x, w, h)) }

  put(key, w, h, fn) {
    let [cx, cy, rh] = this.row
    if (cx + w > W - 2) { cx = 2; cy += rh + 4; rh = 0 }
    this.x.save(); this.x.translate(cx, cy); this.x.beginPath(); this.x.rect(0, 0, w, h); this.x.clip()
    fn()
    this.x.restore()
    if (cy + h > H) console.warn('Надписи не помещаются в картинку:', key)
    this.row = [cx + w + 4, cy, Math.max(rh, h)]
    this.tex.needsUpdate = true
    const r = { u0: cx / W, u1: (cx + w) / W, v0: 1 - (cy + h) / H, v1: 1 - cy / H, k: w / h }
    this.cache.set(key, r)
    return r
  }

  // Набор наклеек: [{ r, h, at: [x, y, z], ax: ось вправо, ay: ось вверх, ink, a }]
  mesh(list) {
    const p = [], uv = [], ink = [], ix = []
    for (const { r, h, w = h * r.k, at, ax, ay, ink: c = '#f2f0ea', a = 0.5, align = 0.5 } of list) {
      const col = new Color(c), b = p.length / 3
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        for (let i = 0; i < 3; i++) p.push(at[i] + ax[i] * (s - align) * w + ay[i] * (t - 0.5) * h)
        uv.push(s ? r.u1 : r.u0, t ? r.v1 : r.v0); ink.push(col.r, col.g, col.b, a)
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.setAttribute('aInk', new BufferAttribute(new Float32Array(ink), 4))
    g.setIndex(ix)
    const m = new Mesh(g, this.mat)
    m.renderOrder = 4
    return m
  }
}
