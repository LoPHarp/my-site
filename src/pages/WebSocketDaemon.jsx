import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Relay from '../components/Relay.jsx'
import Viewer from '../components/Viewer.jsx'
import { getProject, projects } from '../data/projects.js'
import { REPO, steps, screens, details } from '../data/daemon.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}daemon/`

export default function WebSocketDaemon() {
  const root = useRef(null)
  const project = getProject('websocket-daemon')
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser daemon" style={{ '--accent': project.accent }}>
      <PageHead kicker="Программа для сервера" title={<>WebSocket<br />демон</>} lead="Связывает операторов между собой: кто в сети, кто печатает, какая заявка пришла. Всё появляется сразу, без обновления страницы. Окон у программы нет, поэтому показываю её работу на схемах." />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={REPO} target="_blank" rel="noreferrer">Код на GitHub</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">Заказать похожее</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}operators`} poster={`${dir}operators.webp`} label="Ролик: операторы видят, кто в сети и кто печатает, а заявка приходит только своему ЖЭКу" />
      </div>

      <Relay src={`${dir}checks`} steps={steps} title="Сначала пять проверок" label="Показать, как демон проверяет сообщения" />

      <section className="section">
        <h2 className="display big-title">Как он думает</h2>
        <Viewer dir={dir} screens={screens} alt="Схема" />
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
