import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import { services } from '../data/services.js'
import { useText } from '../lib/i18n.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Services() {
  const root = useRef(null)
  const t = useText('site').services
  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  return (
    <div ref={root}>
      <PageHead kicker={t.kicker} title={t.title} lead={t.lead} />
      <section className="section">
        <ul className="rows">
          {services.map((id, i) => (
            <li className="row" key={id} data-reveal data-cursor="link">
              <span className="row__n">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="row__title">{t.list[id].title}</h3>
              <p className="row__text">{t.list[id].text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="section">
        <p className="kicker" data-reveal>{t.processKicker}</p>
        <div className="steps">
          {t.process.map((p, i) => (
            <div className="step" key={i} data-reveal>
              <span className="step__n">{`0${i + 1}`}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
