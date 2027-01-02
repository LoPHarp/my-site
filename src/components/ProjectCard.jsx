import { useRef } from 'react'
import TLink from './TLink.jsx'
import CardCover from './CardCover.jsx'
import { useText } from '../lib/i18n.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'

export default function ProjectCard({ project, index }) {
  const ref = useRef(null)
  const texts = useText()
  const { card } = texts[project.slug]

  // 3D-наклон карточки за курсором.
  useGSAP(() => {
    const el = ref.current
    if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' })
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' })
    const move = (e) => {
      const r = el.getBoundingClientRect()
      ry(((e.clientX - r.left) / r.width - 0.5) * 14)
      rx(-((e.clientY - r.top) / r.height - 0.5) * 14)
    }
    const leave = () => { rx(0); ry(0) }
    el.addEventListener('mousemove', move)
    el.addEventListener('mouseleave', leave)
    return () => { el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', leave) }
  }, { scope: ref })

  return (
    <div className="card-wrap" data-reveal>
      <TLink ref={ref} to={`/works/${project.slug}`} className={`card${project.cover ? ' card--cover' : ''}${project.featured ? ' card--star' : ''}`} data-cursor="link" style={{ '--accent': project.accent }}>
        {project.cover && <CardCover base={import.meta.env.BASE_URL + project.cover} calm={project.coverCalm} />}
        <span className="card__num">{String(index + 1).padStart(2, '0')}</span>
        {!project.cover && <span className="card__glow" />}
        <span className="card__body">
          <span className="card__meta">{texts.site.categories[project.category]} · {project.year}</span>
          <span className="card__title">{card.title}</span>
          <span className="card__text">{card.short}</span>
        </span>
        <span className="card__arrow">↗</span>
        {project.featured && <span className="card__ring" aria-hidden="true" />}
      </TLink>
    </div>
  )
}
