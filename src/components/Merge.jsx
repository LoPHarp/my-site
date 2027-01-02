import { useRef } from 'react'
import TLink from './TLink.jsx'
import { getProject } from '../data/projects.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'

const icon = (id) => `${import.meta.env.BASE_URL}multitool/icon-${id}.webp`

// Три части сходятся в одну программу. Линии рисуются один раз, когда блок появился на экране.
export default function Merge({ t }) {
  const root = useRef(null)

  useGSAP(() => {
    if (reduceMotion) return
    const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 80%' } })
    tl.from('.merge__part', { opacity: 0, y: -20, duration: 0.6, stagger: 0.15, ease: 'power3.out' })
      .from('.merge__line', { strokeDashoffset: 1, duration: 0.9, ease: 'power2.inOut', stagger: 0.12 }, '-=0.2')
      .from('.merge__hub', { opacity: 0, scale: 0.8, duration: 0.7, ease: 'back.out(1.8)' }, '-=0.3')
  }, { scope: root })

  const parts = [
    { name: t.parser, slug: 'telegram-parser', icon: 'parser', x: 100 },
    { name: `+ ${t.reply}`, x: 300, color: '#4ade80' },
    { name: t.sender, slug: 'telegram-sender', icon: 'sender', x: 500 },
  ]
  parts.forEach((p) => { p.color ??= getProject(p.slug).accent })

  return (
    <section className="section merge" ref={root}>
      <h2 className="display big-title">{t.title}</h2>
      <div className="merge__parts">
        {parts.map((p) => {
          const props = { className: 'merge__part', style: { '--c': p.color } }
          const body = <>{p.icon && <img src={icon(p.icon)} alt="" width="28" height="28" />}{p.name}</>
          return p.slug
            ? <TLink key={p.name} to={`/works/${p.slug}`} data-cursor="link" {...props}>{body}</TLink>
            : <span key={p.name} {...props}>{body}</span>
        })}
      </div>
      <svg className="merge__svg" viewBox="0 0 600 120" fill="none" role="img" aria-label={t.label}>
        {parts.map((p) => {
          const d = `M${p.x} 0 C ${p.x} 70, 300 50, 300 120`
          return (
            <g key={p.name} stroke={p.color}>
              <path className="merge__line" d={d} pathLength="1" />
              <path className="merge__pulse" d={d} pathLength="1" />
            </g>
          )
        })}
      </svg>
      <p className="merge__hub display"><img src={icon('multitool')} alt="" width="40" height="40" />{t.hub}</p>
    </section>
  )
}
