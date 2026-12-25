// Готовые модели (CC0: Quaternius, Toon Shooter Kit). Данные делает tools/models.mjs.
/* global atob */
import { MODELS, SOLDIER } from './models.data.js'

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
const cache = {}

// размеры и части модели в метрах: центр по x и z, низ на нуле
export function model(name) {
  if (cache[name]) return cache[name]
  const d = MODELS[name], [w, , l] = d.size
  const parts = d.parts.map((p) => {
    const q = new Int16Array(bytes(p.p)), pos = new Float32Array(q.length)
    for (let i = 0; i < q.length; i += 3) { pos[i] = q[i] * d.q - w / 2; pos[i + 1] = q[i + 1] * d.q; pos[i + 2] = q[i + 2] * d.q - l / 2 }
    return { node: p.n, mat: p.m, color: p.c, pos, idx: new Uint16Array(bytes(p.i)) }
  })
  return (cache[name] = { size: d.size, at: d.at, parts })
}

// части бойца: вершины уже в осях своих костей
export function soldierParts() {
  return SOLDIER.map((p) => ({ mat: p.m, color: p.c, pos: Float32Array.from(new Int16Array(bytes(p.p)), (v) => v / 10000), idx: new Uint16Array(bytes(p.i)), bone: new Uint8Array(bytes(p.b)) }))
}
