import { useContext, useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { media, useLang, useText } from '../lib/i18n.js'
import { SiteContext } from '../lib/site.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const CODE = 'https://github.com/LoPHarp/my-site/tree/main/src/neonfront'
const BASE = import.meta.env.BASE_URL
const dir = `${BASE}neonfront/`
// Снимки из игры, h: высота картинки при ширине 1600.
const screens = ['menu', 'battle', 'vehicles', 'armory'].map((id) => ({ id, h: 900 }))

export default function NeonFront() {
  const root = useRef(null)
  const t = useText('neon-front')
  const ui = useText('site').project
  const lang = useLang()
  const from = useContext(SiteContext).portfolio ? '&from=portfolio' : ''
  const project = getProject('neon-front')
  const list = useMemo(() => screens.map((s) => ({ ...s, ...t.inside.screens[s.id] })), [t])

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser neon" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={t.title} lead={t.lead} />
      <div className="parser__cta">
        {/* Игра живёт на отдельной странице и скачивается только по этой кнопке */}
        <Magnetic><a className="btn btn--solid" href={`${BASE}neonfront/?lang=${lang}${from}`}>{t.play}</a></Magnetic>
        <Magnetic><a className="btn" href={CODE} target="_blank" rel="noreferrer">{ui.code}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{ui.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={media(`${dir}demo.webp`)} label={t.film} />
        <p className="parser__note">{t.note}</p>
      </div>

      <section className="section">
        <h2 className="display big-title">{t.inside.title}</h2>
        <Viewer dir={dir} screens={list} alt={t.inside.alt} />
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.details.title}</h2>
        <dl>
          {t.details.list.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="neon-front" />
    </div>
  )
}
