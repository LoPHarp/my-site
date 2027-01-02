import { useRef } from 'react'
import TLink from './TLink.jsx'
import { getProject } from '../data/projects.js'
import { media, useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'

const dir = `${import.meta.env.BASE_URL}multitool/`

// Две линии от программ к Мультитулу. Сбоку идут слева направо, на узком экране сверху вниз.
const wide = ['M0 100 C 55 100, 45 200, 100 200', 'M0 300 C 55 300, 45 200, 100 200']
const tall = ['M25 0 C 25 55, 50 45, 50 100', 'M75 0 C 75 55, 50 45, 50 100']

function Lines({ className, box, paths, colors }) {
  return (
    <svg className={className} viewBox={box} preserveAspectRatio="none" fill="none" aria-hidden="true">
      {paths.map((d, i) => (
        <g key={d} stroke={colors[i]}>
          <path className="flow__line" d={d} />
          <path className="flow__pulse" d={d} />
        </g>
      ))}
    </svg>
  )
}

// Главная: парсер и рассыльщик сходятся в Telegram Мультитул.
export default function Flow() {
  const root = useRef(null)
  const texts = useText()
  const t = texts.site.home
  const { card } = texts['telegram-multitool']
  const tools = [
    { slug: 'telegram-parser', name: t.flowParser, icon: 'parser' },
    { slug: 'telegram-sender', name: t.flowSender, icon: 'sender' },
  ].map((x) => ({ ...x, color: getProject(x.slug).accent }))
  const colors = tools.map((x) => x.color)

  useGSAP(() => {
    if (reduceMotion) return
    gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 75%' } })
      .from('.flow__tool', { opacity: 0, y: 24, duration: 0.6, stagger: 0.15, ease: 'power3.out' })
      .from('.flow__lines', { opacity: 0, duration: 0.7 }, '-=0.2')
      .from('.flow__hub', { opacity: 0, y: 30, duration: 0.8, ease: 'expo.out' }, '-=0.4')
  }, { scope: root })

  return (
    <div className="flow__map" ref={root} role="group" aria-label={t.flowLabel}>
      <div className="flow__tools">
        {tools.map((x) => (
          <TLink key={x.slug} to={`/works/${x.slug}`} className="flow__tool" data-cursor="link" style={{ '--c': x.color }}>
            <img src={`${dir}icon-${x.icon}.webp`} alt="" width="40" height="40" />
            {x.name}
          </TLink>
        ))}
      </div>
      <Lines className="flow__lines flow__lines--wide" box="0 0 100 400" paths={wide} colors={colors} />
      <Lines className="flow__lines flow__lines--tall" box="0 0 100 100" paths={tall} colors={colors} />
      <div className="flow__hub">
        <TLink to="/works/telegram-multitool" className="flow__card" data-cursor="link" style={{ '--accent': getProject('telegram-multitool').accent }}>
          <img className="flow__shot" src={media(`${dir}look-wide-900.webp`)} srcSet={`${media(`${dir}look-wide-900.webp`)} 900w, ${media(`${dir}look-wide-1600.webp`)} 1600w`} sizes="(max-width: 959px) 92vw, 36rem" width="1600" height="900" loading="lazy" decoding="async" alt="" />
          <span className="flow__name">
            <img src={`${dir}icon-multitool.webp`} alt="" width="48" height="48" />
            {card.title}
          </span>
          <span className="flow__text">{card.short}</span>
          <span className="flow__open">{t.flowOpen} →</span>
          <span className="card__ring" aria-hidden="true" />
        </TLink>
      </div>
    </div>
  )
}
