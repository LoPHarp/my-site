import { gsap, SplitText, ScrollTrigger, reduceMotion } from './gsap.js'

// Построчное появление крупного заголовка. Вызывать внутри useGSAP.
export function revealTitle(el, { delay = 0, scroll = false } = {}) {
  if (!el) return
  if (reduceMotion) return
  const split = SplitText.create(el, { type: 'lines,words,chars', mask: 'lines', linesClass: 'line', charsClass: 'char' })
  gsap.from(split.chars, {
    yPercent: 110,
    rotate: 6,
    duration: 1,
    ease: 'expo.out',
    stagger: 0.02,
    delay,
    scrollTrigger: scroll ? { trigger: el, start: 'top 85%' } : undefined,
  })
}

// Плавное появление блоков с [data-reveal] при скролле. Вызывать внутри useGSAP с scope.
export function revealBlocks(scope) {
  if (reduceMotion) return
  const items = scope.querySelectorAll('[data-reveal]')
  items.forEach((el) => {
    gsap.from(el, {
      y: 60,
      opacity: 0,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    })
  })
}

// Параллакс: элементы с [data-speed] смещаются при скролле (speed — доля от высоты экрана).
export function parallax(scope) {
  if (reduceMotion) return
  scope.querySelectorAll('[data-speed]').forEach((el) => {
    const s = parseFloat(el.dataset.speed)
    gsap.to(el, {
      yPercent: s * 100,
      ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    })
  })
}

// Прорисовка SVG-путей при скролле. Пути с [data-draw].
export function drawPaths(scope, trigger, { scrub = 1, start = 'top 70%', end = 'bottom 40%' } = {}) {
  const paths = scope.querySelectorAll('[data-draw]')
  paths.forEach((p) => {
    const len = p.getTotalLength()
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: reduceMotion ? 0 : len })
  })
  if (reduceMotion) return
  const tl = gsap.timeline({ scrollTrigger: { trigger, start, end, scrub } })
  paths.forEach((p, i) => tl.to(p, { strokeDashoffset: 0, ease: 'none', duration: 1 }, i * 0.35))
  return tl
}

export { ScrollTrigger }

// Эффект «перебоя питания»: две-три случайные буквы моргают, как неисправная неоновая лампа.
export function flickerLamp(chars) {
  const list = Array.from(chars)
  if (!list.length) return
  let alive = true
  const run = () => {
    if (!alive) return
    const picked = [...list].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2))
    picked.forEach((ch, i) => {
      const tl = gsap.timeline({ delay: i * 0.08 })
      const off = { opacity: 0.12, textShadow: 'none' }
      const on = { opacity: 1, textShadow: '0 0 40px rgba(198,255,61,0.45)' }
      tl.set(ch, off).set(ch, on, '+=0.06').set(ch, off, '+=0.05').set(ch, on, '+=0.12')
        .set(ch, off, '+=0.04').set(ch, on, '+=0.03').set(ch, off, '+=0.2').set(ch, on, '+=0.09')
    })
    gsap.delayedCall(1.4 + Math.random() * 3, run)
  }
  gsap.delayedCall(2.4, run)
  return () => { alive = false }
}
