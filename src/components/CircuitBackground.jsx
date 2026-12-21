import { useEffect, useRef } from 'react'
import { reduceMotion } from '../lib/gsap.js'

// Фон: сетка платы, по линиям бегут сигналы, плюс медленные бинарные столбцы.
export default function CircuitBackground() {
  const ref = useRef(null)

  useEffect(() => {
    const c = ref.current
    const ctx = c.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let CELL = 64
    let W = 0, H = 0, cols = 0, rows = 0
    let pulses = []
    let digits = []
    let raf

    const resize = () => {
      CELL = 64 * (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16)
      W = window.innerWidth; H = window.innerHeight
      c.width = W * dpr; c.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(W / CELL) + 1; rows = Math.ceil(H / CELL) + 1
      digits = Array.from({ length: Math.ceil(W / 90) }, (_, i) => ({
        x: i * 90 + 20, y: Math.random() * H, v: 0.15 + Math.random() * 0.25, s: Array.from({ length: 14 }, () => (Math.random() > 0.5 ? '1' : '0')),
      }))
    }
    const spawn = () => {
      const horizontal = Math.random() > 0.5
      pulses.push({
        h: horizontal,
        line: Math.floor(Math.random() * (horizontal ? rows : cols)),
        pos: Math.random() * (horizontal ? W : H),
        dir: Math.random() > 0.5 ? 1 : -1,
        speed: 1.2 + Math.random() * 2.2,
        life: 0,
        max: 150 + Math.random() * 250,
      })
    }

    const drawGrid = () => {
      ctx.strokeStyle = 'rgba(242,240,234,0.045)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 0; i < cols; i++) { ctx.moveTo(i * CELL + 0.5, 0); ctx.lineTo(i * CELL + 0.5, H) }
      for (let j = 0; j < rows; j++) { ctx.moveTo(0, j * CELL + 0.5); ctx.lineTo(W, j * CELL + 0.5) }
      ctx.stroke()
      ctx.fillStyle = 'rgba(242,240,234,0.07)'
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) ctx.fillRect(i * CELL - 1, j * CELL - 1, 3, 3)
    }

    let last = 0
    const frame = (t = 0) => {
      raf = requestAnimationFrame(frame)
      if (document.hidden || t - last < 33) return
      last = t
      ctx.clearRect(0, 0, W, H)
      drawGrid()
      ctx.font = '12px monospace'
      for (const d of digits) {
        d.y += d.v
        if (d.y > H + 14 * 16) d.y = -14 * 16
        d.s.forEach((ch, k) => {
          ctx.fillStyle = `rgba(198,255,61,${0.05 + (k / d.s.length) * 0.1})`
          ctx.fillText(ch, d.x, d.y + k * 16)
        })
        if (Math.random() < 0.02) d.s[Math.floor(Math.random() * d.s.length)] = Math.random() > 0.5 ? '1' : '0'
      }
      if (pulses.length < 14 && Math.random() < 0.06) spawn()
      pulses = pulses.filter((p) => p.life < p.max)
      for (const p of pulses) {
        p.pos += p.speed * p.dir
        p.life++
        const fade = Math.sin((p.life / p.max) * Math.PI)
        const x = p.h ? p.pos : p.line * CELL + 0.5
        const y = p.h ? p.line * CELL + 0.5 : p.pos
        const tx = p.h ? -p.dir * 70 : 0
        const ty = p.h ? 0 : -p.dir * 70
        const g = ctx.createLinearGradient(x, y, x + tx, y + ty)
        g.addColorStop(0, `rgba(198,255,61,${0.9 * fade})`)
        g.addColorStop(1, 'rgba(198,255,61,0)')
        ctx.strokeStyle = g; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + tx, y + ty); ctx.stroke()
        ctx.fillStyle = `rgba(198,255,61,${fade})`
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = `rgba(198,255,61,${0.18 * fade})`
        ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill()
      }
    }

    const staticMode = reduceMotion || window.matchMedia('(pointer: coarse)').matches
    const onResize = () => { resize(); if (staticMode) drawGrid() }
    resize()
    window.addEventListener('resize', onResize)
    if (staticMode) drawGrid(); else frame()
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize) }
  }, [])

  return <canvas className="bg-canvas" ref={ref} aria-hidden="true" />
}
