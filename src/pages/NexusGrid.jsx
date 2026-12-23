import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Relay from '../components/Relay.jsx'
import Viewer from '../components/Viewer.jsx'
import { getProject, projects } from '../data/projects.js'
import { REPO, LIVE, screens, details } from '../data/nexus.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}nexus/`

export default function NexusGrid() {
  const root = useRef(null)
  const project = getProject('nexus-grid')
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser nexus" style={{ '--accent': project.accent }}>
      <PageHead kicker="Серверная архитектура" title={<>Nexus<br className="phone-br" /> Grid</>} lead="Сервер делит тяжёлую задачу на куски и раздаёт их нескольким компьютерам. Если один выключится, его часть сразу доделает другой." />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={LIVE} target="_blank" rel="noreferrer">Попробовать вживую</a></Magnetic>
        <Magnetic><a className="btn" href={REPO} target="_blank" rel="noreferrer">Код на GitHub</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">Заказать похожее</TLink></Magnetic>
      </div>
      <p className="nexus__hint">Демо живёт на бесплатном сервере. Если он спит, первый запуск займёт около минуты. Дальше нажмите «Demo Mode» и выключите любой компьютер на схеме.</p>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label="Ролик: четыре компьютера собирают картинку, один выключают, остальные доделывают" />
      </div>

      <Relay />

      <section className="section">
        <h2 className="display big-title">Что внутри</h2>
        <Viewer dir={dir} screens={screens} alt="Экран программы" />
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">Что под капотом</h2>
        <dl>
          {details.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <section className="section next">
        <TLink to={`/works/${next.slug}`} className="next__link">
          <span className="kicker">Следующий проект</span>
          <span className="display next__title">{next.title} →</span>
        </TLink>
      </section>
    </div>
  )
}
