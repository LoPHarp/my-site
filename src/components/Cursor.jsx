import { useEffect, useRef } from 'react'
import { gsap } from '../lib/gsap.js'

export const CURSOR_MODES = [
  { id: 'blob', label: 'Пятно' },
  { id: 'cross', label: 'Прицел' },
  { id: 'trail', label: 'Сигнал' },
]

const hoverTarget = (e) => e.target?.closest?.('[data-cursor]') || null

// Три варианта курсора. Показывается один, выбранный переключателем.
export default function Cursor({ mode }) {
  const blob = useRef(null)
  const lineH = useRef(null)
  const lineV = useRef(null)
  const box = useRef(null)
  const canvas = useRef(null)

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    document.documentElement.classList.add('has-cursor')
    const m = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const onMove = (e) => { m.x = e.clientX; m.y = e.clientY }
    window.addEventListener('mousemove', onMove)
    let cleanup = () => {}

    if (mode === 'blob') {
      const el = blob.current
      const p = { x: m.x, y: m.y }
      let hover = 1
      const over = (e) => { hover = hoverTarget(e) ? 2.4 : 1 }
      window.addEventListener('mouseover', over)
      const tick = () => {
        const dx = m.x - p.x, dy = m.y - p.y
        p.x += dx * 0.2; p.y += dy * 0.2
        const speed = Math.hypot(dx, dy)
        const stretch = 1 + Math.min(speed / 45, 1.1)
        const squash = 1 / Math.sqrt(stretch)
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI
        gsap.set(el, { x: p.x, y: p.y, rotate: ang, scaleX: stretch * hover, scaleY: squash * hover })
      }
      gsap.ticker.add(tick)
      cleanup = () => { gsap.ticker.remove(tick); window.removeEventListener('mouseover', over) }
    }

    if (mode === 'cross') {
      const h = lineH.current, v = lineV.current, b = box.current
      const bx = gsap.quickTo(b, 'x', { duration: 0.35, ease: 'power3' })
      const by = gsap.quickTo(b, 'y', { duration: 0.35, ease: 'power3' })
      const bw = gsap.quickTo(b, 'width', { duration: 0.35, ease: 'power3' })
      const bh = gsap.quickTo(b, 'height', { duration: 0.35, ease: 'power3' })
      let snap = null
      const over = (e) => { snap = hoverTarget(e) }
      window.addEventListener('mouseover', over)
      const tick = () => {
        gsap.set(h, { y: m.y })
        gsap.set(v, { x: m.x })
        if (snap && snap.isConnected) {
          const r = snap.getBoundingClientRect()
          bx(r.left - 6); by(r.top - 6); bw(r.width + 12); bh(r.height + 12)
        } else {
          bx(m.x - 7); by(m.y - 7); bw(14); bh(14)
        }
      }
      gsap.ticker.add(tick)
      cleanup = () => { gsap.ticker.remove(tick); window.removeEventListener('mouseover', over) }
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
      {mode === 'blob' && <div className="cur-blob" ref={blob} />}
      {mode === 'cross' && (
        <>
          <div className="cur-line cur-line--h" ref={lineH} />
          <div className="cur-line cur-line--v" ref={lineV} />
          <div className="cur-box" ref={box} />
        </>
      )}
      {mode === 'trail' && <canvas className="cur-canvas" ref={canvas} />}
    </div>
  )
}
