import { useEffect, useRef } from 'react'
import { gsap } from '../lib/gsap.js'

export const CURSOR_MODES = [
  { id: 'trail', label: 'Сигнал' },
  { id: 'dot', label: 'Точка' },
  { id: 'label', label: 'Подпись' },
  { id: 'sparks', label: 'Искры' },
]

const hoverTarget = (e) => e.target?.closest?.('[data-cursor]') || null

// Три варианта курсора. Показывается один, выбранный переключателем.
export default function Cursor({ mode }) {
  const dotEl = useRef(null)
  const labelEl = useRef(null)
  const chipEl = useRef(null)
  const canvas = useRef(null)

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    document.documentElement.classList.add('has-cursor')
    const m = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const onMove = (e) => { m.x = e.clientX; m.y = e.clientY }
    window.addEventListener('mousemove', onMove)
    let cleanup = () => {}

    // Точка и подпись следуют за курсором без задержки: попадать по кнопкам легко.
    if (mode === 'dot' || mode === 'label') {
      const el = mode === 'dot' ? dotEl.current : labelEl.current
      const chip = chipEl.current
      const over = (e) => {
        const t = hoverTarget(e)
        if (mode === 'dot') {
          el.classList.toggle('is-hover', !!t)
        } else if (t) {
          chip.textContent = t.dataset.label || (t.tagName === 'A' || t.tagName === 'BUTTON' ? 'открыть' : '')
          chip.classList.toggle('is-on', !!chip.textContent)
        } else chip.classList.remove('is-on')
      }
      window.addEventListener('mouseover', over)
      const tick = () => { gsap.set(el, { x: m.x, y: m.y }) }
      gsap.ticker.add(tick)
      cleanup = () => { gsap.ticker.remove(tick); window.removeEventListener('mouseover', over) }
    }

    if (mode === 'sparks') {
      const c = canvas.current
      const ctx = c.getContext('2d')
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const resize = () => {
        c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      resize()
      window.addEventListener('resize', resize)
      const parts = []
      let last = { x: m.x, y: m.y }
      const tick = () => {
        const d = Math.hypot(m.x - last.x, m.y - last.y)
        if (d > 3) {
          for (let i = 0; i < Math.min(4, 1 + d / 12); i++)
            parts.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 2.2, vy: (Math.random() - 0.5) * 2.2 + 0.4, life: 0, max: 30 + Math.random() * 30 })
          last = { x: m.x, y: m.y }
        }
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]
          p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life++
          if (p.life > p.max) { parts.splice(i, 1); continue }
          const k = 1 - p.life / p.max
          ctx.fillStyle = `rgba(198,255,61,${k})`
          ctx.shadowColor = '#c6ff3d'; ctx.shadowBlur = 8 * k
          ctx.fillRect(p.x, p.y, 2.5 * k + 0.5, 2.5 * k + 0.5)
        }
        ctx.shadowBlur = 0
        ctx.fillStyle = '#c6ff3d'
        ctx.beginPath(); ctx.arc(m.x, m.y, 3.5, 0, Math.PI * 2); ctx.fill()
      }
      gsap.ticker.add(tick)
      cleanup = () => { gsap.ticker.remove(tick); window.removeEventListener('resize', resize) }
    }

    if (mode === 'trail') {
      const c = canvas.current
      const ctx = c.getContext('2d')
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const resize = () => {
        c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      resize()
      window.addEventListener('resize', resize)
      const pts = []
      let last = { x: m.x, y: m.y }
      const tick = () => {
        // Дорожка из прямых углов: сначала по горизонтали, потом по вертикали.
        if (Math.abs(m.x - last.x) + Math.abs(m.y - last.y) > 14) {
          pts.push({ x: m.x, y: last.y, t: performance.now() }, { x: m.x, y: m.y, t: performance.now() })
          last = { x: m.x, y: m.y }
        }
        const now = performance.now()
        while (pts.length && now - pts[0].t > 900) pts.shift()
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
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
      }
      gsap.ticker.add(tick)
      cleanup = () => { gsap.ticker.remove(tick); window.removeEventListener('resize', resize) }
    }

    return () => {
      cleanup()
      window.removeEventListener('mousemove', onMove)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [mode])

  return (
    <div className="cursor-layer" aria-hidden="true">
      {mode === 'dot' && <div className="cur-dot" ref={dotEl}><i /></div>}
      {mode === 'label' && (
        <div className="cur-label" ref={labelEl}>
          <i />
          <span ref={chipEl} />
        </div>
      )}
      {(mode === 'trail' || mode === 'sparks') && <canvas className="cur-canvas" ref={canvas} />}
    </div>
  )
}
