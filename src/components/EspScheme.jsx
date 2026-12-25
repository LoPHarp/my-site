import { useRef, useState } from 'react'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { drawPaths } from '../lib/effects.js'

// Концептуальная схема, не кадры программы: телефон/ПК отправляет запрос, ESP32 слушает эфир и проверяет
// найденные сети, затем шлёт отчёт обратно. Переключатель меняет показ версии платы: 1 — отдельное устройство
// (связь по Bluetooth), 2 — по проводу (USB). t — объект текстов esp.scheme из локали.
export default function EspScheme({ t }) {
  const root = useRef(null)
  const [v, setV] = useState(2)

  useGSAP(() => {
    drawPaths(root.current, root.current, { start: 'top 75%', end: 'center 55%', scrub: 1 })
    if (reduceMotion) return
    gsap.from(root.current.querySelectorAll('.esp-scheme__node, .esp-scheme__net'), {
      scale: 0.6, opacity: 0, duration: 0.7, ease: 'back.out(1.6)', stagger: 0.15,
      scrollTrigger: { trigger: root.current, start: 'top 70%' },
    })
  }, { scope: root, dependencies: [v] })

  const nets = t.nets

  return (
    <section className="section esp-scheme" ref={root}>
      <div className="esp-scheme__head">
        <h2 className="display big-title">{t.title}</h2>
        <div className="esp-scheme__tabs" role="tablist" aria-label={t.versionLabel}>
          <button role="tab" aria-selected={v === 1} className={v === 1 ? 'is-on' : ''} onClick={() => setV(1)}>{t.v1}</button>
          <button role="tab" aria-selected={v === 2} className={v === 2 ? 'is-on' : ''} onClick={() => setV(2)}>{t.v2}</button>
        </div>
      </div>

      <svg className={`esp-scheme__svg is-v${v}`} viewBox="0 0 1000 440" fill="none" role="img" aria-label={t.label}>
        <path className="esp-scheme__link" data-draw d="M 258 220 H 300 M 480 220 H 600" />
        <circle className="esp-scheme__plug esp-scheme__plug--a" cx="300" cy="220" r="7" />
        <circle className="esp-scheme__plug esp-scheme__plug--b" cx="480" cy="220" r="7" />

        <path className="esp-scheme__req" data-draw d="M 260 185 C 400 160 460 160 596 185" />
        <path className="esp-scheme__req-arrow" d="M 578 176 L 598 185 L 580 196" />
        <path className="esp-scheme__rep" data-draw d="M 596 258 C 460 283 400 283 260 258" />
        <path className="esp-scheme__rep-arrow" d="M 280 266 L 258 258 L 278 249" />

        <g className="esp-scheme__node esp-scheme__node--device">
          <rect x="30" y="150" width="228" height="140" rx="30" />
          <text className="esp-scheme__label" x="144" y="208" textAnchor="middle">{t.device}</text>
          <text className="esp-scheme__sub" x="144" y="236" textAnchor="middle">{v === 1 ? t.v1sub : t.v2sub}</text>
        </g>

        <g className="esp-scheme__node esp-scheme__node--esp">
          <rect x="600" y="130" width="280" height="180" rx="34" />
          <text className="esp-scheme__label" x="740" y="175" textAnchor="middle">{t.esp}</text>
          <g transform="translate(740 245)">
            <circle className="esp-scheme__radar-ring" r="20" />
            <circle className="esp-scheme__radar-ring esp-scheme__radar-ring--2" r="20" />
            <circle className="esp-scheme__radar-ring esp-scheme__radar-ring--3" r="20" />
            <circle className="esp-scheme__radar-dot" r="4" />
          </g>
          <text className="esp-scheme__sub" x="740" y="296" textAnchor="middle">{t.checking}</text>
        </g>

        {nets.map((n, i) => (
          <g className="esp-scheme__net" key={n} style={{ '--i': i }} transform={`translate(${618 + i * 94} 380)`}>
            <circle className={`esp-scheme__net-ring is-${i === 2 ? 'warn' : 'ok'}`} r="17" />
            <text className="esp-scheme__net-mark" y="5" textAnchor="middle">{i === 2 ? '!' : '✓'}</text>
            <text className="esp-scheme__net-label" y="34" textAnchor="middle">{n}</text>
          </g>
        ))}
      </svg>

      <p className="lead esp-scheme__note" data-reveal>{v === 1 ? t.v1note : t.v2note}</p>
    </section>
  )
}
