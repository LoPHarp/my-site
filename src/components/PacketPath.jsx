import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media } from '../lib/i18n.js'
import { hops, ip, nodes } from '../data/routing.js'

const STEP = 3600 // участки идут сами
const HOLD = 20000 // после выбора человека ждём дольше

// Значки как в программе: компьютер, коммутатор, роутер с тремя антеннами.
const icons = {
  pc: <><rect x="8" y="9" width="32" height="23" rx="3" /><path d="M24 32v6M15 39h18M14 16h14M14 22h19" /></>,
  switch: <><rect x="5" y="19" width="38" height="19" rx="5" /><path d="M13 25h18l-4-3M35 31H17l4 3" /></>,
  router: <><rect x="5" y="25" width="38" height="14" rx="5" /><path d="M12 25 9 10M24 25V7M36 25l3-15M13 32h.1M20 32h.1M27 32h.1" /></>,
}

// Путь одного пакета: конверт едет по цепочке, ниже схема этого участка и заголовки пакета.
export default function PacketPath({ dir, text }) {
  const root = useRef(null)
  const [cur, setCur] = useState({ i: 0, picked: false })
  const [seen, setSeen] = useState(false)
  const { i } = cur
  const hop = hops[i]

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!seen || reduceMotion) return
    const t = setTimeout(() => setCur((c) => ({ i: (c.i + 1) % hops.length, picked: false })), cur.picked ? HOLD : STEP)
    return () => clearTimeout(t)
  }, [seen, cur])

  return (
    <section className="section hop" ref={root}>
      <h2 className="display big-title">{text.title}</h2>
      <p className="lead">{text.lead}</p>

      <div className="hop__chain" role="group" aria-label={text.label} style={{ '--i': i }}>
        <span className="hop__mail" aria-hidden="true" key={i}>
          <svg viewBox="0 0 32 22"><rect x="1" y="1" width="30" height="20" rx="3" /><path d="m2 3 14 10L30 3" /></svg>
        </span>
        {nodes.map((n, k) => (
          <button
            key={n.name} className={`hop__node${k === i || k === i + 1 ? ' is-on' : ''}`} aria-pressed={k === i}
            onClick={() => setCur({ i: Math.min(k, hops.length - 1), picked: true })}
          >
            <svg viewBox="0 0 48 48" aria-hidden="true">{icons[n.kind]}</svg>
            <span>{n.name}</span>
          </button>
        ))}
      </div>

      <div className="hop__body">
        <div className="hop__map">
          {hops.map((_, k) => (
            <img
              key={k} className={k === i ? 'is-on' : ''} src={media(`${dir}hop${k + 1}-900.webp`)}
              srcSet={`${media(`${dir}hop${k + 1}-900.webp`)} 900w, ${media(`${dir}hop${k + 1}-1600.webp`)} 1600w`}
              sizes="(max-width: 959px) 92vw, 54vw" width="1600" height="1140" loading="lazy" decoding="async"
              alt={k === i ? `${text.alt}: ${nodes[k].name} → ${nodes[k + 1].name}` : ''} aria-hidden={k !== i}
            />
          ))}
        </div>
        <div className="hop__packet">
          <p className="hop__route">{nodes[i].name} → {nodes[i + 1].name}</p>
          <p className="hop__text" aria-live={cur.picked ? 'polite' : 'off'}>{text.hops[i]}</p>
          <dl>
            <div className="hop__field is-mac">
              <dt>MAC <small>{text.mac}</small></dt>
              {hop.mac.map((m, k) => <dd key={k + m}><b>{k ? text.to : text.from}</b><code>02:00:5E:00:00:<mark>{m}</mark></code></dd>)}
            </div>
            <div className="hop__field is-ip">
              <dt>IP <small>{text.ip}</small></dt>
              {ip.map((a, k) => <dd key={a}><b>{k ? text.to : text.from}</b><code>{a}</code></dd>)}
            </div>
            <div className="hop__field is-ttl">
              <dt>TTL <small>{text.ttl}</small></dt>
              <dd><code key={hop.ttl}>{hop.ttl}</code></dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}
