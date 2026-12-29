import { useContext } from 'react'
import TLink from './TLink.jsx'
import { nextProject } from '../data/projects.js'
import { SiteContext } from '../lib/site.js'
import { useText } from '../lib/i18n.js'

export default function NextProject({ slug }) {
  const texts = useText()
  // В портфолио только проекты со своей страницей.
  const next = nextProject(slug, useContext(SiteContext).portfolio)
  return (
    <section className="section next">
      <TLink to={`/works/${next.slug}`} className="next__link" data-cursor="link">
        <span className="kicker">{texts.site.project.next}</span>
        <span className="display next__title">{texts[next.slug].card.title} →</span>
      </TLink>
    </section>
  )
}
