import { useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Sieve from '../components/Sieve.jsx'
import Chain from '../components/Chain.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { REPO, screens } from '../data/parser.js'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}parser/`

export default function TelegramParser() {
  const root = useRef(null)
  const ui = useText('site').project
  const t = useText('telegram-parser')
  const tabs = useMemo(() => screens.map((s) => ({ ...s, ...t.inside.screens[s.id] })), [t])
  const project = getProject('telegram-parser')

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br className="phone-br" />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={REPO} target="_blank" rel="noreferrer">{ui.code}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{ui.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label={t.film} />
        <p className="parser__note">{t.note}</p>
      </div>

      <Sieve t={t.sieve} />
      <Chain t={t.chain} />

      <section className="section">
        <h2 className="display big-title">{t.inside.title}</h2>
        <Viewer dir={dir} screens={tabs} alt={t.inside.alt} />
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.details.title}</h2>
        <dl>
          {t.details.list.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="telegram-parser" />
    </div>
  )
}
