import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { stages } from '../data/parser.js'

const dir = `${import.meta.env.BASE_URL}parser/`

// Отбор сообщений. Это обычный ролик, а не анимация от скролла: видео декодирует сам телефон, поэтому оно не лагает.
// Играет, пока виден на экране; нажатие ставит на паузу. Рядом подсвечивается текущий шаг.
export default function Sieve() {
  const ref = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState(-1)

  const load = () => {
    const v = ref.current
    if (v && !v.src) {
      v.preload = 'auto'
      v.src = `${dir}sieve-${window.innerWidth >= 960 ? 1080 : 720}.mp4`
    }
    return v
  }
  const toggle = () => {
    const v = load()
    v.dataset.stopped = v.paused ? '' : '1'
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }

  useEffect(() => {
    if (reduceMotion) return
    const v = ref.current
    // Файл начинает качаться чуть раньше, чем блок появится.
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); near.disconnect() } }, { rootMargin: '200px' })
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause()
      else if (!v.dataset.stopped) load()?.play().catch(() => {}) // запрет автозапуска: останется кнопка
    }, { threshold: 0.45 })
    near.observe(v)
    seen.observe(v)
    return () => { near.disconnect(); seen.disconnect() }
  }, [])

  const onTime = (e) => {
    const t = e.currentTarget.currentTime
    setStep(stages.findLastIndex((s) => t >= s.at))
  }

  return (
    <section className="section sieve">
      <div className="sieve__text">
        <h2 className="display big-title">Из 502 сообщений<br />17 заказов</h2>
        <p className="lead sieve__lead">Это пример: цепочка из двух блоков для бригады строителей, которая берёт реновацию, реставрацию и объекты под ключ. Свою вы собираете сами.</p>
        <ol className={`sieve__steps${step >= 0 ? ' is-running' : ''}`}>
          {stages.map((s, i) => (
            <li key={s.count} className={i === step ? 'is-on' : ''}>
              <b>{s.count}</b>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <button className="sieve__clip" onClick={toggle} aria-label={playing ? 'Остановить ролик' : 'Показать, как программа отбирает заказы'}>
        <video
          ref={ref} poster={`${dir}sieve.webp`} width="720" height="900" muted loop playsInline preload="none"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={onTime}
        />
        {!playing && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
      </button>
    </section>
  )
}
