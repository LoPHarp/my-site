import { useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const REPO = 'https://github.com/LoPHarp/Ultimate-Workspace-Manager'
const dir = `${import.meta.env.BASE_URL}workspace/`
// Снимки программы, h: высота картинки при ширине 1600.
const screens = ['deck', 'sound', 'neural', 'diag'].map((id) => ({ id, h: 964 }))

export default function WorkspaceManager() {
  const root = useRef(null)
  const t = useText('workspace-manager')
  const ui = useText('site').project
  const project = getProject('workspace-manager')
  const list = useMemo(() => screens.map((s) => ({ ...s, ...t.inside.screens[s.id] })), [t])

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser workspace" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={`${REPO}/releases/latest`} target="_blank" rel="noreferrer">{t.download}</a></Magnetic>
        <Magnetic><a className="btn" href={REPO} target="_blank" rel="noreferrer">{ui.code}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{ui.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}demo.webp`} label={t.film} />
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

      <NextProject slug="workspace-manager" />
    </div>
  )
}
