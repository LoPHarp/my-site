import { useState } from 'react'
import Clip from './Clip.jsx'
import { steps } from '../data/nexus.js'

const dir = `${import.meta.env.BASE_URL}nexus/`

// Как сервер переживает отключение компьютера: ролик и шаги рядом, текущий подсвечен.
export default function Relay() {
  const [step, setStep] = useState(-1)
  const onTime = (e) => {
    const t = e.currentTarget.currentTime
    setStep(steps.findLastIndex((s) => t >= s.at))
  }

  return (
    <section className="section relay">
      <Clip
        className="relay__clip" src={() => `${dir}relay-${window.innerWidth >= 960 ? 1080 : 720}.mp4`} poster={`${dir}relay.webp`}
        width="720" height="900" label="Показать, как работа переходит к другому компьютеру" onTime={onTime}
      />
      <div className="relay__text">
        <h2 className="display big-title">Один выпал, остальные доделают</h2>
        <ol className={`relay__steps${step >= 0 ? ' is-running' : ''}`}>
          {steps.map((s, i) => (
            <li key={s.at} className={`${i === step ? 'is-on' : ''}${i < step ? ' is-past' : ''}${s.tone ? ` is-${s.tone}` : ''}`}>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
