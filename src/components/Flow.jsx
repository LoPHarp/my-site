import { useRef, useState } from 'react'
import TLink from './TLink.jsx'
import { media, useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { createSparks } from '../lib/sparks.js'
import { createMorph } from '../lib/morph.js'

// Главная: сцена Telegram Мультитула. Окно режется на квадратики, из них собираются парсер и рассыльщик,
// после работы каждая их клетка становится числом, числа перемешиваются и складываются в окно Мультитула, и внутри проходит один заказ, идёт рассылка и подключается Claude.
// Играет сама, от прокрутки не зависит. Всё считается от времени шкалы, поэтому сцену можно перематывать.
const base = import.meta.env.BASE_URL
const PARSER = `${base}parser/home-1600.webp`
const SENDER = `${base}sender/calendar-1600.webp`
const MULTI = `${base}multitool/look-wide-1600.webp`
const icon = (id) => `${base}multitool/icon-${id}.webp`

// Размеры сцены в её собственных точках: широкая для компьютера, высокая для телефона.
const LAYOUTS = {
  wide: {
    w: 1600, h: 900,
    parser: { x: 70, y: 276, w: 640, h: 380, tilt: 16 }, sender: { x: 890, y: 270, w: 640, h: 400, tilt: -16 },
    multi: { x: 332, y: 256, w: 936, h: 527 }, tiles: [8, 6],
    grid: [64, 36], half: [48, 24], cell: 18,
    desk: { x: 40, y: 256 }, side: { x: 1012, y: 262, w: 548 },
    bubbles: { fromX: -320, y: [290, 355, 420, 490, 555] },
  },
  tall: {
    w: 720, h: 1260,
    parser: { x: 60, y: 282, w: 600, h: 356, tilt: 0 }, sender: { x: 60, y: 722, w: 600, h: 375, tilt: 0 },
    multi: { x: 20, y: 480, w: 680, h: 383 }, tiles: [6, 4],
    grid: [36, 20], half: [24, 15], cell: 30,
    desk: { x: 20, y: 268 }, side: { x: 30, y: 682, w: 660 },
    bubbles: { fromX: -340, y: [290, 355, 420, 490, 560] },
  },
}
// Значки разделов в левой полосе окна Мультитула (доли ширины и высоты картинки).
const SPOT = { parser: [0.016, 0.072], sender: [0.016, 0.125], reply: [0.016, 0.177], claude: [0.016, 0.227] }
const COLOR = { parser: '#d9a05f', sender: '#9b87ff', reply: '#6b9bfa', claude: '#e8825a' }
// Одинаковый «случай» при каждом проигрывании.
const rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

// Секунды, на которых что-то происходит.
const T = {
  lines: 0.5, cut: 2.5, halves: 4.6, work: 5.2, melt: 10, mixed: 14.75, whole: 16.4, desk: 16.9,
  found: 17.6, answer: 19.8, yes: 22, mail: 24.6, claude: 29.2, home: 34.7, end: 35.9,
}
// Струи кода: из какого значка, в какой блок и когда.
const STREAMS = [
  { from: 'parser', to: '.scene__found', at: T.found, plate: '#1a2030', edge: '#d9a05f', round: [22, 22, 22, 6], build: 0.9, text: 0.9 },
  { from: 'reply', to: '.scene__answer', at: T.answer, plate: '#22335e', edge: '#6b9bfa', round: [22, 22, 6, 22], build: 0.9, text: 0.9 },
  { from: 'reply', to: '.scene__yes', at: T.yes, plate: '#133022', edge: '#4ade80', round: [22, 22, 22, 6], build: 0.9, text: 0.6 },
  { from: 'sender', to: '.scene__mail', at: T.mail, plate: '#15141f', edge: '#9b87ff', round: [24, 24, 24, 24], build: 1.1, text: 1.3 },
  { from: 'claude', to: '.scene__claude', at: T.claude, plate: '#1f1512', edge: '#e8825a', round: [24, 24, 24, 24], build: 1.1, text: 1 },
]
const FLY = 0.75
// Каждая буква отдельно: она видна только после того, как на её место прилетел символ.
const coded = (text) => text.split(/(\s+)/).map((word, w) => (/^\s+$/.test(word) || !word ? word : (
  <span key={w} className="scene__word">{[...word].map((ch, i) => <span key={i} className="scene__ch">{ch}</span>)}</span>
)))

export default function Flow() {
  const root = useRef(null)
  const api = useRef(null)
  const texts = useText()
  const t = texts.site.home.scene
  const [tall] = useState(() => window.matchMedia('(max-width: 759px)').matches)
  const L = LAYOUTS[tall ? 'tall' : 'wide']
  const [cols, rows] = L.tiles
  const tw = L.multi.w / cols
  const th = L.multi.h / rows

  useGSAP(() => {
    const el = root.current
    const q = (s) => el.querySelector(s)
    const all = (s) => gsap.utils.toArray(el.querySelectorAll(s))
    const stage = q('.scene__stage')
    const sparks = createSparks(q('.scene__sparks'), { light: tall })
    const morph = createMorph(q('.scene__morph'), { w: L.w, h: L.h, light: tall })
    let pictures = null
    let view = { s: 1, x: 0, y: 0 }

    const fit = () => {
      const { width, height } = el.getBoundingClientRect()
      const s = Math.min(width / L.w, height / L.h)
      view = { s, x: (width - L.w * s) / 2, y: (height - L.h * s) / 2 }
      gsap.set(stage, { x: view.x, y: view.y, scale: s })
      sparks.resize(width, height)
      morph?.resize(s)
      draw()
    }

    const mid = { x: L.w / 2, y: L.multi.y + L.multi.h / 2 }
    // Где на сцене сейчас значок раздела: окно Мультитула уже переехало на рабочее место.
    const spot = (name) => ({ x: L.desk.x + SPOT[name][0] * L.multi.w, y: L.desk.y + SPOT[name][1] * L.multi.h })
    // Место элемента на сцене без учёта анимаций.
    const place = (n) => {
      let x = n.offsetWidth / 2
      let y = n.offsetHeight / 2
      const [w, h] = [n.offsetWidth, n.offsetHeight]
      for (let p = n; p && p !== stage; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop }
      return { x, y, w, h }
    }
    const area = (sel) => place(q(sel))
    const streams = STREAMS.map((st) => {
      const chars = all(`${st.to} .scene__ch`)
      return { ...st, chars, first: st.at + FLY + st.build * 0.45, step: st.text / chars.length, n: -1 }
    })
    // Частицы раскладываются по местам заново, когда готовы картинки и шрифты.
    const scatter = () => {
      if (!morph || !pictures) return
      morph.clear()
      const [a, b, whole] = pictures
      morph.merge({
        from: [{ ...L.parser, img: a, color: '#ffab4a', tall }, { ...L.sender, img: b, color: '#a98bff', tall }],
        to: { ...L.multi, img: whole }, grid: L.grid, half: L.half, start: T.melt, land: T.mixed, end: T.whole,
      })
      streams.forEach((st) => {
        const b = area(st.to)
        morph.message({
          from: spot(st.from), box: { x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h }, cell: L.cell,
          letters: st.chars.map((c, i) => ({ ...place(c), size: parseFloat(getComputedStyle(c).fontSize), at: st.first + i * st.step })),
          color: st.edge, plate: st.plate, round: st.round, start: st.at, fly: FLY, build: st.build,
        })
      })
    }
    const draw = () => {
      const now = tl ? tl.time() : 0
      sparks.clear(view)
      morph?.draw(now)
      if (now > T.work && now < T.melt - 0.5) {
        sparks.stream(now, { x: -20, y: L.parser.y + L.parser.h / 2 }, { x: L.parser.x + 40, y: L.parser.y + L.parser.h / 2 }, COLOR.parser, tall ? 12 : 30)
        sparks.stream(now, { x: L.sender.x + L.sender.w - 40, y: L.sender.y + L.sender.h / 2 }, { x: L.w + 20, y: L.sender.y + L.sender.h / 2 }, COLOR.sender, tall ? 12 : 30)
      }
      for (const st of streams) {
        // Отсюда вылетают символы.
        const a = spot(st.from)
        sparks.pulse(now - st.at + 0.35, a.x, a.y, COLOR[st.from])
        // Буква загорается, когда прилетел её символ.
        const n = Math.max(0, Math.min(st.chars.length, Math.ceil((now - st.first) / st.step)))
        if (n === st.n) continue
        st.n = n
        st.chars.forEach((c, i) => c.classList.toggle('scene__ch--off', i >= n))
      }
      // Claude настраивает разделы программы по очереди.
      ;['parser', 'sender', 'reply'].forEach((name, i) => {
        const age = now - (T.claude + 2.3 + i * 0.8)
        if (age < -0.1 || age > 1.6) return
        const b = spot(name)
        const card = area('.scene__claude')
        sparks.codeStream(age, { x: card.x - card.w / 2 + 40, y: card.y - card.h / 2 + 40 }, b, COLOR.claude, { count: tall ? 16 : 28, fly: 0.6, spread: { x: 20, y: 20 } })
        sparks.pulse(age - 0.6, b.x, b.y, COLOR.claude)
      })
    }

    // Квадратик на трёх местах: в окне Мультитула (в центре или сбоку) и в своей половинке.
    const inMulti = (i, box) => ({ x: box.x + (i % cols) * tw, y: box.y + Math.floor(i / cols) * th, scaleX: 1, scaleY: 1 })
    const inHalf = (i) => {
      const half = cols / 2
      const c = i % cols
      const w = c < half ? L.parser : L.sender
      const sx = w.w / half / tw
      const sy = w.h / rows / th
      return { x: w.x + (c % half) * (w.w / half) + (tw * sx - tw) / 2, y: w.y + Math.floor(i / cols) * (w.h / rows) + (th * sy - th) / 2, scaleX: sx, scaleY: sy }
    }

    const tl = gsap.timeline({ paused: true, onUpdate: draw, defaults: { ease: 'power3.out' } })
    const tiles = all('.scene__tile')
    const multi = q('.scene__multi')
    gsap.set(multi, { x: 0, y: 0 })
    gsap.set(all('.scene__win, .scene__msg, .scene__ad, .scene__tag, .scene__label, .scene__card, .scene__plate, .scene__replay, .scene__tiles, .scene__winglow, .scene__task, .scene__slot, .scene__slot i'), { autoAlpha: 0 })

    gsap.set(all('.scene__slot em'), { scaleX: 0 })

    // 1. По окну проводятся линии разреза: вдоль сверху, поперёк навстречу друг другу. Подсветка тем временем уходит в них.
    const glow = q('.scene__glow')
    tl.fromTo(glow, { opacity: 0.6 }, { opacity: 0, duration: 1.7, ease: 'sine.inOut' }, T.lines)
      .fromTo(q('.scene__frame'), { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'sine.inOut' }, T.lines + 0.5)
    all('.scene__line').forEach((line, i) => {
      const head = line.nextSibling
      const down = i < cols - 1
      const n = down ? i : i - (cols - 1)
      const back = !down && n % 2 === 1
      const at = T.lines + (down ? n * 0.07 : 0.55 + n * 0.1)
      const move = { duration: 0.85, ease: 'power2.inOut' }
      const [axis, long, scale] = down ? ['y', L.multi.h, 'scaleY'] : ['x', L.multi.w, 'scaleX']
      tl.fromTo(line, { [scale]: 0 }, { [scale]: 1, ...move }, at)
        .fromTo(head, { [axis]: 0 }, { [axis]: back ? -long : long, ...move }, at)
        .fromTo(head, { opacity: 0 }, { opacity: 1, duration: 0.15 }, at)
        .to(head, { opacity: 0, duration: 0.25 }, at + 0.68)
    })

    // 2. Квадратики спокойно расходятся по линиям и собираются в два приложения.
    tl.set(q('.scene__tiles'), { autoAlpha: 1 }, T.cut)
      .set(multi, { autoAlpha: 0 }, T.cut)
      .set(q('.scene__lines'), { autoAlpha: 0 }, T.cut)
    tiles.forEach((tile, i) => {
      const a = inMulti(i, L.multi)
      const b = inHalf(i)
      const d = Math.hypot((a.x + tw / 2 - mid.x) / L.multi.w, (a.y + th / 2 - mid.y) / L.multi.h) * 0.35 + rnd(i, 2) * 0.06
      const edge = tile.querySelector('.scene__edge')
      const [from, left, right] = tile.querySelectorAll('.scene__face')
      const to = i % cols < cols / 2 ? left : right
      tl.set(tile, a, 0)
        .set(edge, { opacity: 1 }, T.cut)
        .to(tile, { x: a.x + (a.x + tw / 2 - mid.x) * 0.2 + (rnd(i, 3) - 0.5) * 30, y: a.y + (a.y + th / 2 - mid.y) * 0.2 + (rnd(i, 4) - 0.5) * 30, rotation: (rnd(i, 5) - 0.5) * 22, scaleX: 0.86, scaleY: 0.86, duration: 0.85, ease: 'sine.inOut' }, T.cut + 0.02)
        .to(tile, { ...b, rotation: 0, duration: 0.95, ease: 'power3.inOut' }, T.cut + 0.88 + d * 0.5)
        .fromTo(from, { opacity: 1 }, { opacity: 0, duration: 0.5, immediateRender: false }, T.cut + 1.1 + d * 0.5)
        .fromTo(to, { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, T.cut + 1.1 + d * 0.5)
        .to(edge, { opacity: 0, duration: 0.3 }, T.halves - 0.1)
    })

    // Половинки стали окнами, мигнули и загорелись своим цветом.
    tl.fromTo(all('.scene__win'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, immediateRender: false }, T.halves - 0.05)
      .set(q('.scene__tiles'), { autoAlpha: 0 }, T.halves + 0.25)
    all('.scene__winglow').forEach((g) => {
      tl.fromTo(g, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, immediateRender: false }, T.halves)
        .to(g, { autoAlpha: 0.15, duration: 0.12 }, T.halves + 0.14)
        .to(g, { autoAlpha: 1, duration: 0.12 }, T.halves + 0.28)
        .to(g, { autoAlpha: 0.35, duration: 0.15 }, T.halves + 0.42)
        .to(g, { autoAlpha: 1, duration: 0.3 }, T.halves + 0.6)
    })
    tl.to(q('.scene__parser'), { rotationY: L.parser.tilt, duration: 0.6 }, T.work - 0.2)
      .to(q('.scene__sender'), { rotationY: L.sender.tilt, duration: 0.6 }, T.work - 0.2)
      .fromTo(all('.scene__label'), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.12, immediateRender: false }, T.work - 0.2)

    // В fromTo каждое свойство из «откуда» повторяется в «куда»: иначе при повторе сцены GSAP сбрасывает его в ноль и элемент прыгает.
    // Сообщения летят в парсер: лишние гаснут, заказ вылетает вперёд.
    all('.scene__msg').forEach((m, i) => {
      const y = L.bubbles.y[i % L.bubbles.y.length]
      const at = T.work + i * 0.3
      tl.fromTo(m, { x: L.bubbles.fromX, y, scale: 1 }, { autoAlpha: 1, x: L.parser.x + 20 + rnd(i) * 140, y, scale: 1, duration: 0.75, ease: 'power2.out', immediateRender: false }, at)
        .to(m, { autoAlpha: 0, scale: 0.7, y: y + 30, duration: 0.35, ease: 'power2.in' }, at + 0.85)
    })
    const tag = q('.scene__tag')
    const tagY = L.parser.y + L.parser.h * 0.4
    tl.fromTo(tag, { x: L.bubbles.fromX, y: tagY, scale: 0.8 }, { autoAlpha: 1, x: L.parser.x + 60, y: tagY, scale: 1, duration: 0.6, immediateRender: false }, T.work + 1.9)
      .to(tag, { scale: 1.12, y: L.parser.y + L.parser.h - 90, duration: 0.6, ease: 'back.out(2)' }, T.work + 2.6)
      .fromTo(q('.scene__tag b'), { autoAlpha: 0, scale: 2 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(3)', immediateRender: false }, T.work + 2.9)

    // Рассыльщик выпускает объявления по часам.
    all('.scene__ad').forEach((a, i) => {
      tl.fromTo(a, { x: L.sender.x + L.sender.w * 0.45, y: L.sender.y + L.sender.h * 0.45, scale: 0.3, rotation: 0 }, { autoAlpha: 1, x: L.sender.x + (tall ? 240 : 270) + i * 18, y: L.sender.y - 6 + i * (tall ? 92 : 108), scale: 1, rotation: -5 + i * 4, duration: 0.7, ease: 'back.out(1.5)', immediateRender: false }, T.work + 0.3 + i * 0.75)
    })

    // 3. Окна встают ровно, подсветка гаснет, и дальше их рисует слой чисел: клетка, число, полёт, клетка Мультитула.
    const wins = all('.scene__win')
    tl.to(all('.scene__label, .scene__ad, .scene__tag'), { autoAlpha: 0, scale: 0.6, duration: 0.35, ease: 'power2.in' }, T.melt - 0.95)
      .to(wins, { rotationY: 0, duration: 0.6, ease: 'power2.inOut' }, T.melt - 0.75)
      .to(all('.scene__winglow'), { autoAlpha: 0, duration: 0.6 }, T.melt - 0.65)
      .to(wins, { '--ring': 0, duration: 0.6, ease: 'sine.inOut' }, T.melt - 0.65)
    if (morph) tl.set(wins, { autoAlpha: 0 }, T.melt).set(multi, { autoAlpha: 1 }, T.whole - 0.02)
    else tl.to(wins, { autoAlpha: 0, duration: 1.2 }, T.melt).to(multi, { autoAlpha: 1, duration: 1.2 }, T.melt + 0.6)
    tl.fromTo(glow, { opacity: 0 }, { opacity: 0.9, duration: 0.7, ease: 'sine.inOut', immediateRender: false }, T.whole)

    // 4. Один заказ по шагам, потом рассылка, потом Claude. Справа всегда что-то одно.
    const shift = { x: L.desk.x - L.multi.x, y: L.desk.y - L.multi.y }
    tl.to(multi, { ...shift, duration: 0.8, ease: 'expo.inOut' }, T.desk)
      .to(glow, { opacity: 0.4, duration: 0.5 }, T.desk)
    // Поле сообщения складывают символы; готовая карточка загорается поверх того же места.
    streams.forEach((st) => {
      tl.set(q(st.to), { autoAlpha: 1 }, st.at)
        .fromTo(q(`${st.to} .scene__plate`), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'sine.out', immediateRender: false }, st.at + FLY + st.build - 0.02)
    })
    const drop = (sel, at) => tl.to(all(sel), { autoAlpha: 0, x: tall ? 0 : 90, y: tall ? 40 : 0, duration: 0.35, stagger: 0.06, ease: 'power3.in' }, at)
    drop('.scene__step', T.mail - 0.25)
    all('.scene__slot').forEach((row, i) => {
      tl.fromTo(row, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, immediateRender: false }, T.mail + FLY + 0.75 + i * 0.2)
        .fromTo(row.querySelector('i'), { autoAlpha: 0, scale: 3 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(3)', immediateRender: false }, T.mail + 2.4 + i * 0.4)
        .fromTo(row.querySelector('em'), { scaleX: 0 }, { scaleX: 1, duration: 0.4, immediateRender: false }, T.mail + 2.35 + i * 0.4)
    })
    drop('.scene__mail', T.claude - 0.2)
    all('.scene__task').forEach((row, i) => {
      tl.fromTo(row, { autoAlpha: 0, x: 40 }, { autoAlpha: 1, x: 0, duration: 0.4, immediateRender: false }, T.claude + 2.3 + i * 0.8)
    })
    drop('.scene__claude', T.home - 0.2)

    // 5. Всё вместе.
    tl.to(multi, { x: 0, y: 0, duration: 0.9, ease: 'expo.inOut' }, T.home)
      .to(glow, { opacity: 0.6, duration: 0.6 }, T.home + 0.4)
      .to(q('.scene__replay'), { autoAlpha: 1, duration: 0.5 }, T.end)

    fit()
    document.fonts?.ready.then(() => { if (!dead) scatter() })
    const unhook = morph?.onRestore(() => { scatter(); draw() })
    const resize = new ResizeObserver(fit)
    resize.observe(el)

    let seen = false
    let ready = false
    let dead = false
    const go = () => { if (ready && seen && tl.progress() < 1) tl.play() }
    Promise.allSettled([PARSER, SENDER, MULTI].map((src) => { const i = new Image(); i.src = media(src); return i.decode().then(() => i) })).then((done) => {
      if (dead) return
      if (done.every((d) => d.value)) { pictures = done.map((d) => d.value); scatter() }
      ready = true
      draw()
      go()
    })
    const io = new IntersectionObserver(([e]) => {
      seen = e.intersectionRatio >= 0.55
      if (reduceMotion) return
      if (seen) go()
      else if (!e.isIntersecting) tl.pause()
    }, { threshold: [0, 0.55] })
    io.observe(el)
    if (reduceMotion) { tl.progress(1); draw() }

    api.current = { replay: () => tl.restart(), seek: (at) => { tl.pause(at); draw() }, duration: tl.duration(), time: () => tl.time() }
    el.scene = api.current
    return () => { dead = true; io.disconnect(); resize.disconnect(); unhook?.(); morph?.clear() }
  }, { scope: root, dependencies: [tall] })

  const win = (p) => ({ left: p.x, top: p.y, width: p.w, height: p.h })
  const shot = media(MULTI)
  const face = (src, c, r, n) => ({ backgroundImage: `url(${src})`, backgroundSize: `${n * 100}% ${rows * 100}%`, backgroundPosition: `${(c / (n - 1)) * 100}% ${(r / (rows - 1)) * 100}%` })

  return (
    <div className={`scene${tall ? ' scene--tall' : ''}`} ref={root}>
      <canvas className="scene__sparks" aria-hidden="true" />
      <div className="scene__stage" style={{ width: L.w, height: L.h }}>
        <div className="scene__shake">
          <div className="scene__name">
            <img src={icon('multitool')} alt="" />
            <h2 className="display">{texts['telegram-multitool'].card.title}</h2>
          </div>
          <p className="scene__sub">{texts.site.home.flowTitle}</p>

          <div className="scene__win scene__parser" style={win(L.parser)}><img src={media(PARSER)} alt="" /><span className="scene__winglow" /></div>
          <div className="scene__win scene__sender" style={win(L.sender)}><img src={media(SENDER)} alt="" /><span className="scene__winglow" /></div>
          <p className="scene__label" style={{ left: L.parser.x, top: L.parser.y + L.parser.h + 18, width: L.parser.w }}><img src={icon('parser')} alt="" />{t.parser}</p>
          <p className="scene__label" style={{ left: L.sender.x, top: L.sender.y + L.sender.h + 18, width: L.sender.w }}><img src={icon('sender')} alt="" />{t.sender}</p>

          {t.noise.map((m) => <p className="scene__msg" key={m}>{m}</p>)}
          <p className="scene__tag">{t.order}<b>✓ {t.found}</b></p>
          {t.ads.map((a, i) => <p className="scene__ad" key={a}><b>{['09:00', '13:40', '18:05', '21:15'][i]}</b>{a}</p>)}

          <div className="scene__multi" style={win(L.multi)}>
            <span className="scene__glow" aria-hidden="true"><span className="card__ring" /></span>
            <img className="scene__whole" src={shot} alt="Telegram Multitool" />
            <span className="scene__lines" aria-hidden="true">
              <span className="scene__frame" />
              {Array.from({ length: cols - 1 + rows - 1 }, (_, i) => {
                const down = i < cols - 1
                const n = down ? i : i - (cols - 1)
                const back = !down && n % 2 === 1
                const from = down ? { left: (i + 1) * tw, top: 0 } : { top: (n + 1) * th, left: back ? L.multi.w : 0 }
                return [
                  <span key={`l${i}`} className={`scene__line scene__line--${down ? 'down' : back ? 'back' : 'on'}`} style={down ? { left: from.left } : { top: from.top }} />,
                  <span key={`h${i}`} className="scene__head" style={from} />,
                ]
              })}
            </span>
          </div>
          <div className="scene__tiles" aria-hidden="true">
            {Array.from({ length: cols * rows }, (_, i) => {
              const c = i % cols
              const r = Math.floor(i / cols)
              const half = cols / 2
              return (
                <span key={i} className="scene__tile" style={{ width: tw + 0.8, height: th + 0.8, borderRadius: [!r && !c, !r && c === cols - 1, r === rows - 1 && c === cols - 1, r === rows - 1 && !c].map((on) => (on ? '16px' : '0')).join(' ') }}>
                  <span className="scene__face" style={face(shot, c, r, cols)} />
                  <span className="scene__face scene__face--next" style={face(media(PARSER), c % half, r, half)} />
                  <span className="scene__face scene__face--next" style={face(media(SENDER), c % half, r, half)} />
                  <span className="scene__edge" />
                </span>
              )
            })}
          </div>

          <canvas className="scene__morph" style={{ width: L.w, height: L.h }} aria-hidden="true" />

          <div className="scene__side" style={{ left: L.side.x, top: L.side.y, width: L.side.w }}>
            <div className="scene__card scene__step scene__found"><span className="scene__plate" /><small>{coded(t.steps[0])}</small><p>{coded(t.order)}</p></div>
            <div className="scene__card scene__step scene__step--me scene__answer"><span className="scene__plate" /><small>{coded(t.steps[1])}</small><p>{coded(t.reply)}</p></div>
            <div className="scene__card scene__step scene__yes"><span className="scene__plate" /><small>{coded(t.steps[2])}</small><p>{coded(t.yes)}</p></div>
          </div>

          <div className="scene__side" style={{ left: L.side.x, top: L.side.y, width: L.side.w }}>
            <div className="scene__card scene__box scene__mail"><span className="scene__plate" />
              <small>{coded(t.mailKicker)}</small>
              <h3>{coded(t.mailTitle)}</h3>
              {t.ads.map((a, i) => <p className="scene__slot" key={a}><b>{['09:00', '13:40', '18:05', '21:15'][i]}</b><span>{coded(a)}</span><i>✓</i><em /></p>)}
            </div>
          </div>

          <div className="scene__side" style={{ left: L.side.x, top: L.side.y, width: L.side.w }}>
            <div className="scene__card scene__box scene__claude"><span className="scene__plate" />
              <small>{coded(`✦ ${t.claudeKicker}`)}</small>
              <h3>{coded(t.claudeTitle)}</h3>
              <p className="scene__lead">{coded(t.claudeText)}</p>
              {t.claudeTasks.map((a) => <p className="scene__task" key={a}><i>✓</i>{a}</p>)}
            </div>
          </div>

          <div className="scene__cta">
            <TLink to="/works/telegram-multitool" className="btn btn--solid" data-cursor="link">{texts.site.home.flowOpen} →</TLink>
            <button type="button" className="btn scene__replay" onClick={() => api.current?.replay()} aria-label={t.replay}>↻{tall ? '' : ` ${t.replay}`}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
