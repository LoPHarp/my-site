import { useRef } from 'react'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Marquee from '../components/Marquee.jsx'
import ProjectCard from '../components/ProjectCard.jsx'
import { projects } from '../data/projects.js'
import { services } from '../data/services.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle, revealBlocks, parallax, drawPaths } from '../lib/effects.js'

const stack = ['React', 'Node.js', 'Python', 'Telegram', 'WebSocket', 'ESP32', 'PostgreSQL', 'Docker']

export default function Home() {
  const root = useRef(null)

  useGSAP(() => {
    const el = root.current
    // Hero: заголовок по буквам, затем остальное.
    revealTitle(el.querySelector('.hero__title'), { delay: 0.95 })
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
          <h1 className="display hero__title">Делаю то, что работает красиво</h1>
          <p className="lead hero__fade">Приложения, сайты, демоны, Telegram-боты и автоматизации. От идеи до запуска.</p>
          <div className="hero__cta hero__fade">
            <Magnetic><TLink to="/works" className="btn btn--solid" data-cursor="link">Смотреть работы →</TLink></Magnetic>
            <Magnetic><TLink to="/contacts" className="btn" data-cursor="link">Написать</TLink></Magnetic>
          </div>
        </div>
        <div className="scroll-hint hero__fade"><span />scroll</div>
      </section>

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
