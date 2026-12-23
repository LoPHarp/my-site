import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media } from '../lib/i18n.js'

const AUTO = 5000 // вкладки листаются сами
const HOLD = 25000 // столько ждём после выбора человека

// screens: [{ id, h, title, text }], картинки лежат в dir как <id>-900.webp и <id>-1600.webp.
export default function Viewer({ dir, screens, alt }) {
  const root = useRef(null)
  const tabs = useRef(null)
  const [cur, setCur] = useState({ i: 0, picked: false })
  const [seen, setSeen] = useState(false)

  // Листаем, только пока блок на экране.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!seen || reduceMotion) return
    const t = setTimeout(() => setCur((c) => ({ i: (c.i + 1) % screens.length, picked: false })), cur.picked ? HOLD : AUTO)
    return () => clearTimeout(t)
  }, [seen, cur, screens])

  // На телефоне вкладки идут лентой: подвигаем её к текущей, страницу не трогаем.
  useEffect(() => {
    const strip = tabs.current
    const tab = strip.children[cur.i]
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [cur.i])

  return (
    <div className="viewer" ref={root}>
      <div className="viewer__tabs" ref={tabs}>
        {screens.map((s, i) => (
          <button key={s.id} className={i === cur.i ? 'is-on' : ''} aria-pressed={i === cur.i} onClick={() => setCur({ i, picked: true })}>{s.title}</button>
        ))}
      </div>
      <p className="viewer__text" aria-live={cur.picked ? 'polite' : 'off'}>{screens[cur.i].text}</p>
      <div className="viewer__stage">
        {screens.map((s, i) => (
          <img
            key={s.id}
            className={i === cur.i ? 'is-on' : ''}
            src={media(`${dir}${s.id}-900.webp`)}
            srcSet={`${media(`${dir}${s.id}-900.webp`)} 900w, ${media(`${dir}${s.id}-1600.webp`)} 1600w`}
            sizes="(max-width: 959px) 92vw, 62vw"
            width="1600" height={s.h} loading="lazy" decoding="async"
            alt={i === cur.i ? `${alt}: ${s.title}` : ''} aria-hidden={i !== cur.i}
          />
        ))}
      </div>
    </div>
  )
}
