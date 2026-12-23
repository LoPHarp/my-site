import { useState } from 'react'
import Clip from './Clip.jsx'
import { stages } from '../data/parser.js'

const dir = `${import.meta.env.BASE_URL}parser/`

// Отбор сообщений. Это обычный ролик, а не анимация от скролла: видео декодирует сам телефон, поэтому оно не лагает.
// Рядом подсвечивается текущий шаг.
export default function Sieve() {
  const [step, setStep] = useState(-1)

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
      <Clip
        className="sieve__clip" src={() => `${dir}sieve-${window.innerWidth >= 960 ? 1080 : 720}.mp4`} poster={`${dir}sieve.webp`}
        width="720" height="900" label="Показать, как программа отбирает заказы" onTime={onTime}
      />
    </section>
  )
}
