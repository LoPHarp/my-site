import { useEffect, useRef, useState } from 'react'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import HeroTitle, { TITLE_MODES } from '../components/HeroTitle.jsx'
import Marquee from '../components/Marquee.jsx'
import ProjectCard from '../components/ProjectCard.jsx'
import { projects } from '../data/projects.js'
import { services, process as steps } from '../data/services.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle, revealBlocks, parallax, drawPaths } from '../lib/effects.js'

const stack = ['React', 'Node.js', 'Python', 'Telegram', 'WebSocket', 'ESP32', 'PostgreSQL', 'Docker']

const CODE = [
  'const app = express()', 'app.post("/order", async (req) => {', '  await db.insert(order)', '  bot.sendMessage(chatId, text)', '})',
  'socket.on("message", (data) => {', '  queue.push(parse(data))', '})', 'SELECT * FROM orders WHERE paid', 'git push origin main', 'def parse(chat):', '  return [m for m in chat if m.new]',
  'while (true) { await tick() }', 'import { gsap } from "gsap"', 'systemctl restart daemon', 'return res.json({ ok: true })',
]

// Текстура для крупных букв: строки кода, светлые на белом.
function makeCodeTexture() {
  const c = document.createElement('canvas')
  c.width = 960; c.height = 480
  const x = c.getContext('2d')
  x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, c.width, c.height)
  x.font = '600 15px "JetBrains Mono", ui-monospace, Menlo, monospace'
  x.textBaseline = 'top'
  const kw = /\b(const|await|async|return|import|from|while|true|def|SELECT|FROM|WHERE|git|push)\b/g
  for (let row = 0; row < 23; row++) {
    const line = CODE[(row * 5) % CODE.length]
    let px = ((row * 97) % 200) - 100
    for (let rep = 0; rep < 3; rep++) {
      let last = 0, m
      kw.lastIndex = 0
      const seg = (txt, col) => { x.fillStyle = col; x.fillText(txt, px, row * 21 + 2); px += x.measureText(txt).width }
      while ((m = kw.exec(line))) { seg(line.slice(last, m.index), 'rgba(40,44,52,0.17)'); seg(m[0], 'rgba(30,140,60,0.3)'); last = m.index + m[0].length }
      seg(line.slice(last) + '   ', 'rgba(40,44,52,0.17)')
    }
  }
  return c.toDataURL('image/png')
}

export default function Home() {
  const root = useRef(null)
  const [titleMode, setTitleModeState] = useState(() => {
    const v = localStorage.getItem('titleMode')
    return TITLE_MODES.some((m) => m.id === v) ? v : 'base'
  })
  const setTitleMode = (m) => { localStorage.setItem('titleMode', m); setTitleModeState(m) }

  useEffect(() => {
    document.documentElement.style.setProperty('--code-tex', `url(${makeCodeTexture()})`)
  }, [])

  useGSAP(() => {
    const el = root.current
    // Hero: заголовок по буквам, затем остальное.
    if (!reduceMotion) {
      gsap.from(el.querySelectorAll('.hero__fade'), { opacity: 0, y: 30, duration: 1, delay: 1.5, stagger: 0.12, ease: 'power3.out' })
      gsap.to(el.querySelectorAll('.orb'), {
        y: (i) => (i + 1) * -140,
        ease: 'none',
        scrollTrigger: { trigger: el.querySelector('.hero'), start: 'top top', end: 'bottom top', scrub: true },
      })
      // Орбы мягко следуют за курсором.
      if (window.matchMedia('(hover: hover)').matches) {
        const move = (e) => {
          const nx = e.clientX / window.innerWidth - 0.5
          const ny = e.clientY / window.innerHeight - 0.5
          gsap.to('.orb--a', { x: nx * 80, duration: 1.2, ease: 'power2.out' })
          gsap.to('.orb--b', { x: nx * -120, rotate: ny * 20, duration: 1.4, ease: 'power2.out' })
        }
        window.addEventListener('mousemove', move)
        return () => window.removeEventListener('mousemove', move)
      }
    }
  }, { scope: root })

  useGSAP(() => {
    const el = root.current
    revealBlocks(el)
    parallax(el)
    el.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    drawPaths(el.querySelector('.flow__svg'), el.querySelector('.flow'), { start: 'top 65%', end: 'center 45%', scrub: 1 })
    drawPaths(el.querySelector('.how__line'), el.querySelector('.how__wrap'), { start: 'top 70%', end: 'bottom 70%', scrub: 1 })
    if (!reduceMotion) {
      gsap.from(el.querySelectorAll('.flow__node'), {
        scale: 0.6, opacity: 0, duration: 0.8, ease: 'back.out(1.6)', stagger: 0.25,
        scrollTrigger: { trigger: el.querySelector('.flow'), start: 'top 70%' },
      })
    }
  }, { scope: root })

  return (
    <div ref={root}>
      <section className="hero">
        <div className="orb orb--a" />
        <div className="orb orb--b" />
        <div className="hero__inner">
          <p className="kicker hero__fade">Разработчик · под заказ</p>
          <HeroTitle key={titleMode} mode={titleMode} />
          <svg className="trace hero__fade" viewBox="0 0 600 40" fill="none" aria-hidden="true">
            <path className="trace__base" d="M0 20 H120 L140 6 H260 L280 20 H400 L420 34 H520 L540 20 H600" />
            <path className="trace__pulse" d="M0 20 H120 L140 6 H260 L280 20 H400 L420 34 H520 L540 20 H600" />
            <circle cx="140" cy="6" r="3" /><circle cx="280" cy="20" r="3" /><circle cx="420" cy="34" r="3" /><circle cx="540" cy="20" r="3" />
          </svg>
          <p className="lead hero__fade">Приложения, сайты, демоны, Telegram-боты и автоматизации. От идеи до запуска.</p>
          <div className="hero__cta hero__fade">
            <Magnetic><TLink to="/works" className="btn btn--solid" data-cursor="link" data-label="смотреть">Смотреть работы →</TLink></Magnetic>
            <Magnetic><TLink to="/contacts" className="btn" data-cursor="link" data-label="написать">Написать</TLink></Magnetic>
          </div>
        </div>
        <div className="hero__photo hero__fade" aria-hidden="true">
          <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt="" />
        </div>
        <div className="scroll-hint hero__fade"><span />scroll</div>
      </section>

      <div className="title-switch" data-cursor>
        <span>Заголовок</span>
        {TITLE_MODES.map((m, i) => (
          <button key={m.id} className={titleMode === m.id ? 'is-on' : ''} onClick={() => setTitleMode(m.id)} title={m.label}>{i + 1}</button>
        ))}
      </div>

      <Marquee items={stack} />

      <section className="section">
        <p className="kicker" data-reveal>Избранное</p>
        <h2 className="display big-title">Работы</h2>
        <div className="grid">
          {projects.slice(0, 4).map((p, i) => <ProjectCard key={p.slug} project={p} index={i} />)}
        </div>
        <div className="center" data-reveal>
          <Magnetic><TLink to="/works" className="btn" data-cursor="link">Все работы →</TLink></Magnetic>
        </div>
      </section>

      <section className="section about">
        <div className="about__photo" data-reveal>
          <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt="Denys" />
        </div>
        <div className="about__text">
          <p className="kicker" data-reveal>Обо мне</p>
          <h2 className="display big-title">Привет, я Denys</h2>
          <p className="lead" data-reveal>Разрабатываю приложения, сайты, демоны и ботов. Люблю, когда всё работает быстро и выглядит достойно. Текст про себя заменим на ваш.</p>
        </div>
      </section>

      <section className="section flow">
        <p className="kicker" data-reveal>Как это связано</p>
        <h2 className="display big-title">Два инструмента, один результат</h2>
        <svg className="flow__svg" viewBox="0 0 1000 440" fill="none" role="img" aria-label="Схема: парсер и рассыльщик сходятся в универсальный инструмент">
          <path data-draw d="M250 110 C 450 110, 480 220, 680 220" />
          <path data-draw d="M250 330 C 450 330, 480 220, 680 220" />
          <path data-draw d="M664 206 L 684 220 L 664 234" />
          <g className="flow__node"><rect x="30" y="70" width="220" height="80" rx="40" /><text x="140" y="116" textAnchor="middle">Парсер</text></g>
          <g className="flow__node"><rect x="30" y="290" width="220" height="80" rx="40" /><text x="140" y="336" textAnchor="middle">Рассыльщик</text></g>
          <g className="flow__node flow__node--hub"><rect x="690" y="170" width="300" height="100" rx="50" /><text x="840" y="226" textAnchor="middle">Telegram-инструмент</text></g>
        </svg>
      </section>

      <section className="section how">
        <p className="kicker" data-reveal>Как я работаю</p>
        <h2 className="display big-title">От идеи до запуска</h2>
        <div className="how__wrap">
          <svg className="how__line" viewBox="0 0 4 100" preserveAspectRatio="none" aria-hidden="true"><path data-draw d="M2 0 V100" /></svg>
          {steps.map((st) => (
            <div className="how__step" key={st.n} data-reveal>
              <span className="how__dot" />
              <span className="how__n">{st.n}</span>
              <h3>{st.title}</h3>
              <p>{st.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <p className="kicker" data-reveal>Услуги</p>
        <h2 className="display big-title">Беру всё</h2>
        <ul className="tags tags--big">
          {services.map((s) => <li key={s.id} data-reveal>{s.title}</li>)}
        </ul>
        <div className="center" data-reveal>
          <Magnetic><TLink to="/services" className="btn" data-cursor="link">Подробнее об услугах →</TLink></Magnetic>
        </div>
      </section>
    </div>
  )
}
