import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import Magnetic from '../components/Magnetic.jsx'
import { contacts } from '../data/services.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Contacts() {
  const root = useRef(null)
  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  return (
    <div ref={root}>
      <PageHead kicker="Контакты" title="Давайте обсудим задачу" lead="Напишите коротко, что нужно сделать. Отвечу и предложу план." />
      <section className="section">
        <ul className="rows">
          {Object.values(contacts).map((c) => (
            <li key={c.label} data-reveal>
              <Magnetic strength={0.08} className="magnetic--block">
                <a className="row row--link" href={c.href} target="_blank" rel="noreferrer" data-cursor="link">
                  <span className="row__n">{c.label}</span>
                  <span className="row__title">{c.value}</span>
                  <span className="row__text">↗</span>
                </a>
              </Magnetic>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
