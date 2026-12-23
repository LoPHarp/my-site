import { useRef } from 'react'
import TLink from './TLink.jsx'
import CardCover from './CardCover.jsx'
import { categories } from '../data/projects.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'

export default function ProjectCard({ project, index }) {
  const ref = useRef(null)
  const cat = categories.find((c) => c.id === project.category)?.label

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
      <TLink ref={ref} to={`/works/${project.slug}`} className={project.cover ? 'card card--cover' : 'card'} data-cursor="link" style={{ '--accent': project.accent }}>
        {project.cover && <CardCover base={import.meta.env.BASE_URL + project.cover} />}
        <span className="card__num">{String(index + 1).padStart(2, '0')}</span>
        {!project.cover && <span className="card__glow" />}
        <span className="card__body">
          <span className="card__meta">{cat} · {project.year}</span>
          <span className="card__title">{project.title}</span>
          <span className="card__text">{project.short}</span>
        </span>
        <span className="card__arrow">↗</span>
      </TLink>
    </div>
  )
}
