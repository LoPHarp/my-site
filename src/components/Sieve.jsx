import { useRef } from 'react'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { messages, stages } from '../data/parser.js'

// Главный момент страницы: сообщения отсеиваются по мере скролла, остаётся один заказ.
// Экран держит position: sticky (без pin), двигаются только transform и opacity, поэтому работает и на слабых телефонах.
export default function Sieve() {
  const root = useRef(null)

  useGSAP(() => {
    if (reduceMotion) return
    const el = root.current
    const num = el.querySelector('.sieve__num')
    const texts = gsap.utils.toArray('.sieve__stage', el)
    const counter = { v: stages[0].count }
    let shown = counter.v
    const paint = () => {
      const v = Math.round(counter.v)
      if (v !== shown) { shown = v; num.textContent = v }
    }

    gsap.set(texts.slice(1), { autoAlpha: 0, y: 24 })
    gsap.set('.sieve__card', { autoAlpha: 0, scale: 0.7, y: 40 })

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onUpdate: paint,
      scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.5 },
    })
    tl.to({}, { duration: 0.5 })
    stages.slice(1).forEach((s, i) => {
      const n = i + 1
      const out = el.querySelectorAll(`[data-drop="${n}"]`)
      const at = `s${n}`
      tl.addLabel(at)
        .to(el.querySelectorAll(`[data-drop="${n}"] .sieve__why`), { opacity: 1, duration: 0.25, stagger: 0.08 }, at)
        .to(out, { y: '45vh', rotation: (k) => (k % 2 ? 14 : -12), duration: 0.8, stagger: 0.12, ease: 'power2.in' }, `${at}+=0.45`)
        .to(out, { opacity: 0, duration: 0.35, stagger: 0.12 }, `${at}+=0.85`)
        .to(counter, { v: s.count, duration: 1, ease: 'power1.inOut' }, `${at}+=0.35`)
        .to(texts[i], { autoAlpha: 0, y: -24, duration: 0.3 }, `${at}+=0.4`)
        .to(texts[n], { autoAlpha: 1, y: 0, duration: 0.35 }, `${at}+=0.7`)
      if (n < stages.length - 1) tl.to({}, { duration: 0.4 })
    })
    tl.to('.sieve__msg--win', { autoAlpha: 0, scale: 1.1, duration: 0.3 }, '-=0.35')
      .to('.sieve__card', { autoAlpha: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(1.5)' }, '<')
      .to({}, { duration: 0.8 })
  }, { scope: root })

  return (
    <section className={`sieve${reduceMotion ? ' sieve--static' : ''}`} ref={root} aria-label="Как программа отбирает заказы">
      <div className="sieve__screen">
        <div className="sieve__left">
          {!reduceMotion && <div className="sieve__num" aria-hidden="true">{stages[0].count}</div>}
          <div className="sieve__stages">
            {stages.map((s) => (
              <div className="sieve__stage" key={s.count}>
                <h2><span className="sieve__sr">{s.count}: </span>{s.title}</h2>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="sieve__field">
          {messages.map((m) => (
            <div key={m.name} data-drop={m.drop} className={`sieve__msg${m.drop ? '' : ' sieve__msg--win'}${m.extra ? ' sieve__msg--extra' : ''}`}>
              <b>{m.name}</b>
              <span>{m.text}</span>
              {m.why && <i className="sieve__why">{m.why}</i>}
            </div>
          ))}
          <div className="sieve__card">
            <b>Обои и ламинат в комнате</b>
            <small>Анна, чат «Ремонт и стройка»</small>
            <p>Ищу мастера: поклеить обои в комнате 18 м² и поменять ламинат</p>
            <em>Написать человеку</em>
            <div aria-hidden="true"><span>Не заказ</span><span>Реклама</span></div>
          </div>
        </div>
      </div>
    </section>
  )
}
