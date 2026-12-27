import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media, useText } from '../lib/i18n.js'

// Линия музыки посередине шапки. Плавает, изредка дёргается острым пиком вверх или вниз и меняет цвет.
// По нажатию включает трек и движется под его громкость.
// hidden: в игре свой звук, там линии нет и музыка встаёт на паузу.
const COLORS = [[242, 240, 234], [198, 255, 61], [242, 240, 234], [79, 216, 255]] // белый, зелёный, белый, голубой
const W = 120
const H = 36
const STEP = 4

export default function SoundWaves({ hidden }) {
  const t = useText('site').sound
  const canvas = useRef(null)
  const audio = useRef(null)
  const meter = useRef(null)
  const [on, setOn] = useState(false)

  const toggle = () => {
    const a = audio.current
    if (!a.paused) { a.pause(); return }
    if (!a.src) a.src = media('film/music.mp3')
    // Анализатор создаётся только после нажатия: раньше браузер не даёт включать звук.
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!meter.current && Ctx) {
      const ctx = new Ctx()
      const node = ctx.createAnalyser()
      node.fftSize = 256
      ctx.createMediaElementSource(a).connect(node)
      node.connect(ctx.destination)
      meter.current = { ctx, node, data: new Uint8Array(node.frequencyBinCount) }
    }
    meter.current?.ctx.resume()
    a.play().catch(() => {})
  }

  useEffect(() => { if (hidden) audio.current?.pause() }, [hidden])

  useEffect(() => {
    if (hidden) return
    const c = canvas.current
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = W * dpr; c.height = H * dpr
    const x = c.getContext('2d')
    x.scale(dpr, dpr)
    x.lineCap = 'round'
    x.lineJoin = 'miter'
    let raf, last = 0, phase = 0, level = 0, jump = null, wait = 4000
    const draw = (now) => {
      if (!reduceMotion) raf = requestAnimationFrame(draw)
      const dt = Math.min(now - last, 100)
      if (dt < 30) return // 30 кадров в секунду хватает
      last = now
      let loud = 0
      const m = meter.current
      if (on && m) {
        m.node.getByteFrequencyData(m.data)
        for (let i = 0; i < 24; i++) loud += m.data[i]
        loud /= 24 * 255
      }
      const target = on ? 2 + loud * loud * 11 : 2
      level += (target - level) * 0.3
      phase += dt * (on ? 0.005 + loud * 0.01 : 0.0018)
      // Редкий рывок: раз в 5–14 секунд, треугольный пик в случайном месте, быстро гаснет.
      wait -= dt
      if (wait <= 0 && !reduceMotion) {
        jump = { at: W * (0.25 + Math.random() * 0.5), dir: Math.random() < 0.5 ? -1 : 1, age: 0 }
        wait = 5000 + Math.random() * 9000
      }
      let spike = 0
      if (jump) {
        jump.age += dt
        spike = jump.age < 80 ? jump.age / 80 : Math.max(0, 1 - (jump.age - 80) / 350)
        if (jump.age > 430) jump = null
      }
      const at = (now / 2600) % COLORS.length
      const [c1, c2] = [COLORS[Math.floor(at)], COLORS[(Math.floor(at) + 1) % COLORS.length]]
      const color = `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * (at % 1)))})`
      x.clearRect(0, 0, W, H)
      x.beginPath()
      for (let px = 0; px <= W; px += STEP) {
        const edge = Math.sin((px / W) * Math.PI) // к краям линия сходит на нет
        let y = Math.sin(px * 0.11 + phase) * 0.7 + Math.sin(px * 0.27 - phase * 1.7) * 0.3
        y = H / 2 + y * level * edge
        if (jump) y += jump.dir * spike * (H / 2 - 3) * Math.max(0, 1 - Math.abs(px - jump.at) / 10)
        const cy = Math.max(2, Math.min(H - 2, y))
        px ? x.lineTo(px, cy) : x.moveTo(px, cy)
      }
      x.strokeStyle = color
      x.lineWidth = on ? 2 : 1.5
      x.stroke()
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [on, hidden])

  // Фоновый ролик в «Контактах» подстраивается под трек (PageVideo слушает это событие).
  const playing = () => { setOn(true); window.dispatchEvent(new CustomEvent('music', { detail: audio.current })) }

  return (
    <>
      <audio ref={audio} loop preload="none" onPlay={playing} onPause={() => setOn(false)} />
      {!hidden && (
        <button className={`waves${on ? ' is-on' : ''}`} onClick={toggle} aria-pressed={on} aria-label={on ? t.off : t.on} title={on ? t.off : t.on} data-cursor="link">
          <canvas ref={canvas} aria-hidden="true" />
        </button>
      )}
    </>
  )
}
