// Птицы: сидят стайками в полях и взлетают от выстрелов и взрывов. Только картинка, на бой не влияют.
import * as THREE from 'three'
import { Geo } from '../gfx/geo.js'
import { material } from '../gfx/shaders.js'
import { WATER } from '../sim/world.js'

const N = 7
const m = new THREE.Matrix4(), w = new THREE.Matrix4(), r = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1)
const body = (g) => {
  g.box(0.17, 0.16, 0.36, { y: 0.1, c: [0.62, 0.64, 0.68] })
  g.box(0.11, 0.11, 0.13, { y: 0.2, z: -0.2, c: [0.5, 0.52, 0.58] })
  g.box(0.12, 0.04, 0.2, { y: 0.1, z: 0.25, c: [0.14, 0.15, 0.18] })
}
const wing = (g) => { g.box(0.3, 0.025, 0.2, { x: 0.15, c: [0.55, 0.57, 0.62] }); g.box(0.24, 0.02, 0.13, { x: 0.42, z: 0.02, c: [0.12, 0.13, 0.16] }) }

export class Birds {
  constructor(scene, world, q2) {
    const mat = material(), add = (fn, c) => {
      const g = new Geo(); fn(g); const geo = g.build()
      geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 === 3 ? 3 : 1)), 4))
      const mesh = new THREE.InstancedMesh(geo, mat, c); mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return mesh
    }
    this.world = world
    this.flocks = []
    let seed = 41
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const want = q2.level ? 18 : 9
    for (let i = 0; i < 400 && this.flocks.length < want; i++) {
      const x = (rnd() - 0.5) * 380, z = (rnd() - 0.5) * 380
      if (world.height(x, z) < WATER + 0.6) continue
      const birds = Array.from({ length: N }, () => ({ hx: x + (rnd() - 0.5) * 5, hz: z + (rnd() - 0.5) * 5, ph: rnd() * 6.3, k: 0.8 + rnd() * 0.45, x: 0, y: 0, z: 0, yaw: rnd() * 6.3 }))
      const f = { x, z, t: -1, birds }
      this.perch(f); this.flocks.push(f)
    }
    this.body = add(body, this.flocks.length * N); this.wing = add(wing, this.flocks.length * N * 2)
  }
  perch(f) { f.t = -1; for (const b of f.birds) { b.x = b.hx; b.z = b.hz; b.y = this.world.height(b.x, b.z) } }
  // шум в точке: все стаи рядом встают на крыло и уходят прочь
  scare(x, z, rad) {
    for (const f of this.flocks) {
      if (f.t >= 0 || (f.x - x) ** 2 + (f.z - z) ** 2 > rad * rad) continue
      f.t = 0
      const away = Math.atan2(f.x - x, f.z - z)
      for (const b of f.birds) { const a = away + (b.k - 1) * 2.2; b.vx = Math.sin(a) * 8 * b.k; b.vz = Math.cos(a) * 8 * b.k; b.vy = 4 + 2.5 * b.k; b.yaw = Math.atan2(-b.vx, -b.vz) }
    }
  }
  update(dt, t, cam, far) {
    let n = 0, k = 0
    for (const f of this.flocks) {
      if (f.t >= 0) {
        f.t += dt
        if (f.t > 45) this.perch(f)
        else if (f.t > 11) continue
      }
      if ((f.x - cam.x) ** 2 + (f.z - cam.z) ** 2 > far * far) continue
      const fly = f.t >= 0
      for (const b of f.birds) {
        if (fly) { b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy = Math.max(0.6, b.vy - 1.2 * dt) }
        const peck = fly ? 0 : Math.max(0, Math.sin(t * 2.3 * b.k + b.ph)) ** 6
        e.set(fly ? 0.25 : -peck * 0.7, b.yaw, 0); q.setFromEuler(e)
        m.compose(p.set(b.x, b.y, b.z), q, s.setScalar(1.15))
        this.body.setMatrixAt(n++, m)
        const flap = fly ? Math.sin(t * 17 * b.k + b.ph) * 0.95 : -1.25
        for (const side of [0, Math.PI]) {
          r.makeRotationY(side); w.copy(m).multiply(r.setPosition(side ? -0.08 : 0.08, 0.13, 0))
          this.wing.setMatrixAt(k++, w.multiply(r.makeRotationZ(flap)))
        }
      }
    }
    this.body.count = n; this.wing.count = k
    this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true
  }
}
