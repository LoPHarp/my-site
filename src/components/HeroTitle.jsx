import { useRef } from 'react'
import { gsap, SplitText, useGSAP, reduceMotion } from '../lib/gsap.js'
import { flickerLamp, upperText } from '../lib/effects.js'
import { useText } from '../lib/i18n.js'

const SYMBOLS = '{}[]()<>/\\;:=+-*&|!?#01$%'
const rnd = () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]

// Лёгкая версия для телефонов: белая часть печатается как в консоли, зелёные буквы загораются вразнобой, потом мерцают.
function ConsoleTitle() {
  const { title: FIRST, titleAccent: SECOND } = useText('site').home
  const root = useRef(null)
  const a = useRef(null)
  const caret = useRef(null)
  const grad = useRef(null)
  useGSAP(() => {
    const letters = Array.from(root.current.querySelectorAll('.lamp-letter'))
    if (reduceMotion) { caret.current.style.display = 'none'; grad.current.style.visibility = 'visible'; a.current.textContent = FIRST; letters.forEach((l) => l.style.setProperty('--lamp', 1)); return }
    const o = { n: 0 }
    const tl = gsap.timeline({ delay: 0.6 })
    tl.to(o, { n: FIRST.length, duration: 1.5, ease: 'none', onUpdate: () => { a.current.textContent = FIRST.slice(0, Math.round(o.n)) } })
    tl.add(() => { caret.current.style.display = 'none'; grad.current.style.visibility = 'visible' })
    // Буквы загораются в случайном порядке с «дрожью» яркости.
    const order = [...letters].sort(() => Math.random() - 0.5)
    order.forEach((l, i) => {
      const t = 0.15 * i
      tl.set(l, { '--lamp': 1 }, `>+${i === 0 ? 0.2 : 0.12}`)
      tl.set(l, { '--lamp': 0.3 }, '>+0.05').set(l, { '--lamp': 1 }, '>+0.07')
    })
    // Когда всё загорелось — одно общее моргание.
    tl.set(letters, { '--lamp': 0.15 }, '>+0.3').set(letters, { '--lamp': 1 }, '>+0.09')
    tl.add(() => { stop = flickerLamp(() => letters) })
    let stop = () => {}
    return () => stop()
  }, { scope: root })
  return (
    <div className="title-wrap" ref={root}>
      <h1 className="display hero__title hero__title--console" aria-label={`${FIRST} ${SECOND}`}>
        <span ref={a} aria-hidden="true" /><i ref={caret} className="console-caret" aria-hidden="true">_</i>
        <span ref={grad} className="grad grad--console" style={{ visibility: 'hidden' }} aria-hidden="true">
          {SECOND.split('').map((ch, i) => <span className="lamp-letter" key={i}>{ch}</span>)}
        </span>
      </h1>
    </div>
  )
}

export default function HeroTitle() {
  const lite = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  return lite ? <ConsoleTitle /> : <CodeTitle />
}

function CodeTitle() {
  const mode = 'code'
  const { title, titleAccent } = useText('site').home
  const root = useRef(null)
  const canvas = useRef(null)

  useGSAP(() => {
    const h1 = root.current.querySelector('h1')

    if (reduceMotion) { h1.classList.add('is-revealed'); return }

    if (mode === 'code') {
      let dead = false
      let stop = () => {}
      const stopLamp = flickerLamp(() => h1.querySelectorAll('.grad .char'))
      let timer = null
      const onResize = () => {
        clearTimeout(timer)
        timer = setTimeout(() => { if (dead) return; stop(); stop = initCode(true) }, 250)
      }
      const { fontWeight, fontFamily } = getComputedStyle(h1)
      document.fonts.load(`${fontWeight} 16px ${fontFamily}`, title).then(() => document.fonts.ready).then(() => { if (!dead) { stop = initCode(false); window.addEventListener('resize', onResize) } })
      const initCode = (skipIntro) => {
      const c = canvas.current
      const ctx = c.getContext('2d')
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      upperText(h1)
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
      const CELL = 6 * (parseFloat(getComputedStyle(document.documentElement).fontSize) / 16)
      const cols = Math.ceil(box.width / CELL), rows = Math.ceil(box.height / CELL)
      const data = mx.getImageData(0, 0, mask.width, mask.height).data
      const cells = []
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const px = Math.min(Math.floor((i * CELL + CELL / 2) * dpr), mask.width - 1)
        const py = Math.min(Math.floor((j * CELL + CELL / 2) * dpr), mask.height - 1)
        if (data[(py * mask.width + px) * 4 + 3] > 90) cells.push({ x: i * CELL, y: j * CELL, s: Math.floor(Math.random() * SYMBOLS.length) })
      }
      // Атлас символов в двух цветах: рисуем drawImage вместо fillText (в разы дешевле).
      const GS = Math.ceil(CELL * 2 * dpr)
      const atlas = document.createElement('canvas')
      atlas.width = GS * SYMBOLS.length; atlas.height = GS * 2
      const ax = atlas.getContext('2d')
      ax.font = `800 ${CELL * 1.67 * dpr}px ui-monospace, Menlo, Consolas, monospace`
      ax.textBaseline = 'top'
      for (let k = 0; k < SYMBOLS.length; k++) {
        ax.fillStyle = 'rgb(246,244,238)'; ax.fillText(SYMBOLS[k], k * GS, 0)
        ax.fillStyle = 'rgb(198,255,61)'; ax.fillText(SYMBOLS[k], k * GS, GS)
      }
      white.forEach((ch) => { ch.style.visibility = 'hidden' })
      h1.classList.add('is-revealed')
      const prog = { p: skipIntro ? 1 : 0 }
      if (!skipIntro) gsap.to(prog, { p: 1, duration: 1.6, delay: 0.95, ease: 'power2.inOut' })
      let visible = true
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
      io.observe(h1)
      let lastDraw = 0
      const draw = (time) => {
        const now = time * 1000
        const intro = prog.p < 1
        if (!visible || now - lastDraw < (intro ? 40 : 110)) return
        lastDraw = now
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, c.width, c.height)
        const front = prog.p * (box.width + 120)
        const n = SYMBOLS.length
        for (const cell of cells) {
          if (cell.x > front) continue
          const near = front - cell.x < 100
          if (near || Math.random() < 0.02) cell.s = Math.floor(Math.random() * n)
          ctx.drawImage(atlas, cell.s * GS, near ? GS : 0, GS, GS, cell.x * dpr, cell.y * dpr, GS, GS)
        }
      }
      gsap.ticker.add(draw)
      return () => { gsap.ticker.remove(draw); io.disconnect(); ctx.clearRect(0, 0, c.width, c.height); split.revert() }
      }
      return () => { dead = true; stopLamp(); clearTimeout(timer); window.removeEventListener('resize', onResize); stop() }
    }
  }, { scope: root })

  return (
    <div className={`title-wrap t--${mode}`} ref={root}>
      <h1 className="display hero__title" aria-label={`${title} ${titleAccent}`}>
        {title} <span className="grad">{titleAccent}</span>
      </h1>
      <canvas className="title-canvas" ref={canvas} aria-hidden="true" />
    </div>
  )
}
