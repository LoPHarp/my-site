import { useEffect, useRef } from 'react'
import { gsap } from '../lib/gsap.js'

const hoverTarget = (e) => e.target?.closest?.('[data-cursor]') || null

// Курсор «сигнал»: точка с ломаным светящимся следом. На кнопках рядом «печатается» подпись, как строка кода.
export default function Cursor() {
  const canvas = useRef(null)
  const chip = useRef(null)

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    document.documentElement.classList.add('has-cursor')
    const m = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const onMove = (e) => { m.x = e.clientX; m.y = e.clientY }
    window.addEventListener('mousemove', onMove)

    const c = canvas.current
    const ctx = c.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Печатающаяся подпись.
    const el = chip.current
    const typer = { n: 0 }
    let tween = null
    let current = null
    const over = (e) => {
      const t = hoverTarget(e)
      const text = t ? t.dataset.label || (t.tagName === 'A' || t.tagName === 'BUTTON' ? 'открыть' : '') : ''
      if (text === current) return
      current = text
      tween?.kill()
      if (!text) { el.classList.remove('is-on'); el.firstChild.textContent = ''; return }
      el.classList.add('is-on')
      typer.n = 0
      tween = gsap.to(typer, {
        n: text.length, duration: 0.16, ease: 'none',
        onUpdate: () => { el.firstChild.textContent = text.slice(0, Math.round(typer.n)) },
      })
    }
    window.addEventListener('mouseover', over)

    const pts = []
    let last = { x: m.x, y: m.y }
    const tick = () => {
      if (Math.abs(m.x - last.x) + Math.abs(m.y - last.y) > 14) {
        pts.push({ x: m.x, y: last.y, t: performance.now() }, { x: m.x, y: m.y, t: performance.now() })
        last = { x: m.x, y: m.y }
      }
      const now = performance.now()
      while (pts.length && now - pts[0].t > 900) pts.shift()
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i]
        const k = 1 - (now - b.t) / 900
        ctx.strokeStyle = `rgba(198,255,61,${Math.max(k, 0)})`
        ctx.shadowColor = '#c6ff3d'; ctx.shadowBlur = 10 * k
        ctx.lineWidth = 1 + 2 * k
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
      }
      ctx.shadowBlur = 0
      ctx.fillStyle = '#c6ff3d'
      ctx.beginPath(); ctx.arc(m.x, m.y, 4, 0, Math.PI * 2); ctx.fill()
      el.style.transform = `translate(${m.x + 14}px, ${m.y + 12}px)`
    }
    gsap.ticker.add(tick)

    return () => {
      gsap.ticker.remove(tick)
      tween?.kill()
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseover', over)
      window.removeEventListener('resize', resize)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [])

  return (
    <div className="cursor-layer" aria-hidden="true">
      <canvas className="cur-canvas" ref={canvas} />
      <div className="cur-chip" ref={chip}>
        <span />
        <b />
      </div>
    </div>
  )
}
