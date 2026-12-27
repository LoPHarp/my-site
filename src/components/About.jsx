import { useRef } from 'react'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { KpiLogo, LyceumLogo, StepLogo } from './Logos.jsx'

// Приёмник на первой точке пути: от антенны расходятся волны.
function Radio() {
  return (
    <svg className="path__icon path__radio" viewBox="0 0 64 48" fill="none" aria-hidden="true">
      <rect x="6" y="22" width="44" height="22" rx="4" />
      <circle cx="18" cy="33" r="6" />
      <path d="M30 29 H43 M30 33 H43 M30 37 H43" />
      <path d="M40 22 L52 8" />
      <path className="path__wave" d="M55 3 q4 4 1 10" />
      <path className="path__wave path__wave--2" d="M59 0 q7 7 2 17" />
    </svg>
  )
}

// Значок над каждой точкой пути, по порядку.
const ICONS = [Radio, StepLogo, LyceumLogo, KpiLogo, KpiLogo]

export default function About() {
  const root = useRef(null)
  const t = useText('about')

  // Ток идёт по пути один раз, когда блок виден: дорожка дорастает до точки, точка загорается.
  useGSAP(() => {
    if (reduceMotion) return
    const list = root.current.querySelector('.path')
    const steps = [...list.children]
    steps.forEach((s) => s.classList.remove('is-on'))
    gsap.set(list.querySelectorAll('.path__wire'), { '--p': 0 })
    const tl = gsap.timeline({ scrollTrigger: { trigger: list, start: 'top 80%' } })
    steps.forEach((s) => {
      tl.call(() => s.classList.add('is-on'))
      const wire = s.querySelector('.path__wire')
      if (wire) tl.to(wire, { '--p': 1, duration: 0.45, ease: 'power1.inOut' })
    })
  }, { scope: root })

  return (
    <section className="section about" ref={root}>
      <div className="about__head">
        <div className="about__photo" data-reveal>
          <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt="Denys" />
        </div>
        <p className="kicker" data-reveal>{t.kicker}</p>
        <h2 className="display big-title">{t.title}</h2>
        <p className="lead" data-reveal>{t.lead}</p>
      </div>

      <h3 className="about__sub">{t.pathTitle}</h3>
      <ol className="path">
        {t.path.map((step, i) => {
          const Icon = ICONS[i]
          return (
          <li className={`path__step is-on${i === t.path.length - 1 ? ' path__step--now' : ''}`} key={i}>
            <span className="path__pad" />
            {i < t.path.length - 1 && <span className="path__wire" />}
            {Icon && <Icon />}
            <div className="path__text">
              <p className="path__when">{step.when}</p>
              <h4>{step.title}</h4>
              <p className="path__note">{step.text}</p>
              {step.mark && <p className="path__mark">{step.mark}</p>}
            </div>
          </li>
          )
        })}
      </ol>

      <h3 className="about__sub">{t.skillsTitle}</h3>
      <dl className="skills">
        {t.skills.map((s, i) => (
          <div className="skills__row" key={i} data-reveal>
            <dt>{s.name}</dt>
            <dd>
              <p className="skills__main">{s.main}</p>
              <p className="skills__note">{s.text}</p>
            </dd>
          </div>
        ))}
      </dl>

      <p className="about__small" data-reveal>{t.small}</p>
    </section>
  )
}
