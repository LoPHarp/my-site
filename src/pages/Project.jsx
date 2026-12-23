import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import NextProject from '../components/NextProject.jsx'
import NotFound from './NotFound.jsx'
import { getProject } from '../data/projects.js'
import { useText } from '../lib/i18n.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks, parallax } from '../lib/effects.js'

export default function Project() {
  const { slug } = useParams()
  const root = useRef(null)
  const project = getProject(slug)
  const texts = useText()

  useGSAP(() => {
    if (!project) return
    revealBlocks(root.current)
    parallax(root.current)
  }, { scope: root, dependencies: [slug] })

  if (!project) return <NotFound />
  const t = texts.site.project
  const { card } = texts[slug]

  return (
    <div ref={root} style={{ '--accent': project.accent }}>
      <PageHead kicker={`${t.case} · ${project.year}`} title={card.title} lead={card.short} />
      <section className="section">
        <div className="shot" data-reveal>
          <div className="shot__inner" data-speed="0.12">{t.soon}</div>
        </div>
        <ul className="tags shot__tags" data-reveal>
          {project.stack.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>
      <NextProject slug={slug} />
    </div>
  )
}
