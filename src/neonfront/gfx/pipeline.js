// Рендер: тени, HDR, свечение, лучи солнца, финальная цветокоррекция. В лёгком режиме рисует сразу на экран.
import * as THREE from 'three'
import { U, setDefines } from './shaders.js'

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, depthTest: false, depthWrite: false, ...extra })

export class Pipeline {
  constructor(canvas, q) {
    this.q = q; this.bloomOn = true
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !q.post && q.aa, powerPreference: 'high-performance', alpha: false, stencil: false })
    r.autoClear = false; r.info.autoReset = false
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping
    r.setClearColor(0x000000, 1)
    this.tri = new THREE.Mesh(new THREE.BufferGeometry(), null)
    this.tri.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.tri.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
    this.tri.frustumCulled = false
    this.qs = new THREE.Scene(); this.qs.add(this.tri); this.qc = new THREE.Camera()
    this.fx = { hurt: 0, stun: 0, flash: 0, low: 0, scope: 0, desat: 0, warp: 0 }
    this.shadowSetup()
    const def = {}
    if (!q.post) def.LDR = 1
    if (q.level === 0) def.LITE = 1
    if (q.shFar) def.SHADOWS = 1
    if (q.shNear) def.NEARSH = 1
    setDefines(def)
    if (q.post) this.postSetup()
  }
  shadowSetup() {
    const mk = (n) => {
      const t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })
      const d = t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType)
      d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter
      return t
    }
    if (this.q.shNear) { this.t0 = mk(this.q.shNear); U.uTexel.value.set(1 / this.q.shNear, 1 / this.q.shNear) }
    if (this.q.shFar) this.t1 = mk(this.q.shFar)
    this.dummy = new THREE.DepthTexture(1, 1); this.dummy.compareFunction = THREE.LessEqualCompare; this.dummy.needsUpdate = true
    U.uSh0.value = U.uSh1.value = this.dummy
    this.sc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900)
    this.bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  }
  shadow(scene, which, cx, cy, cz, half, layer) {
    const t = which ? this.t1 : this.t0
    if (!t) return
    const c = this.sc, s = U.uSun.value, n = t.width
    c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = which ? 900 : 260
    const D = which ? 440 : 130
    c.up.set(0, 1, 0)
    // привязка к текселям, чтобы тень не дрожала
    const f = new THREE.Vector3(cx, cy, cz)
    c.position.copy(f).addScaledVector(s, D); c.lookAt(f); c.updateMatrixWorld()
    const m = c.matrixWorldInverse.copy(c.matrixWorld).invert(), p = f.set(0, 0, 0).applyMatrix4(m), tx = (2 * half) / n
    const ox = p.x - Math.round(p.x / tx) * tx, oy = p.y - Math.round(p.y / tx) * tx
    c.position.add(new THREE.Vector3(ox, oy, 0).applyQuaternion(c.quaternion))
    c.updateMatrixWorld(); c.updateProjectionMatrix()
    c.layers.set(layer)
    const M = which ? U.uM1.value : U.uM0.value
    M.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    const a = U.uSh0.value, b = U.uSh1.value
    U.uSh0.value = U.uSh1.value = this.dummy
    U.uPass.value = 1
    this.r.setRenderTarget(t); this.r.clear(); this.r.render(scene, c)
    U.uPass.value = 0
    U.uSh0.value = a; U.uSh1.value = b
    if (which) { U.uSh1.value = t.depthTexture; U.uShOn.value.y = 1 } else { U.uSh0.value = t.depthTexture; U.uShOn.value.x = 1 }
    this.r.setRenderTarget(null)
  }
  postSetup() {
    const q = this.q
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }
    this.hdr = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: q.msaa, depthBuffer: true })
    this.mips = Array.from({ length: q.bloom }, () => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }))
    this.rays = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false })
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; return c; }
      void main(){ vec3 a = s(vec2(-1.,-1.)), b = s(vec2(1.,-1.)), c = s(vec2(-1.,1.)), d = s(vec2(1.,1.)), e = s(vec2(0.));
        vec3 r;
        if (first > .5) { // подавление искр
          float wa = 1./(1.+dot(a,vec3(.33))), wb = 1./(1.+dot(b,vec3(.33))), wc = 1./(1.+dot(c,vec3(.33))), wd = 1./(1.+dot(d,vec3(.33)));
          r = (a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd); float l = max(r.r, max(r.g, r.b)); r *= smoothstep(.75, 2.2, l);
        } else r = (a+b+c+d)*.2 + e*.2;
        gl_FragColor = vec4(r, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
    this.mUp = pass(`uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.;
        c += (texture2D(t, vUv+vec2(px.x,0.)).rgb + texture2D(t, vUv-vec2(px.x,0.)).rgb + texture2D(t, vUv+vec2(0.,px.y)).rgb + texture2D(t, vUv-vec2(0.,px.y)).rgb) * 2.;
        c += texture2D(t, vUv+px).rgb + texture2D(t, vUv-px).rgb + texture2D(t, vUv+vec2(px.x,-px.y)).rgb + texture2D(t, vUv+vec2(-px.x,px.y)).rgb;
        gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true })
    this.mRay = pass(`uniform sampler2D t; uniform vec2 sun; uniform float k;
      void main(){ vec2 d = (sun - vUv) / 20.; vec2 p = vUv; vec3 c = vec3(0.); float w = 1.;
        p += d * fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 20; i++) { c += min(texture2D(t, clamp(p, .001, .999)).rgb, vec3(3.)) * w; w *= .93; p += d; }
        gl_FragColor = vec4(c / 20. * k, 1.); }`, { t: { value: null }, sun: { value: new THREE.Vector2() }, k: { value: 0 } })
    this.mOut = pass(`uniform sampler2D t, b, g; uniform float expo, time, hurt, stun, flash, low, desat, aa; uniform vec2 px; uniform vec3 tint;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      vec3 T(vec2 p){ return texture2D(t, p).rgb; }
      float lu(vec3 x){ float l = dot(x, vec3(.299, .587, .114)); return sqrt(l / (1. + l)); }
      // сглаживание краёв там, где у видеокарты нет своего: без него трава и листва рябят
      vec3 smoothed(vec2 uv){
        vec3 m = T(uv); float e = lu(m), a = lu(T(uv - px)), b = lu(T(uv + vec2(px.x, -px.y))), c = lu(T(uv + vec2(-px.x, px.y))), d = lu(T(uv + px));
        float mn = min(e, min(min(a, b), min(c, d))), mx = max(e, max(max(a, b), max(c, d)));
        if (mx - mn < max(.04, mx * .125)) return m;
        vec2 v = vec2((c + d) - (a + b), (a + c) - (b + d));
        v = clamp(v / (min(abs(v.x), abs(v.y)) + max((a + b + c + d) * .03125, .0078)), -8., 8.) * px;
        vec3 A = .5 * (T(uv - v / 6.) + T(uv + v / 6.)), B = A * .5 + .25 * (T(uv - v * .5) + T(uv + v * .5));
        float lb = lu(B); return (lb < mn || lb > mx) ? A : B;
      }
      void main(){
        vec2 q = vUv - .5; float r2 = dot(q, q);
        vec2 uv = vUv;
        if (stun > .01) uv += vec2(sin(vUv.y * 40. + time * 30.), 0.) * .006 * stun;
        float ca = (.0009 + hurt * .006 + stun * .012) * (.4 + r2 * 4.);
        vec3 c = aa > .5 ? smoothed(uv) : vec3(texture2D(t, uv + q * ca).r, texture2D(t, uv).g, texture2D(t, uv - q * ca).b);
        c += texture2D(b, uv).rgb * .62 + texture2D(g, uv).rgb;
        c *= expo * (1. - r2 * .72);
        c = aces(c);
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, 1.12 - desat); c = mix(c, c * c * (3. - 2. * c), .28);
        c = mix(c, vec3(l) * vec3(1.15, .5, .45), low * smoothstep(.06, .45, r2) * .85);
        c += vec3(.75, .02, .03) * hurt * smoothstep(.08, .5, r2);
        c = mix(c, vec3(.86, .9, 1.), flash);
        c = pow(c, vec3(1. / 2.2));
        c += (h(vUv * 917.) - .5) * .006;
        gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, b: { value: null }, g: { value: null }, expo: U.uExpo, time: { value: 0 }, hurt: { value: 0 }, stun: { value: 0 }, flash: { value: 0 }, low: { value: 0 }, desat: { value: 0 }, px: { value: new THREE.Vector2() }, aa: { value: q.msaa ? 0 : 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } })
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false)
    if (this.q.post) {
      let W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr))
      this.hdr.setSize(W, H)
      this.mOut.uniforms.px.value.set(1 / W, 1 / H)
      for (const m of this.mips) { W = Math.max(2, W >> 1); H = Math.max(2, H >> 1); m.setSize(W, H) }
      this.rays.setSize(this.mips[1].width, this.mips[1].height)
    }
  }
  quad(mat, target, clear = true) { this.tri.material = mat; this.r.setRenderTarget(target); if (clear) this.r.clear(); this.r.render(this.qs, this.qc) }
  render(scene, cam, sunScreen, rayK, time) {
    const r = this.r
    r.info.reset()
    cam.layers.set(0)
    if (!this.q.post) { r.setRenderTarget(null); r.clear(); r.render(scene, cam); return }
    r.setRenderTarget(this.hdr); r.clear(); r.render(scene, cam)
    let src = this.hdr
    for (let i = 0; this.bloomOn && i < this.mips.length; i++) {
      const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1
      this.quad(this.mDown, this.mips[i]); src = this.mips[i]
    }
    const g = this.mRay.uniforms; g.t.value = this.mips[1].texture; g.sun.value.set(sunScreen.x, sunScreen.y); g.k.value = rayK
    if (this.bloomOn) this.quad(this.mRay, this.rays)
    for (let i = this.mips.length - 1; this.bloomOn && i > 0; i--) {
      const u = this.mUp.uniforms, s = this.mips[i]; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.k.value = 0.86
      this.quad(this.mUp, this.mips[i - 1], false)
    }
    const o = this.mOut.uniforms, f = this.fx
    o.t.value = this.hdr.texture; o.b.value = this.bloomOn ? this.mips[0].texture : this.black; o.g.value = this.bloomOn ? this.rays.texture : this.black; o.time.value = time % 10
    o.hurt.value = f.hurt; o.stun.value = f.stun; o.flash.value = f.flash; o.low.value = f.low; o.desat.value = f.desat
    this.quad(this.mOut, null)
  }
}
