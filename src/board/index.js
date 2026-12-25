import { BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, LinearSRGBColorSpace, Mesh, PerspectiveCamera, PlaneGeometry, Points, Raycaster, Scene, Shape, ShapeGeometry, DoubleSide, Vector2, Vector3, WebGLRenderer } from 'three'
import { makeUniforms } from './uniforms.js'
import { BOARD, DISTRICTS, INTRO, LIME, SLOT, flight, sample } from './layout.js'
import { Occupancy, bakeGround, buildCity, reserve } from './city.js'
import { buildTraces } from './traces.js'
import { buildCore, buildSlot, solid } from './core.js'
import { buildDistricts } from './districts.js'
import { Labels } from './labels.js'
import { buildStrikes, buildTraffic } from './life.js'
import { Kit, M } from './kit.js'
import { dustMaterial, groundMaterial, haloMaterial, hullMaterial } from './materials.js'
import { BG_SCREEN, Mirror, Post } from './post.js'
import { Governor, ORDER, TIERS, gpuName, guess } from './quality.js'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const nextFrame = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0) })

// Один и тот же город при каждой загрузке.
function random(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// Создаёт сцену на готовом <canvas>. Страница только сообщает прогресс прокрутки и слушает события.
export async function createBoard(canvas, { quality: forced, slotText = 'YOUR PROJECT', onProgress = () => {}, onHover = () => {}, onQuality = () => {}, onLost = () => {}, manual = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: manual })
  const gl = renderer.getContext()
  renderer.autoClear = false
  // Перевод в экранные цвета делают свои шейдеры, поэтому программы одинаковы для всех режимов и не собираются заново.
  renderer.outputColorSpace = LinearSRGBColorSpace
  const gpu = gpuName(gl)
  let q = { ...TIERS[forced || guess(gl)] }
  if (q.post && !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) q = { ...TIERS.lite }

  const U = makeUniforms()
  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, 0.5, 420)
  const rnd = random(20261224)
  const aniso = Math.min(q.lite ? 4 : 12, renderer.capabilities.getMaxAnisotropy())
  const trash = []
  let ground = null
  const mirror = new Mirror()

  // Сборка по частям, чтобы страница не замирала.
  const occ = new Occupancy(BOARD.w, BOARD.d)
  reserve(occ)
  const labels = new Labels(U, aniso)
  const { mesh: traces, vias } = buildTraces(U, rnd, occ)
  scene.add(traces)
  onProgress(0.1); await nextFrame()
  const city = buildCity(U, rnd, occ, scene)
  onProgress(0.25); await nextFrame()
  const baked = bakeGround(city.shadows, aniso)
  buildGround()
  buildVias()
  onProgress(0.35); await nextFrame()
  const core = buildCore({ U, labels, quality: q })
  scene.add(core.group)
  const slot = buildSlot({ U, labels, quality: q, text: slotText })
  scene.add(slot.group)
  onProgress(0.45); await nextFrame()
  const districts = []
  for (const B of buildDistricts({ U, labels, quality: q, rnd, trash })) { scene.add(B.g); districts.push(B); onProgress(0.45 + districts.length * 0.06); await nextFrame() }
  const dust = buildDust(); scene.add(dust)
  const halos = buildHalos(); scene.add(halos)
  const traffic = buildTraffic(U, random(77), TIERS.high.traffic), strikes = buildStrikes(U, TIERS.high.sparks)
  scene.add(traffic, ...strikes.meshes)

  function buildGround() {
    const s = new Shape(), { w, d, r } = BOARD, X = w / 2, Z = d / 2
    s.moveTo(-X + r, -Z); s.lineTo(X - r, -Z); s.quadraticCurveTo(X, -Z, X, -Z + r); s.lineTo(X, Z - r); s.quadraticCurveTo(X, Z, X - r, Z); s.lineTo(-X + r, Z); s.quadraticCurveTo(-X, Z, -X, Z - r); s.lineTo(-X, -Z + r); s.quadraticCurveTo(-X, -Z, -X + r, -Z)
    const mat = groundMaterial(U, { light: baked.light, ao: baked.ao, reflect: mirror })
    mat.uniforms.uSize.value.set(BOARD.w, BOARD.d, 0, 0)
    // Верх с закруглёнными углами.
    const top = new Mesh(new ShapeGeometry(s, 8), mat); mat.side = DoubleSide; top.rotation.x = Math.PI / 2
    scene.add(top)
    ground = top
    // Торец платы, золотой разъём, крепёж.
    const k = new Kit(), side = { c: '#12201b', metal: 0, rough: 0.5 }
    const pts = s.getPoints(8).map((p) => [p.x, p.y]); pts.pop()
    const n = pts.length
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], o = [b[1] - a[1], 0, -(b[0] - a[0])]
      for (const [y0, y1, m] of [[-0.05, -0.02, M.neonDim], [-0.55, -0.05, side], [-0.62, -0.55, M.copper], [-1.1, -0.62, side], [-1.17, -1.1, M.copper], [-1.6, -1.17, side]]) k.poly([[a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]], m, o)
    }
    k.box(w * 0.5, 1.2, 5, { c: '#0b1512', rough: 0.5 }, { y: -1.4, z: Z + 2.4, x: -w * 0.08, bevel: 0.1, open: false })
    for (let i = 0; i < 46; i++) k.box(1.1, 0.05, 4.4, M.gold, { x: -w * 0.08 - w * 0.25 + 1.4 + i * 1.57, y: -0.2, z: Z + 2.4, bevel: 0 })
    for (const sx of [1, -1]) for (const sz of [1, -1]) { k.ring(1.7, 3, 0.1, 36, M.gold, { x: sx * (X - 6), z: sz * (Z - 6), y: 0.02 }); k.cyl(1.75, 0.5, 6, M.steel, { x: sx * (X - 6), z: sz * (Z - 6), y: 0.05, bevel: 0.12, smooth: false }); k.cyl(1.0, 0.03, 24, M.epoxy, { x: sx * (X - 6), z: sz * (Z - 6), y: 0.55 }) }
    const rim = solid(k, hullMaterial(U, { tint: LIME })); rim.layers.set(0); scene.add(rim)
  }

  function buildVias() {
    const k = new Kit(); k.ring(0.13, 0.27, 0.03, 10, M.gold, { bevel: 0 })
    const src = k.build(), g = new InstancedBufferGeometry()
    for (const a in src.attributes) g.setAttribute(a, src.attributes[a])
    const pos = new Float32Array(vias.length * 3); vias.forEach((v, i) => pos.set([v[0], 0.015, v[1]], i * 3))
    g.setAttribute('iA', new InstancedBufferAttribute(pos, 3)); g.instanceCount = vias.length
    const m = new Mesh(g, hullMaterial(U, { tint: LIME, animate: 'attribute vec3 iA; void animate(inout vec3 p, inout vec3 n, inout vec4 t, inout float w){ p += iA; }' }))
    m.frustumCulled = false; scene.add(m)
  }

  function buildDust() {
    const n = TIERS.high.dust, p = new Float32Array(n * 3), s = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { p.set([(rnd() - 0.5) * BOARD.w, rnd() * 34, (rnd() - 0.5) * BOARD.d * 1.2], i * 3); s.set([rnd(), rnd(), rnd(), rnd() ** 3], i * 4) }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('aSeed', new BufferAttribute(s, 4))
    const m = new Points(g, dustMaterial(U)); m.frustumCulled = false; m.renderOrder = 10
    return m
  }

  function buildHalos() {
    const list = [[0, 3, 0, 15, LIME, 0.34], [0, 2.4, 0, 6, '#f2ffc8', 0.4]]
    for (const d of DISTRICTS) list.push([d.pos[0], 5, d.pos[1], 15, d.color, 0.09])
    const g = new InstancedBufferGeometry(), src = new PlaneGeometry(2, 2)
    g.setAttribute('position', src.attributes.position); g.setIndex(src.index)
    const a = [], b = []; list.forEach(([x, y, z, r, c, k]) => { const q2 = new Color(c); a.push(x, y, z, r); b.push(q2.r, q2.g, q2.b, k) })
    g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iInk', new InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = list.length
    const m = new Mesh(g, haloMaterial(U)); m.frustumCulled = false; m.renderOrder = 11
    return m
  }

  // ------------------------------------------------------------ размеры, качество
  let post = null, W = 1, H = 1, dprScale = 1, tall = false, keys = flight(false)
  const setQuality = (name) => {
    q = { ...TIERS[name] }
    if (post) { post.dispose(); post = null }
    if (q.post) post = new Post(renderer, { samples: q.samples, dof: q.dof, levels: q.dof ? 6 : 5 })
    U.uDirect.value = q.post ? 0 : 1
    ground.material.uniforms.uRefl.value = q.mirror ? 1 : 0
    city.meshes.forEach((m) => { const { full, lite } = m.userData; m.count = q.city >= 1 ? full : Math.round(lite + (full - lite) * q.city) })
    dust.geometry.setDrawRange(0, q.dust)
    traffic.geometry.instanceCount = q.traffic; traffic.visible = q.traffic > 0
    strikes.count = q.sparks
    resize()
    onQuality(q.name, gpu)
  }
  const first = q.name
  const gov = new Governor((ms) => {
    // Совсем медленно: сразу самый лёгкий вариант. Иначе по шагу: чуть меньше точек, потом следующий уровень.
    const i = ORDER.indexOf(q.name)
    if (ms > 90 && i > 0) { dprScale = 1; setQuality(ORDER[0]); return }
    if (dprScale > 0.8 && !q.post) { dprScale = 0.78; resize(); return }
    if (i > 0) { dprScale = 1; setQuality(ORDER[i - 1]) } else if (dprScale > 0.62) { dprScale -= 0.12; resize() } else gov.off = true
  }, () => { dprScale = 1; setQuality(first) })

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight
    const dpr = Math.min(q.dpr, devicePixelRatio || 1, Math.sqrt(q.px / (W * H))) * dprScale
    renderer.setPixelRatio(1)
    const w = Math.max(2, Math.round(W * dpr)), h = Math.max(2, Math.round(H * dpr))
    renderer.setSize(w, h, false)
    U.uRes.value.set(w, h)
    if (post) post.size(w, h)
    if (q.mirror) mirror.size(w, h)
    camera.aspect = W / H
    tall = camera.aspect < 0.85
    keys = flight(tall)
  }

  // ------------------------------------------------------------ камера
  const LAST = DISTRICTS.length + 1
  const state = { goal: 0, u: 0, vel: 0, intro: 0, introOn: false, mx: 0, my: 0, sx: 0, sy: 0, hover: null, take: false, time: 0, roll: 0, shiftX: 0, shiftY: 0, pointer: false }
  const pos = new Vector3(), tgt = new Vector3(), a3 = [0, 0, 0], b3 = [0, 0, 0], right = new Vector3(), up = new Vector3(), dir = new Vector3(), prevPos = new Vector3()

  // На остановке камера почти стоит, между остановками летит.
  const dwell = (u) => {
    const i = Math.min(LAST - 1, Math.floor(u)), f = u - i
    const hold = 0.2, x = clamp((f - hold) / (1 - hold * 2))
    return i + smoother(x) * 0.94 + f * 0.06
  }

  function placeCamera(dt) {
    const t = state.time
    // Пружина без перелёта: камера догоняет прокрутку.
    const k = 5.2
    const x = state.u - state.goal, e = Math.exp(-k * dt), tmp = (state.vel + k * x) * dt
    state.u = state.goal + (x + tmp) * e; state.vel = (state.vel - k * tmp) * e
    const u = dwell(clamp(state.u, 0, LAST))
    sample(keys, u, 'pos', a3); sample(keys, u, 'tgt', b3)
    let fov = sample(keys, u, 'fov')
    pos.set(...a3); tgt.set(...b3)
    // Общий план медленно плывёт.
    const over = clamp(1 - u * 1.6), end = clamp((u - LAST + 0.6) * 1.6)
    if (over > 0) { const a = Math.sin(t * 0.11) * 0.13 * over, c = Math.cos(a), s = Math.sin(a), x0 = pos.x, z0 = pos.z; pos.x = x0 * c - z0 * s; pos.z = x0 * s + z0 * c }
    pos.y += Math.sin(t * 0.5) * 0.18
    // Вступление: крупно процессор, потом отъезд.
    let far = 1
    if (state.intro < 1) {
      const p = far = smoother(clamp((state.intro - 0.24) / 0.76))
      const h = tall ? { pos: [10, 13, 25], tgt: [0, 2.4, 0], fov: 46 } : INTRO
      pos.set(h.pos[0] + (pos.x - h.pos[0]) * p, h.pos[1] + (pos.y - h.pos[1]) * p, h.pos[2] + (pos.z - h.pos[2]) * p)
      tgt.set(h.tgt[0] + (tgt.x - h.tgt[0]) * p, h.tgt[1] + (tgt.y - h.tgt[1]) * p, h.tgt[2] + (tgt.z - h.tgt[2]) * p)
      fov = h.fov + (fov - h.fov) * p
    }
    // Мышь слегка обводит камеру вокруг цели.
    const ease = 1 - Math.exp(-dt * 3.2)
    state.sx += (state.mx - state.sx) * ease; state.sy += (state.my - state.sy) * ease
    dir.subVectors(tgt, pos); const dist = dir.length(); dir.normalize()
    right.crossVectors(dir, camera.up.set(0, 1, 0)).normalize(); up.crossVectors(right, dir)
    pos.addScaledVector(right, state.sx * dist * 0.10).addScaledVector(up, -state.sy * dist * 0.055)
    pos.y = Math.max(pos.y, 1.6)
    // Крен в поворотах.
    const side = dt > 0 ? right.dot(prevPos.sub(pos)) / Math.max(dt, 0.008) : 0
    prevPos.copy(pos)
    state.roll += (clamp(side * 0.0016, -0.09, 0.09) - state.roll) * (1 - Math.exp(-dt * 4))
    const fl = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / fl, fz = dir.z / fl
    U.uYaw.value.set(fx, fz); U.uKey.value.set(0.5 * fz - 0.5 * fx, 0.72, -0.5 * fx - 0.5 * fz).normalize()
    camera.position.copy(pos); camera.lookAt(tgt); camera.rotateZ(state.roll)
    camera.fov = fov; camera.updateProjectionMatrix()
    // Сдвиг кадра: на компьютере район справа от текста, на телефоне над текстом.
    const calm = 1 - Math.min(1, Math.abs(u - Math.round(u)) * 2.2)
    const mid = over > 0.5 || end > 0.5
    const goalX = (tall ? 0 : mid ? (over > 0.5 ? 0.30 : 0.34) : 0.36) * (0.25 + 0.75 * calm), goalY = tall ? (over > 0.5 ? 0.30 : 0.36) * (0.4 + 0.6 * calm) : (over > 0.5 ? -0.06 : 0)
    camera.projectionMatrix.elements[8] = -goalX; camera.projectionMatrix.elements[9] = -goalY
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    state.focus = dist * (state.intro < 0.4 && u < 0.5 ? 0.9 : 1); state.at = u
    // Над городом воздух чище, внизу дымка; макросъёмка только вблизи.
    const wide = clamp(Math.max(1 - u * 2, (u - LAST + 0.5) * 0.9)) * far
    U.uFog.value = 0.0082 - 0.0046 * wide
    state.aper = 0.85 - 0.5 * wide
  }

  // ------------------------------------------------------------ указатель
  const ray = new Raycaster(), ndc = new Vector2(), hitP = new Vector3(), oc = new Vector3()
  const spots = [...DISTRICTS, SLOT].map((d, i) => ({ id: d.id, i: i + 1, c: new Vector3(d.pos[0], 4.5, d.pos[1]), r: 7.5 }))
  const groundAt = () => { const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null; const t = -o.y / d.y; return t > 0 && t < 200 ? hitP.copy(o).addScaledVector(d, t) : null }
  function pick() {
    ndc.set(state.mx, -state.my); ray.setFromCamera(ndc, camera)
    let best = null, bd = 1e9
    for (const s of spots) { oc.subVectors(s.c, ray.ray.origin); const b = oc.dot(ray.ray.direction); const h = oc.lengthSq() - b * b; if (b > 0 && h < s.r * s.r && b < bd) { bd = b; best = s } }
    return best
  }
  const api = {
    // Прокрутка: 0 общий вид, 1..7 районы, 8 свободное место.
    setProgress(u) { state.goal = clamp(u, 0, LAST) },
    jump(u) { state.goal = state.u = clamp(u, 0, LAST); state.vel = 0 },
    pointer(x, y, inside = true) { state.mx = clamp(x, -1, 1); state.my = clamp(y, -1, 1); state.pointer = inside },
    // Нажатие пускает волну по плате. Возвращает район под пальцем.
    press(x, y) {
      ndc.set(x, -y); ray.setFromCamera(ndc, camera)
      const g = groundAt()
      if (g) { const r = U.uRipple.value; const o = r.reduce((m, v) => (v.z < m.z ? v : m)); o.set(g.x, g.z, state.time, 1) }
      state.mx = x; state.my = y
      return pick()
    },
    takeSlot(on) { state.take = on },
    // Куда на экране попадает точка района (для подписей).
    project(i, out) { const s = spots[i]; oc.copy(s.c); oc.y = out.y0 ?? 11; oc.project(camera); out.x = (oc.x * 0.5 + 0.5) * W; out.y = (-oc.y * 0.5 + 0.5) * H; out.z = oc.z; return out },
    start() { state.introOn = true }, skipIntro() { state.intro = 1; U.uPower.value = 140 },
    setQuality, resize, gpu,
    get quality() { return q.name }, get ms() { return gov.ms }, get state() { return state }, get at() { return state.at }, info: renderer.info,
    frame, dispose,
  }

  // ------------------------------------------------------------ удары данных из процессора
  const targets = [...DISTRICTS, SLOT], flash = targets.map(() => 0), pending = []
  const pickRnd = random(5)
  let focused = -1, nextStrike = 0, powered = false
  const strike = (i, at, power) => {
    const d = targets[i]
    pending.push({ i, power, at: strikes.fire(d.pos, d.color, at), x: d.pos[0], z: d.pos[1] })
  }
  function pulses(t, dt) {
    // Процессор раскрылся: питание уходит во все районы по очереди.
    if (!powered && state.intro > 0.5) { powered = true; targets.forEach((_, i) => strike(i, t + i * 0.15, 0.3)); nextStrike = t + 3 }
    if (powered) {
      const u = state.at, f = Math.round(u)
      if (f >= 1 && Math.abs(u - f) < 0.14) {
        // Камера прилетела: удар сразу, потом повторяется, пока смотрим.
        if (f !== focused || t >= nextStrike) { focused = f; strike(f - 1, t + 0.12, 0.8); nextStrike = t + 5.5 }
      } else if (u < 0.35) {
        if (t >= nextStrike) { strike(Math.floor(pickRnd() * targets.length), t, 0.3); nextStrike = t + 1.4 }
        focused = 0
      } else focused = -1
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      const h = pending[i]
      if (t < h.at) continue
      pending.splice(i, 1)
      flash[h.i] = 1
      const o = U.uRipple.value.reduce((m, v) => (v.z < m.z ? v : m)); o.set(h.x, h.z, t, h.power)
    }
    for (let i = 0; i < flash.length; i++) flash[i] *= Math.exp(-dt * 3.2)
  }

  // ------------------------------------------------------------ кадр
  const near = new Vector3()
  function step(dt) {
    state.time += dt
    const t = state.time
    U.uTime.value = t
    if (state.introOn && state.intro < 1) state.intro = Math.min(1, state.intro + (dt / 5.2) * (state.goal > 0.12 ? 4 : 1))
    // Ток расходится от процессора к краям.
    const p = state.intro
    U.uPower.value = p < 1 ? (p < 0.14 ? p / 0.14 * 8 : 8 + (clamp((p - 0.14) / 0.72) ** 1.35) * 100) : Math.min(200, U.uPower.value + dt * 60)
    placeCamera(dt)
    pulses(t, dt)
    core.update(t, dt, { open: smoother(clamp((p - 0.04) / 0.24)), power: U.uPower.value })
    const sd = Math.abs(state.at - LAST)
    slot.update(t, dt, { near: clamp(1 - sd), take: state.take })
    // Районы вне кадра не анимируем и не рисуем.
    districts.forEach((B, i) => {
      near.set(B.d.pos[0], 5, B.d.pos[1])
      const dist = near.distanceTo(camera.position)
      near.applyMatrix4(camera.matrixWorldInverse)
      const vis = near.z < 16 && !(q.lite && dist > 95 && state.at > 0.7)
      B.g.visible = vis
      if (vis) { B.update(t, dt, dist); B.boost(Math.max(state.hover === i ? 1 : 0, flash[i])) }
    })
    if (state.pointer) {
      const h = pick(), i = h && h.i <= DISTRICTS.length + 1 ? h.i - 1 : null
      if (i !== state.hover) { state.hover = i; onHover(h ? h.id : null, h ? h.i : -1) }
      ndc.set(state.sx, -state.sy); ray.setFromCamera(ndc, camera)
      const g = groundAt(), c = U.uCursor.value
      if (g) { c.x = g.x; c.y = g.z }
      c.z += ((g ? 1 : 0) - c.z) * Math.min(1, dt * 5)
    } else { U.uCursor.value.z *= Math.exp(-dt * 3); if (state.hover !== null) { state.hover = null; onHover(null, -1) } }
  }
  function draw() {
    if (q.mirror) mirror.render(renderer, scene, camera)
    if (post) post.render(scene, camera, { time: state.time, focus: state.focus, shade: 1, aper: state.aper })
    else { renderer.setRenderTarget(null); renderer.setClearColor(BG_SCREEN, 1); renderer.clear(); renderer.render(scene, camera) }
  }
  function frame(dt) { step(dt); draw() }

  let raf = 0, last = 0, running = false
  const loop = (now) => {
    raf = requestAnimationFrame(loop)
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw)
    last = now
    if (document.hidden) return
    gov.tick(raw)
    frame(dt)
    api.onFrame?.(dt)
  }
  const lost = (e) => { e.preventDefault(); api.pause(); onLost() }
  canvas.addEventListener('webglcontextlost', lost)
  api.run = () => { if (!running && !manual) { running = true; last = performance.now(); gov.reset(); raf = requestAnimationFrame(loop) } }
  api.step = step // шаг без отрисовки: для записи роликов
  api.pause = () => { running = false; cancelAnimationFrame(raf) }

  function dispose() {
    api.pause(); canvas.removeEventListener('webglcontextlost', lost)
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.() })
    trash.forEach((t) => t.dispose()); baked.ao.dispose(); baked.light.dispose(); labels.tex.dispose()
    post?.dispose(); mirror.dispose(); renderer.dispose()
  }

  setQuality(q.name)
  onProgress(0.92); await nextFrame()
  placeCamera(0)
  try { await renderer.compileAsync(scene, camera) } catch { /* соберётся при первом кадре */ }
  frame(0)
  onProgress(1)
  return api
}
