import { useMemo, useRef, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Clip from '../components/Clip.jsx'
import Viewer from '../components/Viewer.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { stepTimes, screens } from '../data/vault.js'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}vault/`

// Ролик «как шифруется», рядом подсвечивается текущий шаг.
function Cipher({ t }) {
  const [step, setStep] = useState(-1)
  const onTime = (e) => {
    const now = e.currentTarget.currentTime
    setStep(stepTimes.findLastIndex((at) => now >= at))
  }

  return (
    <section className="section sieve vault__cipher">
      <div className="sieve__text">
        <h2 className="display big-title">{t.title[0]}<br />{t.title[1]}</h2>
        <ol className={`sieve__steps${step >= 0 ? ' is-running' : ''}`}>
          {t.steps.map((s, i) => (
            <li key={s.title} className={i === step ? 'is-on' : ''}>
              <b>{i + 1}</b>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Clip className="sieve__clip" src={`${dir}cipher.mp4`} poster={`${dir}cipher.webp`} width="1080" height="1350" label={t.label} onTime={onTime} />
    </section>
  )
}

export default function PasswordVault() {
  const root = useRef(null)
  const ui = useText('site').project
  const t = useText('password-vault')
  const views = useMemo(() => screens.map((s) => ({ ...s, ...t.inside.screens[s.id] })), [t])
  const project = getProject('password-vault')

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser vault" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><TLink to="/contacts" className="btn btn--solid">{ui.order}</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label={t.film} />
        <p className="parser__note">{t.note}</p>
      </div>

      <Cipher t={t.cipher} />

      <section className="section">
        <h2 className="display big-title">{t.inside.title}</h2>
        <Viewer dir={dir} screens={views} alt={t.inside.alt} />
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.details.title}</h2>
        <dl>
          {t.details.list.map((d) => <div key={d.title}><dt>{d.title}</dt><dd>{d.text}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="password-vault" />
    </div>
  )
}
