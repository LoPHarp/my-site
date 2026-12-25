import { Color, DepthTexture, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PerspectiveCamera, Plane, PlaneGeometry, RawShaderMaterial, RGBAFormat, Scene, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three'

// Фон #07070a: для своих целей в линейных числах, для прямого вывода сразу в экранных.
export const BG = new Color(0x07070a), BG_SCREEN = new Color().setRGB(7 / 255, 7 / 255, 10 / 255, LinearSRGBColorSpace)

// Своя постобработка: свечение, резкость по расстоянию, лёгкая виньетка. Всё берётся из одной цепочки уменьшенных копий кадра.
const VERT = /* glsl */ `precision highp float; in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const mat = (frag, uniforms) => new RawShaderMaterial({
  glslVersion: GLSL3, depthTest: false, depthWrite: false, blending: NoBlending, uniforms, vertexShader: VERT,
  fragmentShader: `precision highp float; in vec2 vUv; out vec4 o;\n${frag}`,
})

export class Post {
  constructor(renderer, { levels = 6, samples = 4, dof = true }) {
    this.r = renderer; this.levels = levels; this.dof = dof
    const opt = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }
    this.main = new WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples })
    if (dof) { const d = new DepthTexture(4, 4, UnsignedIntType); d.minFilter = d.magFilter = NearestFilter; this.main.depthTexture = d }
    this.down = Array.from({ length: levels }, () => new WebGLRenderTarget(4, 4, opt))
    this.up = Array.from({ length: levels - 1 }, () => new WebGLRenderTarget(4, 4, opt))
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quad = new Mesh(new PlaneGeometry(2, 2)); this.quad.frustumCulled = false
    this.scene = new Scene(); this.scene.add(this.quad)
    this.mDown = mat(/* glsl */ `uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 d){ vec3 c = texture(t, vUv + d * px).rgb; return first > .5 ? min(c, vec3(24.)) : c; }
      float w(vec3 c){ return first > .5 ? 1. / (1. + max(c.r, max(c.g, c.b))) : 1.; }
      void main(){
        vec3 a = s(vec2(-1.)), b = s(vec2(1., -1.)), c = s(vec2(-1., 1.)), d = s(vec2(1.)), e = s(vec2(0.));
        vec3 f = s(vec2(-2., 0.)), g = s(vec2(2., 0.)), h = s(vec2(0., -2.)), i = s(vec2(0., 2.));
        float wa = w(a), wb = w(b), wc = w(c), wd = w(d), we = w(e) * 1.2, wf = w(f) * .45, wg = w(g) * .45, wh = w(h) * .45, wi = w(i) * .45;
        o = vec4((a*wa + b*wb + c*wc + d*wd + e*we + f*wf + g*wg + h*wh + i*wi) / (wa+wb+wc+wd+we+wf+wg+wh+wi), 1.);
      }`, { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } })
    this.mUp = mat(/* glsl */ `uniform sampler2D t, base; uniform vec2 px; uniform float k;
      void main(){
        vec3 c = texture(t, vUv).rgb * 4.;
        c += (texture(t, vUv + vec2(px.x, 0.)).rgb + texture(t, vUv - vec2(px.x, 0.)).rgb + texture(t, vUv + vec2(0., px.y)).rgb + texture(t, vUv - vec2(0., px.y)).rgb) * 2.;
        c += texture(t, vUv + px).rgb + texture(t, vUv - px).rgb + texture(t, vUv + vec2(px.x, -px.y)).rgb + texture(t, vUv + vec2(-px.x, px.y)).rgb;
        o = vec4(mix(texture(base, vUv).rgb, c / 16., k), 1.);
      }`, { t: { value: null }, base: { value: null }, px: { value: new Vector2() }, k: { value: 0.62 } })
    this.mOut = mat(/* glsl */ `uniform sampler2D t, bloom, d1, d2${dof ? ', depth' : ''}; uniform vec4 uCam; uniform vec2 uRes; uniform float uBloom, uTime, uShade, uFocus, uAper;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec2 c = vUv - .5; float r2 = dot(c, c);
        vec3 col = texture(t, vUv).rgb;
        ${dof ? `
        float z = texture(depth, vUv).r * 2. - 1.; z = 2. * uCam.x * uCam.y / (uCam.y + uCam.x - z * (uCam.y - uCam.x));
        float coc = clamp(abs(z - uFocus) / z * uAper - .06, 0., 1.);
        vec3 b1 = texture(d1, vUv).rgb, b2 = texture(d2, vUv).rgb;
        col = mix(col, b1, smoothstep(0., .5, coc)); col = mix(col, b2, smoothstep(.45, 1., coc) * .85);` : ''}
        vec2 ca = c * r2 * .010;
        vec3 bl = texture(bloom, vUv).rgb;
        col.r = mix(col.r, texture(t, vUv - ca).r, .5); col.b = mix(col.b, texture(t, vUv + ca).b, .5);
        col = mix(col, bl, uBloom * .5) + bl * uBloom;
        col *= 1. - smoothstep(.12, .75, r2) * .62;
        col *= uShade;
        col = 1. - exp(-col * 1.25);
        col = pow(col, vec3(1. / 2.2));
        col = max(col - .030, 0.) * 1.031; col = mix(col, col * col * (3. - 2. * col), .35);
        col += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .018;
        o = vec4(col, 1.);
      }`, { t: { value: null }, bloom: { value: null }, d1: { value: null }, d2: { value: null }, depth: { value: null }, uCam: { value: new Vector4(0.5, 400, 0, 0) }, uRes: { value: new Vector2() }, uBloom: { value: 0.13 }, uTime: { value: 0 }, uShade: { value: 1 }, uFocus: { value: 20 }, uAper: { value: 1.1 } })
  }

  size(w, h) {
    this.main.setSize(w, h)
    let x = w, y = h
    this.down.forEach((d, i) => { x = Math.max(2, Math.ceil(x / 2)); y = Math.max(2, Math.ceil(y / 2)); d.setSize(x, y); if (this.up[i]) this.up[i].setSize(x, y) })
  }

  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam) }

  render(scene, camera, { time, focus, shade, aper = 1 }) {
    const r = this.r
    r.setRenderTarget(this.main); r.setClearColor(BG, 1); r.clear(); r.render(scene, camera)
    let src = this.main
    this.down.forEach((d, i) => { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i === 0 ? 1 : 0; this.pass(this.mDown, d); src = d })
    for (let i = this.levels - 2; i >= 0; i--) {
      const u = this.mUp.uniforms, s = i === this.levels - 2 ? this.down[i + 1] : this.up[i + 1]
      u.t.value = s.texture; u.base.value = this.down[i].texture; u.px.value.set(1 / s.width, 1 / s.height); this.pass(this.mUp, this.up[i])
    }
    const u = this.mOut.uniforms
    u.t.value = this.main.texture; u.bloom.value = this.up[0].texture; u.d1.value = this.down[0].texture; u.d2.value = this.up[1].texture
    if (this.dof) u.depth.value = this.main.depthTexture
    u.uCam.value.set(camera.near, camera.far, 0, 0); u.uTime.value = time; u.uFocus.value = focus; u.uAper.value = aper; u.uShade.value = shade
    this.pass(this.mOut, null)
  }

  dispose() { [this.main, ...this.down, ...this.up].forEach((t) => t.dispose()); [this.mDown, this.mUp, this.mOut].forEach((m) => m.dispose()); this.quad.geometry.dispose() }
}

// Отражение в плате: вторая камера смотрит из-под неё. Рисуем только крупные детали (слой 1).
export class Mirror {
  constructor() {
    this.rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true })
    this.texture = this.rt.texture
    this.matrix = new Matrix4()
    this.cam = new PerspectiveCamera()
    this.cam.layers.set(1)
    this.v = { p: new Vector3(), d: new Vector3(), up: new Vector3(), t: new Vector3() }
    this.plane = new Plane()
    this.clip = new Vector4(); this.q = new Vector4()
  }

  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)) }

  render(renderer, scene, camera) {
    const { p, d, up, t } = this.v, c = this.cam
    camera.updateMatrixWorld()
    p.setFromMatrixPosition(camera.matrixWorld)
    d.set(0, 0, -1).transformDirection(camera.matrixWorld)
    up.set(0, 1, 0).transformDirection(camera.matrixWorld)
    c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z)
    t.set(p.x + d.x, -(p.y + d.y), p.z + d.z); c.lookAt(t)
    c.near = camera.near; c.far = camera.far
    c.updateMatrixWorld()
    c.projectionMatrix.copy(camera.projectionMatrix)
    // Отражённая картинка перевёрнута, сдвиг кадра по вертикали меняет знак.
    c.projectionMatrix.elements[9] *= -1
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    this.matrix.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    // Косая ближняя плоскость: не рисуем то, что ниже платы.
    this.plane.setComponents(0, 1, 0, 0.02).applyMatrix4(c.matrixWorldInverse)
    const m = c.projectionMatrix.elements, k = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), q = this.q
    q.x = (Math.sign(k.x) + m[8]) / m[0]; q.y = (Math.sign(k.y) + m[9]) / m[5]; q.z = -1; q.w = (1 + m[10]) / m[14]
    k.multiplyScalar(2 / k.dot(q)); m[2] = k.x; m[6] = k.y; m[10] = k.z + 1; m[14] = k.w
    renderer.setRenderTarget(this.rt); renderer.setClearColor(BG, 1); renderer.clear(); renderer.render(scene, c)
  }

  dispose() { this.rt.dispose() }
}
