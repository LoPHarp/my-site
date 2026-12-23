import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Clip from '../components/Clip.jsx'
import Viewer from '../components/Viewer.jsx'
import { getProject, projects } from '../data/projects.js'
import { SITE, screens, langs, details } from '../data/novostroy.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}novostroy/`

export default function Novostroy() {
  const root = useRef(null)
  const project = getProject('novostroy')
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
    gsap.from('.langs li', { opacity: 0, y: 120, duration: 1.1, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.langs', start: 'top 80%' } })
  }, { scope: root })

  return (
    <div ref={root} className="parser novo" style={{ '--accent': project.accent }}>
      <PageHead kicker="Кипр, Лимассол" title={<>Сайт<br />NOVOSTROY</>} lead="Портфолио для компании NOVOSTROY CONSTRUCTIONS LTD. Ремонт и строительство показаны на настоящих объектах: фото до и после, видео, отзывы заказчиков." />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={SITE} target="_blank" rel="noreferrer">Открыть сайт</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">Заказать похожий</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label="Ролик: прогулка по сайту NOVOSTROY на компьютере" />
      </div>

      <section className="section novo__phone">
        <div>
          <h2 className="display big-title">Удобно с телефона</h2>
          <p className="lead">На маленьком экране всё перестроено: крупные фото идут одно за другим, меню спрятано за одной кнопкой.</p>
          <p className="lead">Кнопка WhatsApp едет вместе с человеком. Понравился объект, и можно сразу написать.</p>
        </div>
        <Clip className="phone" src={`${dir}phone.mp4`} poster={`${dir}phone.webp`} width="540" height="1168" label="Показать сайт на телефоне" />
      </section>

      <section className="section">
        <h2 className="display big-title">Что на сайте</h2>
        <Viewer dir={dir} screens={screens} alt="Экран сайта" />
      </section>

      <section className="section">
        <h2 className="display big-title">Четыре языка</h2>
        <p className="lead novo__lead">Сайт сам открывается на языке посетителя. Переключить его можно одним нажатием, страница не перезагружается.</p>
        <ul className="langs">
          {langs.map(([id, name]) => (
            <li key={id}>
              <img className="phone" src={`${dir}lang-${id}.webp`} width="480" height="873" loading="lazy" decoding="async" alt={`Главная страница сайта, язык: ${name.toLowerCase()}`} />
              <span>{name}</span>
            </li>
          ))}
        </ul>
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
