import { useState } from 'react'
import Clip from './Clip.jsx'

// Ролик и шаги рядом, текущий шаг подсвечен. src: путь без `-1080.mp4`, steps: [{ at, title, text, tone }].
export default function Relay({ src, steps, title, label }) {
  const [step, setStep] = useState(-1)
  const onTime = (e) => {
    const t = e.currentTarget.currentTime
    setStep(steps.findLastIndex((s) => t >= s.at))
  }

  return (
    <section className="section relay">
      <Clip
        className="relay__clip" src={() => `${src}-${window.innerWidth >= 960 ? 1080 : 720}.mp4`} poster={`${src}.webp`}
        width="720" height="900" label={label} onTime={onTime}
      />
      <div className="relay__text">
        <h2 className="display big-title">{title}</h2>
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
