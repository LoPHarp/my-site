import { useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Relay from '../components/Relay.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { REPO, steps, screens, looks } from '../data/sender.js'
import { media, useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}sender/`

export default function TelegramSender() {
  const root = useRef(null)
  const ui = useText('site').project
  const t = useText('telegram-sender')
  const tabs = useMemo(() => screens.map((s) => ({ ...s, ...t.inside.screens[s.id] })), [t])
  const project = getProject('telegram-sender')

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
    gsap.utils.toArray('.forms figure').forEach((f) => gsap.from(f, { opacity: 0, y: 60, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 88%' } }))
  }, { scope: root })

  return (
    <div ref={root} className="parser sender" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={REPO} target="_blank" rel="noreferrer">{ui.code}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{ui.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label={t.film} />
        <p className="parser__note">{t.note}</p>
      </div>

      <Relay src={`${dir}path`} steps={steps.map((s, i) => ({ ...s, ...t.relay.steps[i] }))} title={t.relay.title} label={t.relay.label} />

      <section className="section">
        <h2 className="display big-title">{t.inside.title}</h2>
        <Viewer dir={dir} screens={tabs} alt={t.inside.alt} />
      </section>

      <section className="section sender__looks">
        <h2 className="display big-title">{t.looks.title}</h2>
        <p className="lead">{t.looks.lead}</p>
        <div className="forms">
          {looks.map((id) => {
            const { title, text } = t.looks.list[id]
            const src = (w) => media(`${dir}${id}-${w}.webp`)
            return (
              <figure key={id}>
                <div className="forms__win">
                  <img src={src(900)} srcSet={`${src(900)} 900w, ${src(1600)} 1600w`} sizes="(max-width: 959px) 92vw, 45vw" width="1600" height="1000" loading="lazy" decoding="async" alt={`${t.inside.alt}: ${title}`} />
                </div>
                <figcaption><h3>{title}</h3><p>{text}</p></figcaption>
              </figure>
            )
          })}
        </div>
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.details.title}</h2>
        <dl>
          {t.details.list.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="telegram-sender" />
    </div>
  )
}
