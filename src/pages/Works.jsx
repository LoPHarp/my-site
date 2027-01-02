import { useRef, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import ProjectCard from '../components/ProjectCard.jsx'
import { categories, projects } from '../data/projects.js'
import { useText } from '../lib/i18n.js'
import { useGSAP, gsap, reduceMotion } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Works() {
  const [cat, setCat] = useState('all')
  const root = useRef(null)
  const { works: t, categories: names } = useText('site')
  // Главная работа стоит первой, остальные в обычном порядке.
  const list = (cat === 'all' ? projects : projects.filter((p) => p.category === cat)).toSorted((a, b) => !!b.featured - !!a.featured)

  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  useGSAP(() => {
    if (reduceMotion) return
    gsap.fromTo('.grid .card', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true })
  }, { scope: root, dependencies: [cat] })

  return (
    <div ref={root}>
      <PageHead kicker={t.kicker} title={t.title} lead={t.lead} />
      <section className="section">
        <div className="filters">
          {categories.map((c) => (
            <button key={c} className={`chip${cat === c ? ' is-on' : ''}`} onClick={() => setCat(c)} data-cursor="link">
              {names[c]}
            </button>
          ))}
        </div>
        <div className="grid">
          {list.map((p, i) => <ProjectCard key={p.slug} project={p} index={i} />)}
        </div>
      </section>
    </div>
  )
}
