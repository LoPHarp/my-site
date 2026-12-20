import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import NotFound from './NotFound.jsx'
import { getProject, projects } from '../data/projects.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks, parallax } from '../lib/effects.js'

export default function Project() {
  const { slug } = useParams()
  const root = useRef(null)
  const project = getProject(slug)

  useGSAP(() => {
    if (!project) return
    revealBlocks(root.current)
    parallax(root.current)
  }, { scope: root, dependencies: [slug] })

  if (!project) return <NotFound />
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  return (
    <div ref={root} style={{ '--accent': project.accent }}>
      <PageHead kicker={`Кейс · ${project.year}`} title={project.title} lead={project.short} />
      <section className="section">
        <div className="shot" data-reveal>
          <div className="shot__inner" data-speed="0.12">Здесь будут скриншоты и схема работы</div>
        </div>
        <div className="case">
          {[['Задача', project.task], ['Решение', project.solution], ['Результат', project.result]].map(([h, t]) => (
            <div className="case__col" key={h} data-reveal>
              <h3>{h}</h3>
              <p>{t}</p>
            </div>
          ))}
        </div>
        <ul className="tags" data-reveal>
          {project.stack.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>
      <section className="section next">
        <TLink to={`/works/${next.slug}`} className="next__link" data-cursor="link">
          <span className="kicker">Следующий проект</span>
          <span className="display next__title">{next.title} →</span>
        </TLink>
      </section>
    </div>
  )
}
