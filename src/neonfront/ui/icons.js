// Силуэты оружия: рисуются из тех же моделей, что и в бою, обычным 2D-холстом.
import { GUNS } from '../gfx/guns.js'

function draw(id, w, h) {
  const G = GUNS[id], P = [], add = (g) => { const p = g.attributes.position.array, n = g.attributes.normal.array, m = g.attributes.aM ? g.attributes.aM.array : null, mi = g.attributes.aM ? g.attributes.aM.itemSize : 4; for (let i = 0; i < p.length; i += 9) { const nx = n[i]; if (nx < -0.05) continue; P.push([(p[i] + p[i + 3] + p[i + 6]) / 3, -p[i + 2], p[i + 1], -p[i + 5], p[i + 4], -p[i + 8], p[i + 7], nx, n[i + 1], m ? m[(i / 3) * mi] : 0]) } }
  add(G.geo); if (G.spinGeo) add(G.spinGeo)
  if (G.melee) for (const t of P) for (let k = 1; k < 7; k += 2) { const a = t[k]; t[k] = t[k + 1]; t[k + 1] = -a }
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const t of P) for (let k = 1; k < 7; k += 2) { x0 = Math.min(x0, t[k]); x1 = Math.max(x1, t[k]); y0 = Math.min(y0, t[k + 1]); y1 = Math.max(y1, t[k + 1]) }
  P.sort((a, b) => a[0] - b[0])
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), s = Math.min((w - 8) / (x1 - x0), (h - 8) / (y1 - y0)), ox = w / 2 - ((x0 + x1) / 2) * s, oy = h / 2 + ((y0 + y1) / 2) * s
  x.lineWidth = 0.7; for (const t of P) { const l = Math.min(1, 0.3 + 0.42 * t[7] + 0.42 * t[8]), e = t[9] > 0.5; x.fillStyle = x.strokeStyle = e ? '#c6ff3d' : `rgb(${(246 * l) | 0},${(243 * l) | 0},${(234 * l) | 0})`; x.beginPath(); x.moveTo(ox + t[1] * s, oy - t[2] * s); x.lineTo(ox + t[3] * s, oy - t[4] * s); x.lineTo(ox + t[5] * s, oy - t[6] * s); x.closePath(); x.fill(); x.stroke() }
  return c.toDataURL()
}
export const ICON_IDS = Object.keys(GUNS).filter((k) => GUNS[k].geo && !k.startsWith('g_') && !k.startsWith('att_') && !['rocket', 'boltp', 'cyclone_b'].includes(k))
export function makeIcon(id) { return id.startsWith('n_') ? draw(id, 72, 88) : draw(id, 260, 104) }
