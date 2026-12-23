import { useState } from 'react'
import Clip from './Clip.jsx'
import { stages } from '../data/parser.js'

const dir = `${import.meta.env.BASE_URL}parser/`

// Отбор сообщений. Это обычный ролик, а не анимация от скролла: видео декодирует сам телефон, поэтому оно не лагает.
// Рядом подсвечивается текущий шаг.
export default function Sieve({ t }) {
  const [step, setStep] = useState(-1)

  const onTime = (e) => {
    const now = e.currentTarget.currentTime
    setStep(stages.findLastIndex((s) => now >= s.at))
  }

  return (
    <section className="section sieve">
      <div className="sieve__text">
        <h2 className="display big-title">{t.title[0]}<br />{t.title[1]}</h2>
        <p className="lead sieve__lead">{t.lead}</p>
        <ol className={`sieve__steps${step >= 0 ? ' is-running' : ''}`}>
          {stages.map((s, i) => (
            <li key={s.count} className={i === step ? 'is-on' : ''}>
              <b>{s.count}</b>
              <div>
                <h3>{t.stages[i].title}</h3>
                <p>{t.stages[i].text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Clip
        className="sieve__clip" src={() => `${dir}sieve-${window.innerWidth >= 960 ? 1080 : 720}.mp4`} poster={`${dir}sieve.webp`}
        width="720" height="900" label={t.label} onTime={onTime}
      />
    </section>
  )
}
