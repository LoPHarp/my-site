import { useRef } from 'react'
import { gsap, SplitText, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle, flickerLamp } from '../lib/effects.js'

const SYMBOLS = '{}[]()<>/\\;:=+-*&|!?#01$%'
const rnd = () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]

export const TITLE_MODES = [
  { id: 'base', label: 'Текстура кода' },
  { id: 'code', label: 'Буквы из символов' },
  { id: 'typed', label: 'Печать и компиляция' },
  { id: 'scatter', label: 'Рассыпание' },
]

// Заменяет символ на «шум» несколько кадров, потом возвращает настоящий.
function scramble(el, finalChar, { frames = 10, delay = 0, onDone } = {}) {
  let i = 0
  gsap.delayedCall(delay, function step() {
    if (i >= frames) { el.textContent = finalChar; onDone?.(); return }
    el.textContent = rnd()
    i++
    gsap.delayedCall(0.035, step)
  })
}

export default function HeroTitle({ mode }) {
  const root = useRef(null)
  const canvas = useRef(null)
  const typer = useRef(null)

  useGSAP(() => {
    const h1 = root.current.querySelector('h1')
    const lamp = () => !reduceMotion && flickerLamp(h1.querySelectorAll('.grad .char'))

    if (reduceMotion) return

    if (mode === 'base' || mode === 'scatter') {
      revealTitle(h1, { delay: 0.95 })
      lamp()
    }

    if (mode === 'scatter') {
      const chars = Array.from(h1.querySelectorAll('.char:not(.grad .char)'))
      gsap.delayedCall(2.2, () => {
        chars.forEach((c) => { c.style.width = `${c.getBoundingClientRect().width}px`; c.style.textAlign = 'center' })
      })
      const hit = (i) => {
        const c = chars[i]
        if (!c || c._busy) return
        c._busy = true
        const orig = c.dataset.o || (c.dataset.o = c.textContent)
        gsap.to(c, { x: gsap.utils.random(-50, 50), y: gsap.utils.random(-60, 30), rotate: gsap.utils.random(-40, 40), duration: 0.25, ease: 'power2.out' })
        scramble(c, orig, { frames: 12, onDone: () => { c._busy = false } })
        gsap.to(c, { x: 0, y: 0, rotate: 0, duration: 0.7, delay: 0.3, ease: 'elastic.out(1,0.6)' })
      }
      chars.forEach((c, i) => c.addEventListener('mouseenter', () => { hit(i); hit(i - 1); hit(i + 1) }))
    }

    if (mode === 'typed') {
      const line = typer.current
      const split = SplitText.create(h1, { type: 'lines,words,chars', mask: 'lines', linesClass: 'line', charsClass: 'char' })
      const all = split.chars
      const originals = all.map((c) => c.textContent)
      all.forEach((c) => { c.style.opacity = 0 })
      const msg1 = '> build --title'
      const msg2 = '✓ compiled'
      const o = { n: 0 }
      const tl = gsap.timeline({ delay: 0.9 })
      tl.set(line, { opacity: 1 })
        .to(o, { n: msg1.length, duration: 0.7, ease: 'none', onUpdate: () => { line.firstChild.textContent = msg1.slice(0, Math.round(o.n)) } })
        .add(() => { line.firstChild.textContent = msg2 }, '+=0.15')
        .add(() => {
          all.forEach((c) => { c.style.width = `${c.getBoundingClientRect().width}px`; c.style.textAlign = 'center' })
          all.forEach((c, i) => {
            gsap.set(c, { opacity: 1 })
            scramble(c, originals[i], { frames: 8 + Math.floor(Math.random() * 10), delay: i * 0.025 })
          })
        }, '+=0.25')
        .to(line, { opacity: 0, duration: 0.4 }, '+=0.3')
        .add(() => h1.classList.add('is-revealed'))
      lamp()
    }

    if (mode === 'code') {
      let dead = false
      let stop = () => {}
      document.fonts.ready.then(() => { if (!dead) stop = initCode() })
      const initCode = () => {
      const c = canvas.current
      const ctx = c.getContext('2d')
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const split = SplitText.create(h1, { type: 'lines,words,chars', mask: 'lines', linesClass: 'line', charsClass: 'char' })
      const white = split.chars.filter((ch) => !ch.closest('.grad'))
      const box = h1.getBoundingClientRect()
      c.width = box.width * dpr; c.height = box.height * dpr
      c.style.width = `${box.width}px`; c.style.height = `${box.height}px`
      // Маска из реальных букв: рисуем их там, где они стоят в вёрстке.
      const mask = document.createElement('canvas')
      mask.width = c.width; mask.height = c.height
      const mx = mask.getContext('2d')
      mx.scale(dpr, dpr)
      mx.fillStyle = '#fff'; mx.textAlign = 'center'; mx.textBaseline = 'middle'
      white.forEach((ch) => {
        const r = ch.getBoundingClientRect()
        const cs = getComputedStyle(ch)
        mx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        mx.lineWidth = 2; mx.strokeStyle = "#fff"; mx.lineJoin = "round"
        const tx = r.left - box.left + r.width / 2, ty = r.top - box.top + r.height * 0.53
        mx.fillText(ch.textContent.toUpperCase(), tx, ty); mx.strokeText(ch.textContent.toUpperCase(), tx, ty)
      })
      const CELL = 6
      const cols = Math.ceil(box.width / CELL), rows = Math.ceil(box.height / CELL)
      const data = mx.getImageData(0, 0, mask.width, mask.height).data
      const cells = []
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const px = Math.min(Math.floor((i * CELL + CELL / 2) * dpr), mask.width - 1)
        const py = Math.min(Math.floor((j * CELL + CELL / 2) * dpr), mask.height - 1)
        if (data[(py * mask.width + px) * 4 + 3] > 90) cells.push({ x: i * CELL, y: j * CELL, ch: rnd(), t: 0 })
      }
      white.forEach((ch) => { ch.style.visibility = 'hidden' })
      h1.classList.add('is-revealed')
      const prog = { p: 0 }
      gsap.to(prog, { p: 1, duration: 1.6, delay: 0.95, ease: 'power2.inOut' })
      const draw = () => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, box.width, box.height)
        ctx.font = `800 ${CELL + 4}px ui-monospace, Menlo, Consolas, monospace`
        ctx.textBaseline = 'top'
        const front = prog.p * (box.width + 120)
        for (const cell of cells) {
          if (cell.x > front) continue
          const near = front - cell.x < 100
          if (near || Math.random() < 0.004) cell.ch = rnd()
          const lit = 1
          ctx.fillStyle = near ? `rgba(198,255,61,${lit})` : `rgba(246,244,238,${lit})`
          ctx.fillText(cell.ch, cell.x, cell.y)
        }
      }
      gsap.ticker.add(draw)
      lamp()
      return () => gsap.ticker.remove(draw)
      }
      return () => { dead = true; stop() }
    }
  }, { scope: root, dependencies: [mode] })

  return (
    <div className={`title-wrap t--${mode}`} ref={root}>
      <h1 className="display hero__title" aria-label="Делаю то, что работает красиво">
        Делаю то, что работает <span className="grad">красиво</span>
      </h1>
      {mode === 'code' && <canvas className="title-canvas" ref={canvas} aria-hidden="true" />}
      {mode === 'typed' && <div className="title-typer" ref={typer} aria-hidden="true"><span /><b /></div>}
    </div>
  )
}
