import { useRef } from 'react'
import { useGSAP, gsap, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

export default function PageHead({ kicker, title, lead }) {
  const root = useRef(null)
  useGSAP(() => {
    revealTitle(root.current.querySelector('h1'), { delay: 0.9 })
    if (!reduceMotion)
      gsap.from(root.current.querySelectorAll('.kicker, .lead'), { opacity: 0, y: 24, duration: 0.9, delay: 1.1, stagger: 0.12, ease: 'power3.out' })
  }, { scope: root })
  return (
    <section className="page-head" ref={root}>
      <p className="kicker">{kicker}</p>
      <h1 className="display">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
    </section>
  )
}
