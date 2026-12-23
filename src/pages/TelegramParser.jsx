import { useRef, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Sieve from '../components/Sieve.jsx'
import Chain from '../components/Chain.jsx'
import { getProject, projects } from '../data/projects.js'
import { REPO, details, screens } from '../data/parser.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}parser/`

export default function TelegramParser() {
  const root = useRef(null)
  const [cur, setCur] = useState(0)
  const project = getProject('telegram-parser')
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser" style={{ '--accent': project.accent }}>
      <PageHead kicker="Windows и Linux" title={<>Telegram-<br className="phone-br" />парсер</>} lead="Читает ваши чаты, находит в них заказы и через пару секунд присылает их карточкой в бот. Как отбирать, решаете вы: цепочка проверок собирается из блоков." />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={REPO} target="_blank" rel="noreferrer">Код на GitHub</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">Заказать похожее</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label="Ролик: слева чат в Telegram, справа программа разбирает те же сообщения" />
        <p className="parser__note">Чаты, имена и заказы на этой странице выдуманные.</p>
      </div>

      <Sieve />
      <Chain />

      <section className="section">
        <h2 className="display big-title">Что внутри</h2>
        <div className="viewer">
          <div className="viewer__tabs">
            {screens.map((s, i) => (
              <button key={s.id} className={i === cur ? 'is-on' : ''} aria-pressed={i === cur} onClick={() => setCur(i)}>{s.title}</button>
            ))}
          </div>
          <p className="viewer__text" aria-live="polite">{screens[cur].text}</p>
          <div className="viewer__stage">
            {screens.map((s, i) => (
              <img
                key={s.id}
                className={i === cur ? 'is-on' : ''}
                src={`${dir}${s.id}-900.webp`}
                srcSet={`${dir}${s.id}-900.webp 900w, ${dir}${s.id}-1600.webp 1600w`}
                sizes="(max-width: 959px) 92vw, 62vw"
                width="1600" height={s.h} loading="lazy" decoding="async"
                alt={i === cur ? `Экран программы: ${s.title}` : ''} aria-hidden={i !== cur}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">Продумано до мелочей</h2>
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
