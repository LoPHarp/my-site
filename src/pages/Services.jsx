import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import { services, process } from '../data/services.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Services() {
  const root = useRef(null)
  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  return (
    <div ref={root}>
      <PageHead kicker="Услуги" title="Беру всё, что можно собрать" lead="Разработка под ключ: от идеи до запуска. Если задача кажется необычной, всё равно напишите." />
      <section className="section">
        <ul className="rows">
          {services.map((s, i) => (
            <li className="row" key={s.id} data-reveal data-cursor="link">
              <span className="row__n">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="row__title">{s.title}</h3>
              <p className="row__text">{s.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="section">
        <p className="kicker" data-reveal>Как проходит работа</p>
        <div className="steps">
          {process.map((p) => (
            <div className="step" key={p.n} data-reveal>
              <span className="step__n">{p.n}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
