import { Fragment, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import { useLenisInstance } from '../components/SmoothScroll.jsx'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { flickerLamp, revealBlocks, revealTitle } from '../lib/effects.js'
import { KpiLogo, LyceumLogo, StepLogo } from '../components/Logos.jsx'
import Card from './Card.jsx'
import CityCard from './CityCard.jsx'
import Icon from './Icon.jsx'
import { Contacts } from './Frame.jsx'
import { commercial, other, unfinished } from './projects.js'

// Эмблемы к образованию, в порядке списка: магистратура, бакалавриат, лицей, IT STEP.
const LOGOS = [KpiLogo, KpiLogo, LyceumLogo, StepLogo]

// «C/C++» не должно разрываться посреди строки.
const whole = (text) => text.split(/(C\/C\+\+|C\+\+)/).map((part, i) => (i % 2 ? <span className="pf-whole" key={i}>{part}</span> : <Fragment key={i}>{part}</Fragment>))

export default function Home() {
  const root = useRef(null)
  const t = useText('portfolio')
  const about = useText('about')
  const lenis = useLenisInstance()
  const { pathname } = useLocation()
  const [first, ...rest] = t.name.split(' ')

  const scrollTo = (id) => {
    const el = document.getElementById(id)
    if (lenis) lenis.scrollTo(el, { offset: -70 })
    else el.scrollIntoView()
  }

  // Из 3D-города кнопки ведут к списку работ и к контактам.
  useEffect(() => {
    if (pathname === '/') return
    const timer = setTimeout(() => scrollTo(pathname === '/contacts' ? 'contacts' : 'projects'), 400)
    return () => clearTimeout(timer)
  }, [pathname, lenis])

  useGSAP(() => {
    const el = root.current
    revealTitle(el.querySelector('.hero__title'), { delay: 0.7 })
    el.querySelectorAll('.big-title').forEach((h) => revealTitle(h, { scroll: true }))
    revealBlocks(el)
    if (reduceMotion) return
    gsap.from(el.querySelectorAll('.hero__fade'), { opacity: 0, y: 30, duration: 1, delay: 1.2, stagger: 0.1, ease: 'power3.out' })
    gsap.to(el.querySelectorAll('.orb'), {
      y: (i) => (i + 1) * -140,
      ease: 'none',
      scrollTrigger: { trigger: el.querySelector('.hero'), start: 'top top', end: 'bottom top', scrub: true },
    })
    return flickerLamp(() => el.querySelectorAll('.hero__title .grad .char'))
  }, { scope: root })

  return (
    <div ref={root} className="pf">
      <section className="hero pf-hero">
        <div className="orb orb--a" />
        <div className="orb orb--b" />
        <div className="hero__inner">
          <h1 className="display hero__title pf-name">{first} <span className="grad">{rest.join(' ')}</span></h1>
          <svg className="trace hero__fade" viewBox="0 0 600 40" fill="none" aria-hidden="true">
            <path className="trace__base" d="M0 20 H120 L140 6 H260 L280 20 H400 L420 34 H520 L540 20 H600" />
            <path className="trace__pulse" d="M0 20 H120 L140 6 H260 L280 20 H400 L420 34 H520 L540 20 H600" />
            <circle cx="140" cy="6" r="3" /><circle cx="280" cy="20" r="3" /><circle cx="420" cy="34" r="3" /><circle cx="540" cy="20" r="3" />
          </svg>
          <div className="pf-about hero__fade">
          <p className="pf-role">{whole(t.role)}</p>
          <p className="pf-summary">{whole(t.summary)}</p>
          <p className="pf-where">{t.where}</p>
          </div>
          <div className="hero__fade"><Contacts /></div>
          <div className="hero__cta hero__fade">
            <Magnetic><button className="btn btn--solid" onClick={() => scrollTo('projects')}><Icon name="down" />{t.seeProjects}</button></Magnetic>
            <Magnetic><TLink to="/city" className="btn" data-cursor="link"><Icon name="city" />{t.cityTitle}</TLink></Magnetic>
          </div>
        </div>
        <div className="pf-photo hero__fade">
          <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt={t.name} width="757" height="1003" />
        </div>
      </section>

      <section className="pf-section" id="projects">
        <h2 className="display big-title">{t.commercialTitle}</h2>
        <div className="pf-grid pf-grid--two">
          {commercial.map((item) => <Card key={item.id} item={item} />)}
        </div>
      </section>

      <section className="pf-section">
        <h2 className="display big-title">{t.otherTitle}</h2>
        <div className="pf-grid">
          {other.map((item) => <Card key={item.id} item={item} />)}
        </div>
      </section>

      <section className="pf-section">
        <h2 className="display big-title">{t.moreTitle}</h2>
        <div className="pf-grid pf-grid--two">
          {unfinished.map((item) => <Card key={item.id} item={item} />)}
        </div>
      </section>

      <section className="pf-section">
        <CityCard />
      </section>

      <section className="pf-section pf-facts">
        <div>
          <h2 className="display big-title">{t.skillsTitle}</h2>
          <dl>
            {t.skills.map((s) => <div key={s.name} data-reveal><dt>{s.name}</dt><dd>{whole(s.text)}</dd></div>)}
          </dl>
        </div>
        <div>
          <h2 className="display big-title">{t.educationTitle}</h2>
          <dl>
            {t.education.map((e, i) => {
              const Logo = LOGOS[i]
              return <div className="pf-study" key={e.when} data-reveal><Logo /><dt>{e.when}</dt><dd><strong>{e.title}</strong><br />{e.text}</dd></div>
            })}
          </dl>
          <p className="pf-small">{about.small}</p>
        </div>
      </section>
    </div>
  )
}
