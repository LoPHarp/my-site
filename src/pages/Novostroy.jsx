import { useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Clip from '../components/Clip.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { SITE, SITE_V2, screens, langs } from '../data/novostroy.js'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}novostroy/`

export default function Novostroy() {
  const root = useRef(null)
  const project = getProject('novostroy')
  const t = useText('novostroy')
  const common = useText('site').project
  const views = useMemo(() => screens.map((s) => ({ ...s, ...t.screens[s.id] })), [t])

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
    gsap.from('.langs li', { opacity: 0, y: 120, duration: 1.1, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.langs', start: 'top 80%' } })
  }, { scope: root })

  return (
    <div ref={root} className="parser novo" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={SITE} target="_blank" rel="noreferrer">{t.visit}</a></Magnetic>
        <Magnetic><a className="btn" href={SITE_V2} target="_blank" rel="noreferrer">{t.visit2}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{common.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label={t.film} />
      </div>

      <section className="section novo__phone">
        <div>
          <h2 className="display big-title">{t.phone.title}</h2>
          {t.phone.lead.map((p) => <p className="lead" key={p}>{p}</p>)}
        </div>
        <Clip className="phone" src={`${dir}phone.mp4`} poster={`${dir}phone.webp`} width="540" height="1168" label={t.phone.label} />
      </section>

      <section className="section">
        <h2 className="display big-title">{t.screensTitle}</h2>
        <Viewer dir={dir} screens={views} alt={t.screenAlt} />
      </section>

      <section className="section">
        <h2 className="display big-title">{t.langs.title}</h2>
        <p className="lead novo__lead">{t.langs.lead}</p>
        <ul className="langs">
          {langs.map((id) => (
            <li key={id}>
              <img className="phone" src={`${dir}lang-${id}.webp`} width="480" height="873" loading="lazy" decoding="async" alt={`${t.langs.alt}: ${t.langs.names[id]}`} />
              <span>{t.langs.names[id]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.detailsTitle}</h2>
        <dl>
          {t.details.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="novostroy" />
    </div>
  )
}
