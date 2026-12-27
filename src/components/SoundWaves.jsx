import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media, useText } from '../lib/i18n.js'

// Волны в углу. Без музыки еле дышат, по нажатию включают трек и танцуют под его громкость и низы.
// hidden: на страницах со своим звуком и своей 3D-сценой кнопки нет, музыка встаёт на паузу.
const WAVES = [['#c6ff3d', 1, 1], ['#4fd8ff', 1.6, -1.3], ['#ff9a3d', 2.3, 0.8]] // цвет, частота, скорость
const W = 72
const H = 36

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
    let raf, last = 0, phase = 0, level = 0
    const draw = (now) => {
      if (!reduceMotion) raf = requestAnimationFrame(draw)
      const dt = Math.min(now - last, 100)
      if (!on && dt < 50) return // в покое хватает 20 кадров в секунду
      last = now
      let loud = 0
      const m = meter.current
      if (on && m) {
        m.node.getByteFrequencyData(m.data)
        for (let i = 0; i < 24; i++) loud += m.data[i]
        loud /= 24 * 255
      }
      const target = on ? 0.35 + loud * loud * 1.3 : 0.14
      level += (target - level) * 0.25
      phase += dt * (on ? 0.007 + loud * 0.012 : 0.0016)
      x.clearRect(0, 0, W, H)
      WAVES.forEach(([color, freq, speed], n) => {
        x.beginPath()
        for (let px = 0; px <= W; px += 2) {
          const edge = Math.sin((px / W) * Math.PI) // к краям волна сходит на нет
          const y = H / 2 + Math.sin((px / W) * Math.PI * 2 * freq + phase * speed + n * 2) * edge * Math.min(level, 1) * (H / 2 - 2)
          px ? x.lineTo(px, y) : x.moveTo(px, y)
        }
        x.strokeStyle = color
        x.globalAlpha = on ? 0.95 : n ? 0.35 : 0.75
        x.lineWidth = on ? 2 : 1.4
        x.stroke()
      })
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
