import { useState } from 'react'
import Clip from './Clip.jsx'
import { stages } from '../data/esp.js'

const dir = `${import.meta.env.BASE_URL}esp/red-`

// Ролик «запрос → проверка → отчёт» и три шага под ним, активный подсвечивается по времени ролика.
// Слов в самом ролике нет, поэтому он один на все языки. На узком экране берётся вертикальный вариант.
export default function EspStory({ t }) {
  const [step, setStep] = useState(-1)
  const [wide] = useState(() => window.matchMedia('(min-width: 960px)').matches)

  const onTime = (e) => {
    const now = e.currentTarget.currentTime
    setStep(stages.findLastIndex((s) => now >= s.at))
  }

  return (
    <section className="esp-story">
      <Clip
        key={wide ? 'wide' : 'tall'} className="esp-film" label={t.label} onTime={onTime}
        src={() => `${dir}${wide ? (window.matchMedia('(pointer: fine)').matches ? 'demo-1080' : 'demo-720') : 'tall'}.mp4`}
        poster={`${dir}${wide ? 'demo' : 'tall'}.webp`} width={wide ? 1920 : 720} height={wide ? 1080 : 900}
      />
      <ol className={`esp-steps${step >= 0 ? ' is-running' : ''}`}>
        {t.steps.map((s, i) => (
          <li key={s.title} className={i === step ? 'is-on' : ''}>
            <b>{i + 1}</b>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
