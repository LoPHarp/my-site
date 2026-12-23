import { gsap, SplitText, ScrollTrigger, reduceMotion } from './gsap.js'

// Заглавные по правилам языка. CSS ошибается, когда слово разрезано на буквы: в греческом остаются лишние ударения.
export function upperText(el) {
  const { lang } = document.documentElement
  if (lang !== 'el' || getComputedStyle(el).textTransform !== 'uppercase') return
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) walk.currentNode.data = walk.currentNode.data.toLocaleUpperCase(lang)
}

// Слова через дефис можно переносить после дефиса: «Telegram-» и «инструмент» становятся отдельными кусками.
function splitHyphens(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const at = walk.currentNode.data.search(/-\S/)
    if (at >= 0) walk.currentNode.splitText(at + 1).before(document.createElement('wbr'))
  }
}

// Если самое длинное слово шире экрана, уменьшаем весь заголовок, а не рвём слово.
function fitTitle(el) {
  if (el.scrollWidth > el.clientWidth) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth / el.scrollWidth) * 10) / 10}px`
}

// Шрифт нужен до разбивки: иначе строки считаются по запасному шрифту и рвутся не там.
function fontReady(el) {
  const { fontWeight, fontFamily } = getComputedStyle(el)
  const font = document.fonts.load(`${fontWeight} 16px ${fontFamily}`, el.textContent).catch(() => {})
  return Promise.race([font, new Promise((done) => setTimeout(done, 2000))])
}

// Построчное появление крупного заголовка. Вызывать внутри useGSAP.
export function revealTitle(el, { delay = 0, scroll = false } = {}) {
  if (!el) return
  if (reduceMotion) { fontReady(el).then(() => fitTitle(el)); return }
  const ctx = gsap.context(() => {}) // вложен в контекст страницы и убирается вместе с ней
  gsap.set(el, { visibility: 'hidden' })
  fontReady(el).then(() => {
    if (!el.isConnected) return
    ctx.add(() => {
      upperText(el)
      splitHyphens(el)
      fitTitle(el)
      const split = SplitText.create(el, { type: 'lines,words,chars', mask: 'lines', linesClass: 'line', wordsClass: 'word', charsClass: 'char' })
      gsap.set(el, { visibility: 'visible' })
      gsap.from(split.chars, {
        yPercent: 110,
        rotate: 6,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.02,
        delay,
        onComplete: () => el.classList.add('is-revealed'),
        scrollTrigger: scroll ? { trigger: el, start: 'top 85%' } : undefined,
      })
    })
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

// Эффект неисправной лампы: несколько букв гаснут рывками, с «дрожащей» яркостью. Паузы между сериями 2,1-6,6 с.
export function flickerLamp(getChars) {
  let call = null
  let dead = false
  const run = () => {
    if (dead) return
    const list = Array.from(getChars())
    if (list.length) {
      const picked = [...list].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2))
      picked.forEach((ch, i) => {
        const tl = gsap.timeline({ delay: i * 0.1 })
        const steps = [[0.1, 0.1], [1, 0.07], [0.25, 0.05], [0.9, 0.12], [0.05, 0.06], [0.6, 0.03], [0.05, 0.22], [1, 0.1]]
        steps.forEach(([v, d]) => tl.set(ch, { '--lamp': v }, `+=${d}`))
      })
    }
    call = gsap.delayedCall(2.1 + Math.random() * 4.5, run)
  }
  call = gsap.delayedCall(2.6, run)
  return () => { dead = true; call?.kill() }
}
