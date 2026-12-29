import { useRef } from 'react'
import TLink from '../components/TLink.jsx'
import CardCover from '../components/CardCover.jsx'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import Routing from './Routing.jsx'
import Icon from './Icon.jsx'

const BASE = import.meta.env.BASE_URL

export default function Card({ item }) {
  const ref = useRef(null)
  const t = useText('portfolio')
  const p = t.projects[item.id]

  // Тот же наклон за курсором, что у карточек работ.
  useGSAP(() => {
    const el = ref.current
    if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' })
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' })
    const move = (e) => {
      const r = el.getBoundingClientRect()
      ry(((e.clientX - r.left) / r.width - 0.5) * 10)
      rx(-((e.clientY - r.top) / r.height - 0.5) * 10)
    }
    const leave = () => { rx(0); ry(0) }
    el.addEventListener('mousemove', move)
    el.addEventListener('mouseleave', leave)
    return () => { el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', leave) }
  }, { scope: ref })

  const out = (href, label, icon) => <a href={href} target="_blank" rel="noreferrer" data-cursor="link"><Icon name={icon} />{label}</a>

  return (
    <div className="card-wrap" data-reveal>
      <article ref={ref} className="card card--cover pf-card" style={{ '--accent': item.accent }}>
        {item.cover && <CardCover base={BASE + item.cover} calm={item.calm} />}
        {item.art && (
          <span className="card__cover" aria-hidden="true">
            {item.art === 'routing' ? <Routing /> : <img src={`${BASE}portfolio/neural.webp`} alt="" width="880" height="680" loading="lazy" decoding="async" />}
          </span>
        )}
        <div className="card__body">
          <p className="card__meta">{p.stack}</p>
          {/* Ссылка в названии растянута на всю карточку */}
          <h3 className="card__title">
            {item.page
              ? <TLink to={`/works/${item.page}`} className="pf-card__main" data-cursor="link">{p.title}</TLink>
              : <a className="pf-card__main" href={item.code} target="_blank" rel="noreferrer" data-cursor="link">{p.title}</a>}
          </h3>
          <p className="card__text">{p.text}</p>
          <p className="pf-card__links">
            {item.page && <TLink to={`/works/${item.page}`} data-cursor="link"><Icon name="details" />{t.links.details}</TLink>}
            {item.site && out(item.site, t.links.site, 'site')}
            {item.code && out(item.code, t.links.code, 'github')}
          </p>
        </div>
        <span className="card__arrow" aria-hidden="true">↗</span>
      </article>
    </div>
  )
}
