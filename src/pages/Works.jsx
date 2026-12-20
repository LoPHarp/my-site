import { useRef, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import ProjectCard from '../components/ProjectCard.jsx'
import { categories, projects } from '../data/projects.js'
import { useGSAP, gsap, reduceMotion } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Works() {
  const [cat, setCat] = useState('all')
  const root = useRef(null)
  const list = cat === 'all' ? projects : projects.filter((p) => p.category === cat)

  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  useGSAP(() => {
    if (reduceMotion) return
    gsap.fromTo('.grid .card', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true })
  }, { scope: root, dependencies: [cat] })

  return (
    <div ref={root}>
      <PageHead kicker="Работы" title="Что я уже сделал" lead="Приложения, сайты, железо и бэкенд. Тексты пока заглушки, позже заменим на реальные кейсы." />
      <section className="section">
        <div className="filters">
          {categories.map((c) => (
            <button key={c.id} className={`chip${cat === c.id ? ' is-on' : ''}`} onClick={() => setCat(c.id)} data-cursor="link">
              {c.label}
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
