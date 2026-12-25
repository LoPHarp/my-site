// Поезд: ходит по путям у восточного края. Сбивает всё, что стоит на рельсах, и закрывает от пуль.
export const TRACK_X = 196
export const TRACK_Y = 1.6
export const END = 250
export const SPEED = 15
// вагоны: модель, отступ от головы, высота борта
export const CARS = [['loco', 0, 3.6], ['tender', 5.9, 2.9], ['gondola', 11.8, 3.4], ['tankcar', 17.7, 3.6], ['gondola', 23.6, 3.4]]
const LEN = 27

export function initTrain(S) {
  S.train = { wait: 35, z: END, on: false, boxes: CARS.map(([, , h]) => S.world.addBox({ x: TRACK_X, y: TRACK_Y + h / 2, z: 900, hx: 1.6, hy: h / 2, hz: 2.7, mat: 'metal' })) }
  for (const c of S.train.boxes) S.world.removeCol(c)
}

export function stepTrain(S, dt) {
  const T = S.train
  if (!T.on) {
    if ((T.wait -= dt) > 0) return
    T.on = true; T.z = END
    S.ev('train', { x: TRACK_X, y: TRACK_Y + 3, z: T.z - 30 })
    return
  }
  T.z -= SPEED * dt
  if (T.z + LEN < -END) { T.on = false; T.wait = 45; for (const c of T.boxes) S.world.removeCol(c); return }
  CARS.forEach(([, back], i) => S.world.moveBox(T.boxes[i], TRACK_X, T.z + back))
  const hit = (o, r) => Math.abs(o.x - TRACK_X) < 1.7 + r && o.z > T.z - 3 - r && o.z < T.z + LEN && o.y < TRACK_Y + 3 && o.y > TRACK_Y - 2.5
  for (const a of S.actors) if (a.alive && a.mode === 'foot' && hit(a, 0.3)) S.hurt(a, 500, null, 'train', false, false, a.x < TRACK_X ? -0.7 : 0.7, 0.4, -1, 7)
  for (const v of S.veh.list) if (v.alive && hit(v, v.d.hx)) S.veh.destroy(v, null)
}
