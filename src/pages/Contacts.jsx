import { useRef } from 'react'
import PageHead from '../components/PageHead.jsx'
import PageVideo from '../components/PageVideo.jsx'
import Magnetic from '../components/Magnetic.jsx'
import { contacts } from '../data/services.js'
import { useText } from '../lib/i18n.js'
import { useGSAP } from '../lib/gsap.js'
import { revealBlocks } from '../lib/effects.js'

export default function Contacts() {
  const root = useRef(null)
  const t = useText('site').contacts
  useGSAP(() => { revealBlocks(root.current) }, { scope: root })
  return (
    <div ref={root}>
      <PageVideo />
      <PageHead kicker={t.kicker} title={t.title} lead={t.lead} />
      <section className="section">
        <ul className="rows">
          {contacts.map((c) => (
            <li key={c.id} data-reveal>
              <Magnetic strength={0.08} className="magnetic--block">
                <a className="row row--link" href={c.href} {...(c.href.startsWith('https') && { target: '_blank', rel: 'noreferrer' })} data-cursor="link">
                  <span className="row__n">{c.label || t[c.id]}</span>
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
