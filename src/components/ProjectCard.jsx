import TLink from './TLink.jsx'
import { categories } from '../data/projects.js'

export default function ProjectCard({ project, index }) {
  const cat = categories.find((c) => c.id === project.category)?.label
  return (
    <TLink to={`/works/${project.slug}`} className="card" data-cursor="link" data-reveal style={{ '--accent': project.accent }}>
      <span className="card__num">{String(index + 1).padStart(2, '0')}</span>
      <span className="card__glow" />
      <span className="card__body">
        <span className="card__meta">{cat} · {project.year}</span>
        <span className="card__title">{project.title}</span>
        <span className="card__text">{project.short}</span>
      </span>
      <span className="card__arrow">↗</span>
    </TLink>
  )
}
