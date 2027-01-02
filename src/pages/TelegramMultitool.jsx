import { useMemo, useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Relay from '../components/Relay.jsx'
import Viewer from '../components/Viewer.jsx'
import Merge from '../components/Merge.jsx'
import NextProject from '../components/NextProject.jsx'
import { getProject } from '../data/projects.js'
import { steps, adSteps, sections, looks } from '../data/multitool.js'
import { media, useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle, revealBlocks } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}multitool/`

export default function TelegramMultitool() {
  const root = useRef(null)
  const ui = useText('site').project
  const t = useText('telegram-multitool')
  const project = getProject('telegram-multitool')
  const tabs = useMemo(() => sections.map(({ id, shots }) => {
    const g = t.funcs.groups[id]
    return { id, title: g.title, screens: shots.map((shot) => ({ id: shot, h: 1000, ...g.list[shot] })) }
  }), [t])

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((el) => revealTitle(el, { scroll: true }))
    revealBlocks(root.current)
    if (reduceMotion) return
    gsap.from('.parser__cta', { opacity: 0, y: 40, duration: 1, delay: 1.3, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser multi" style={{ '--accent': project.accent }}>
      <PageHead kicker={t.kicker} title={<>{t.title[0]}<br />{t.title[1]}</>} lead={t.lead} />
      <div className="parser__cta">
        <Magnetic><TLink to="/contacts" className="btn btn--solid">{ui.order}</TLink></Magnetic>
      </div>

      <Merge t={t.merge} />

      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}demo.webp`} label={t.film} />
        <p className="parser__note">{t.note}</p>
      </div>

      <Relay src={`${dir}path`} steps={steps.map((s, i) => ({ ...s, ...t.relay.steps[i] }))} title={t.relay.title} label={t.relay.label} />

      <Relay src={`${dir}ads`} steps={adSteps.map((s, i) => ({ ...s, ...t.ads.steps[i] }))} title={t.ads.title} label={t.ads.label} />

      <section className="section multi__funcs">
        <h2 className="display big-title">{t.funcs.title}</h2>
        {tabs.map((g) => (
          <div className="multi__group" key={g.id}>
            <h3 className="display">{g.title}</h3>
            <Viewer dir={dir} screens={g.screens} alt={t.funcs.alt} />
          </div>
        ))}
      </section>

      <section className="section multi__looks">
        <h2 className="display big-title">{t.looks.title}</h2>
        <p className="lead">{t.looks.lead}</p>
        <div className="forms">
          {looks.map((id) => {
            const { title, text } = t.looks.list[id]
            const src = (w) => media(`${dir}${id}-${w}.webp`)
            return (
              <figure key={id}>
                <div className="forms__win">
                  <img src={src(900)} srcSet={`${src(900)} 900w, ${src(1600)} 1600w`} sizes="(max-width: 959px) 92vw, 45vw" loading="lazy" decoding="async" alt={`${t.funcs.alt}: ${title}`} />
                </div>
                <figcaption><h3>{title}</h3><p>{text}</p></figcaption>
              </figure>
            )
          })}
        </div>
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">{t.care.title}</h2>
        <ul className="multi__care">{t.care.list.map((c) => <li key={c} data-reveal>{c}</li>)}</ul>
        <ul className="multi__facts">{t.care.facts.map((c) => <li key={c}>{c}</li>)}</ul>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <NextProject slug="telegram-multitool" />
    </div>
  )
}
