// Числа сцены Мультитула: каждая клетка картинки переворачивается и становится числом, летит и на месте
// снова переворачивается в клетку другой картинки (или в кусочек сообщения). Всё считает видеокарта от времени,
// поэтому тысячи частиц стоят один вызов рисования, а сцену можно перематывать.
const FLIP = 0.42 // секунд на один переворот
const SIGNS = '0123456789{}<>/=;#'
const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 24634.6345; return v - Math.floor(v) }
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 aS;  // откуда: центр и размер
layout(location=2) in vec4 aD;  // куда: центр и размер
layout(location=3) in vec4 aC;  // две точки изгиба пути
layout(location=4) in vec4 aT;  // переворот в число, вылет, длительность полёта, переворот в картинку
layout(location=5) in vec4 aR;  // случай: знак, размер, фаза, буква (1) или клетка (0)
uniform vec2 uStage;
uniform float uTime, uSigns, uLod;
uniform bool uPicture;
uniform vec4 uRectS, uRectD;
uniform vec2 uCropS;
uniform vec3 uTint;
uniform sampler2D uTexS, uTexD;
out vec2 vUv, vIn;
out vec4 vColor;
flat out int vKind; // 0 знак, 1 клетка исходной картинки, 2 клетка готовой, 3 клетка сообщения
flat out vec4 vRect;
const float FLIP = ${FLIP};
float lum(vec3 c) { return dot(c, vec3(.3, .55, .15)); }
void main() {
  float v = clamp((uTime - aT.y) / aT.z, 0., 1.);
  float e = v * v * v * (v * (v * 6. - 15.) + 10.);
  e = mix(v * v * (3. - 2. * v), e, .5);
  float air = sin(3.14159 * v);
  float f1 = clamp((uTime - aT.x) / FLIP, 0., 1.);
  float f2 = clamp((uTime - aT.w) / FLIP, 0., 1.);
  float u = 1. - e;
  vec2 c = u*u*u*aS.xy + 3.*u*u*e*aC.xy + 3.*u*e*e*aC.zw + e*e*e*aD.xy;
  c += air * 12. * vec2(sin(uTime * 2.1 + aR.z * 6.28), cos(uTime * 1.7 + aR.z * 6.28));
  float turn = f2 > 0. ? f2 : f1;
  float wide = (turn > 0. && turn < 1.) ? abs(cos(3.14159 * turn)) : 1.;
  vec2 cellS = (aS.xy - uRectS.xy) / uRectS.zw;
  vec2 cellD = (aD.xy - uRectD.xy) / uRectD.zw;
  bool letter = aR.w > .5;
  vec2 size;
  vColor = vec4(0.);
  vUv = vIn = vec2(0.);
  vRect = uRectD;
  if (uPicture && f1 < .5) {
    vKind = 1;
    size = aS.zw + .5;
    vIn = aS.xy + corner * size;
    vUv = (vIn - uRectS.xy) / uRectS.zw * uCropS;
    vRect = uRectS;
    vColor = vec4(uTint, (1. - wide) * .7);
  } else if (f2 >= .5 && !letter) {
    vKind = uPicture ? 2 : 3;
    size = aD.zw + .5;
    vIn = aD.xy + corner * size;
    vUv = (vIn - uRectD.xy) / uRectD.zw;
    vColor = vec4(uPicture ? vec3(.42, .61, .98) : uTint, (1. - wide) * .8);
  } else {
    vKind = 0;
    float pulse = 1. + air * (.1 + .7 * aR.y);
    float q = mix(aS.w, aD.w, e) * 1.55 * pulse;
    float a = 1.;
    vec3 color = uTint;
    if (uPicture) {
      vec3 own = textureLod(uTexS, cellS * uCropS, uLod).rgb;
      vec3 next = textureLod(uTexD, cellD, uLod).rgb;
      float since = smoothstep(.1, .9, uTime - aT.x - FLIP * .5);
      float bs = .34 + clamp(lum(own) * 2.4, 0., .8), bd = .6 + clamp(lum(next) * 2.2, 0., .7);
      own = own / max(max(own.r, max(own.g, own.b)), .02) * (bs + .1);
      color = mix(own, uTint * bs, since);
      color = mix(color, uTint * (.8 + .35 * aR.y), smoothstep(0., .25, v));
      color = mix(color, uTint * bd, smoothstep(.8, 1., v));
    } else {
      a = smoothstep(0., .1, v);
      q *= mix(.35, 1., smoothstep(0., .3, v));
      if (letter) a *= 1. - f2;
    }
    size = vec2(q);
    float tilt = (aR.z - .5) * 1.6 * air;
    float rate = mix(3., 11., air);
    float sign = floor(mod(aR.x * uSigns + floor(uTime * rate + aR.z * 7.), uSigns));
    vUv = vec2((sign + corner.x + .5) / ${SIGNS.length}., corner.y + .5);
    vColor = vec4(color, a);
    vec2 p = corner * size;
    p = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p;
    size = vec2(1.);
    c += vec2(p.x * wide, p.y);
    gl_Position = vec4(c.x / uStage.x * 2. - 1., 1. - c.y / uStage.y * 2., 0., 1.);
    return;
  }
  vec2 p = corner * size;
  c += vec2(p.x * wide, p.y);
  gl_Position = vec4(c.x / uStage.x * 2. - 1., 1. - c.y / uStage.y * 2., 0., 1.);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv, vIn;
in vec4 vColor;
flat in int vKind;
flat in vec4 vRect;
uniform sampler2D uTexS, uTexD, uGlyphs;
uniform vec3 uPlate, uTint;
uniform vec4 uRound; // углы: левый верх, правый верх, правый низ, левый низ
uniform float uRoundS;
out vec4 o;
float edge(vec2 p, vec4 rect, vec4 r) {
  vec2 h = rect.zw * .5, q = p - rect.xy - h;
  float k = q.y < 0. ? (q.x < 0. ? r.x : r.y) : (q.x < 0. ? r.w : r.z);
  vec2 d = abs(q) - h + k;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - k;
}
void main() {
  if (vKind == 0) {
    float a = texture(uGlyphs, vUv).a * vColor.a;
    o = vec4(vColor.rgb * a, a);
    return;
  }
  float d = edge(vIn, vRect, vKind == 1 ? vec4(uRoundS) : uRound);
  if (d > .5) discard;
  vec3 c = vKind == 1 ? texture(uTexS, vUv, -.6).rgb : vKind == 2 ? texture(uTexD, vUv, -.6).rgb : mix(uPlate, uTint, smoothstep(-2.5, -1.5, d));
  o = vec4(mix(c, vColor.rgb, vColor.a), 1.);
}`

// Возвращает null, если WebGL2 нет: тогда сцена обходится простой сменой картинок.
export function createMorph(canvas, { w, h, light }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return null
  let prog, at, glyphs, quad
  let groups = []
  let clean = false

  const shader = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
  }
  const texture = (source, mips) => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    if (mips) gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }
  const setup = () => {
    prog = gl.createProgram()
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false
    at = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(prog, k))) })
    quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW)
    const c = document.createElement('canvas')
    c.width = 64 * SIGNS.length
    c.height = 64
    const x = c.getContext('2d')
    x.font = '700 50px ui-monospace, Menlo, Consolas, monospace'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillStyle = '#fff'
    ;[...SIGNS].forEach((s, i) => x.fillText(s, i * 64 + 32, 35))
    glyphs = texture(c, true)
    gl.useProgram(prog)
    gl.uniform1i(at.uTexS, 0)
    gl.uniform1i(at.uTexD, 1)
    gl.uniform1i(at.uGlyphs, 2)
    gl.uniform2f(at.uStage, w, h)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    return true
  }
  if (!setup()) return null

  const pack = (items) => {
    const data = new Float32Array(items.length * 20)
    items.forEach((p, i) => data.set([...p.s, ...p.d, ...p.c, ...p.t, ...p.r], i * 20))
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    for (let k = 0; k < 5; k++) {
      gl.enableVertexAttribArray(k + 1)
      gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, 80, k * 16)
      gl.vertexAttribDivisor(k + 1, 1)
    }
    gl.bindVertexArray(null)
    return { vao, buffer, count: items.length }
  }
  const wipe = () => {
    groups.forEach((g) => { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.buffer); g.own?.forEach((t) => gl.deleteTexture(t)) })
    groups = []
  }

  return {
    clear: wipe,
    resize(scale) {
      const k = scale * Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(w * k)
      canvas.height = Math.round(h * k)
      clean = false
    },
    // Два окна рассыпаются на числа и перемешиваются в третье.
    // grid: сетка готового окна, half: сетка каждого исходного (клеток вдвое меньше).
    merge({ from, to, grid, half, start, land, end }) {
      const [gc, gr] = grid
      const [hc, hr] = half
      const size = light ? 900 : 1600
      const shrink = (img) => {
        const c = document.createElement('canvas')
        c.width = size
        c.height = Math.round(size * img.naturalHeight / img.naturalWidth)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        return texture(c, true)
      }
      const texD = shrink(to.img)
      // Клетки прямоугольника делятся между окнами парами вперемешку.
      const mine = [[], []]
      for (let i = 0; i < gc * gr; i += 2) {
        const first = rnd(i, 51) < 0.5 ? 0 : 1
        mine[first].push(i)
        mine[1 - first].push(i + 1)
      }
      const cx = to.x + to.w / 2
      const cy = to.y + to.h / 2
      from.forEach((win, n) => {
        const side = n ? -1 : 1 // парсер заходит сверху, рассыльщик снизу: два потока обнимают центр
        const cw = win.w / hc
        const ch = win.h / hr
        const src = []
        for (let r = 0; r < hr; r++) {
          for (let c = 0; c < hc; c++) {
            const u = n ? 1 - c / (hc - 1) : c / (hc - 1)
            const v = n ? 1 - r / (hr - 1) : r / (hr - 1)
            src.push({ x: win.x + (c + 0.5) * cw, y: win.y + (r + 0.5) * ch, key: (1 - u) * 0.75 + v * 0.25 + rnd(src.length + n * 5000, 52) * 0.16 })
          }
        }
        src.sort((a, b) => a.key - b.key)
        // Первые прилетевшие ложатся на дальний край, последние на ближний.
        const dst = mine[n].map((i) => {
          const c = i % gc
          const r = Math.floor(i / gc)
          const u = (c + 0.5) / gc
          const v = (r + 0.5) / gr
          return { x: to.x + u * to.w, y: to.y + v * to.h, u, v, key: (n ? v : 1 - v) + rnd(i, 53) * 0.3 }
        }).sort((a, b) => a.key - b.key)
        const wave = 1.15
        const leave = 1.35
        const items = src.map((s, i) => {
          const d = dst[i]
          const id = i + n * 5000
          const k = i / src.length
          const go = start + 0.95 + k * leave
          const fly = land - start - 0.95 - leave - 0.45 + rnd(id, 54) * 0.1
          const lane = (rnd(id, 55) + rnd(id, 56) - 1) * (light ? 60 : 85)
          return {
            s: [s.x, s.y, cw, ch],
            d: [d.x, d.y, to.w / gc, to.h / gr],
            c: win.tall
              ? [cx + side * (w * 0.42 + lane), cy - side * (to.h * 0.75), cx + side * (w * 0.34 + lane), cy + side * (to.h * 0.35 + lane)]
              : [cx - side * (to.w * 0.28 + lane), cy - side * (to.h * 0.66 + lane * 0.8), cx + side * (to.w * 0.62 + lane), cy - side * (to.h * 0.42 - lane)],
            t: [start + k * wave * 0.72 + rnd(id, 57) * 0.1, go, fly, land + (Math.abs(d.u - 0.5) * 1.1 + Math.abs(d.v - 0.5) * 0.5 + rnd(id, 58) * 0.25) / 1.05 * (end - land - FLIP - 0.02)],
            r: [rnd(id, 59), rnd(id, 60), rnd(id, 61), 0],
          }
        })
        const texS = shrink(win.img)
        const ratio = (win.img.naturalWidth / win.img.naturalHeight) / (win.w / win.h)
        groups.push({
          ...pack(items), picture: true, from: start, to: end, texS, texD, own: n ? [texS] : [texS, texD],
          rectS: win, rectD: to, crop: ratio > 1 ? [1 / ratio, 1] : [1, ratio], tint: rgb(win.color), plate: [0, 0, 0],
          round: [16, 16, 16, 16], roundS: 18, signs: 10, lod: Math.log2(size / gc) - 0.5,
        })
      })
    },
    // Символы летят из точки и строят сообщение: сначала его поле клетка за клеткой, потом буквы.
    message({ from, box, cell, letters, color, plate, round, start, fly, build }) {
      const cols = Math.max(1, Math.round(box.w / cell))
      const rows = Math.max(1, Math.round(box.h / cell))
      const items = []
      const path = (s, d, id) => {
        const lift = 60 + rnd(id, 71) * 70
        const top = Math.min(s[1], d[1]) - lift
        return [s[0] + (d[0] - s[0]) * 0.25 + (rnd(id, 72) - 0.5) * 60, top, s[0] + (d[0] - s[0]) * 0.75 + (rnd(id, 73) - 0.5) * 60, top + lift * 0.25]
      }
      const add = (d, landed, letter) => {
        const id = items.length + Math.round(start * 1000)
        const long = fly * (0.9 + rnd(id, 74) * 0.2)
        const s = [from.x + (rnd(id, 75) - 0.5) * 16, from.y + (rnd(id, 76) - 0.5) * 16, 0, 16]
        items.push({ s, d, c: path(s, d, id), t: [0, landed - long, long, landed], r: [rnd(id, 77), rnd(id, 78), rnd(id, 79), letter ? 1 : 0] })
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = (c / cols) * 0.45 + (r / rows) * 0.4 + rnd(r * cols + c, 80) * 0.15
          add([box.x + (c + 0.5) * box.w / cols, box.y + (r + 0.5) * box.h / rows, box.w / cols, box.h / rows], start + fly + k * (build - FLIP), false)
        }
      }
      letters.forEach((l) => add([l.x, l.y, l.size * 0.6, l.size * 0.72], l.at, true))
      groups.push({
        ...pack(items), picture: false, from: start - 0.2, to: Math.max(start + fly + build, ...letters.map((l) => l.at + FLIP)) + 0.3,
        rectS: box, rectD: box, crop: [1, 1], tint: rgb(color), plate: rgb(plate), round, roundS: 0, signs: SIGNS.length, lod: 0,
      })
    },
    draw(time) {
      const live = groups.filter((g) => time >= g.from && time < g.to)
      if (!live.length) {
        if (!clean) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); canvas.style.visibility = 'hidden'; clean = true }
        return
      }
      if (clean) canvas.style.visibility = ''
      clean = false
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex) }
      bind(2, glyphs)
      for (const g of live) {
        bind(0, g.texS || glyphs)
        bind(1, g.texD || glyphs)
        gl.uniform1f(at.uTime, time)
        gl.uniform1f(at.uSigns, g.signs)
        gl.uniform1f(at.uLod, g.lod)
        gl.uniform1i(at.uPicture, g.picture ? 1 : 0)
        gl.uniform4f(at.uRectS, g.rectS.x, g.rectS.y, g.rectS.w, g.rectS.h)
        gl.uniform4f(at.uRectD, g.rectD.x, g.rectD.y, g.rectD.w, g.rectD.h)
        gl.uniform2f(at.uCropS, ...g.crop)
        gl.uniform3f(at.uTint, ...g.tint)
        gl.uniform3f(at.uPlate, ...g.plate)
        gl.uniform4f(at.uRound, ...g.round)
        gl.uniform1f(at.uRoundS, g.roundS)
        gl.bindVertexArray(g.vao)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.count)
      }
      gl.bindVertexArray(null)
    },
    // Телефон может отобрать видеопамять у свёрнутой вкладки: после возврата всё собирается заново.
    onRestore(again) {
      const lost = (e) => e.preventDefault()
      const back = () => { groups = []; if (setup()) again() }
      canvas.addEventListener('webglcontextlost', lost)
      canvas.addEventListener('webglcontextrestored', back)
      return () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back) }
    },
  }
}
