import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import EspStory from '../components/EspStory.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { REPO, versions } from '../data/esp.js'
import { useText, media } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle, revealBlocks } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}esp/red-`

export default function EspAudit() {
  const root = useRef(null)
  const t = useText('esp32-wifi-audit')
  const ui = useText('site').project
  const project = getProject('esp32-wifi-audit')

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    revealBlocks(root.current)
    if (reduceMotion) return
    gsap.from('.parser__cta, .esp-story', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser esp" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><a className="btn btn--solid" href={REPO} target="_blank" rel="noreferrer">{ui.code}</a></Magnetic>
        <Magnetic><TLink to="/contacts" className="btn">{ui.order}</TLink></Magnetic>
      </div>

      <EspStory t={t.story} />

      <section className="section">
        <h2 className="display big-title">{t.versions.title}</h2>
        <div className="esp-versions">
          {versions.map((v) => (
            <figure key={v} data-reveal>
              <img src={media(`${dir}${v}-900.webp`)} srcSet={`${media(`${dir}${v}-900.webp`)} 900w, ${media(`${dir}${v}-1600.webp`)} 1600w`} sizes="(max-width: 959px) 100vw, 50vw" width="1600" height="880" loading="lazy" decoding="async" alt={t.versions[v].alt} />
              <figcaption>
                <h3>{t.versions[v].title}</h3>
                <p>{t.versions[v].text}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="section esp-repo">
        <h2 className="display big-title">{t.repo.title}</h2>
        <p className="lead">{t.repo.text}</p>
        <Magnetic><a className="btn btn--solid esp-repo__btn" href={REPO} target="_blank" rel="noreferrer">{t.repo.button}</a></Magnetic>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="esp32-wifi-audit" />
    </div>
  )
}
