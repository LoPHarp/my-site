import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Relay from '../components/Relay.jsx'
import Viewer from '../components/Viewer.jsx'
import { getProject, projects } from '../data/projects.js'
import { REPO, LIVE, steps, screens, details } from '../data/nexus.js'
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
    gsap.utils.toArray('.forms figure').forEach((f, i) => gsap.from(f, { opacity: 0, x: i ? 120 : -120, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.forms', start: 'top 78%' } }))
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

      <Relay src={`${dir}relay`} steps={steps} title="Один выпал, остальные доделают" label="Показать, как работа переходит к другому компьютеру" />

      <section className="section">
        <h2 className="display big-title">Сайт и программа</h2>
        <div className="forms">
          <figure>
            <div className="forms__win">
              <div className="forms__bar" aria-hidden="true"><i /><i /><i /><span>nexus-grid-2ivy.onrender.com</span></div>
              <img src={`${dir}grid-900.webp`} srcSet={`${dir}grid-900.webp 900w, ${dir}grid-1600.webp 1600w`} sizes="(max-width: 959px) 92vw, 45vw" width="1600" height="900" loading="lazy" decoding="async" alt="Nexus Grid открыт в браузере" />
            </div>
            <figcaption><h3>В браузере</h3><p>Ничего не нужно ставить. Открыли ссылку и видите, кто работает и что уже готово. На ролике выше как раз сайт.</p></figcaption>
          </figure>
          <figure>
            <div className="forms__win">
              <img src={`${dir}worker-900.webp`} srcSet={`${dir}worker-900.webp 900w, ${dir}worker-1600.webp 1600w`} sizes="(max-width: 959px) 92vw, 45vw" width="1600" height="953" loading="lazy" decoding="async" alt="Окно программы Nexus Grid на компьютере" />
            </div>
            <figcaption><h3>На компьютере</h3><p>Программа для Windows, macOS и Linux. В ней тот же пульт, а ещё она подключает ваш компьютер к общей работе.</p></figcaption>
          </figure>
        </div>
      </section>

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
