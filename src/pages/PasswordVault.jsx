import { useRef, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import Film from '../components/Film.jsx'
import Clip from '../components/Clip.jsx'
import Viewer from '../components/Viewer.jsx'
import { getProject, projects } from '../data/projects.js'
import { steps, screens, details } from '../data/vault.js'
import { gsap, useGSAP, reduceMotion } from '../lib/gsap.js'
import { revealTitle } from '../lib/effects.js'

const dir = `${import.meta.env.BASE_URL}vault/`

// Ролик «как шифруется», рядом подсвечивается текущий шаг.
function Cipher() {
  const [step, setStep] = useState(-1)
  const onTime = (e) => {
    const t = e.currentTarget.currentTime
    setStep(steps.findLastIndex((s) => t >= s.at))
  }

  return (
    <section className="section sieve vault__cipher">
      <div className="sieve__text">
        <h2 className="display big-title">Как прячутся<br />пароли</h2>
        <ol className={`sieve__steps${step >= 0 ? ' is-running' : ''}`}>
          {steps.map((s, i) => (
            <li key={s.title} className={i === step ? 'is-on' : ''}>
              <b>{i + 1}</b>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Clip className="sieve__clip" src={`${dir}cipher.mp4`} poster={`${dir}cipher.webp`} width="1080" height="1350" label="Показать, как шифруются записи" onTime={onTime} />
    </section>
  )
}

export default function PasswordVault() {
  const root = useRef(null)
  const project = getProject('password-vault')
  const next = projects[(projects.indexOf(project) + 1) % projects.length]

  useGSAP(() => {
    root.current.querySelectorAll('.big-title').forEach((t) => revealTitle(t, { scroll: true }))
    if (reduceMotion) return
    gsap.from('.parser__cta, .parser__film', { opacity: 0, y: 40, duration: 1, delay: 1.3, stagger: 0.15, ease: 'expo.out' })
  }, { scope: root })

  return (
    <div ref={root} className="parser vault" style={{ '--accent': project.accent }}>
      <PageHead kicker="Программа для компьютера" title={<>Хранилище<br />паролей</>} lead="Все пароли, логины и документы лежат в одном зашифрованном файле у вас на компьютере. Разложены по папкам, открываются двумя секретами, в интернет не уходят." />
      <div className="parser__cta">
        <Magnetic><TLink to="/contacts" className="btn btn--solid">Заказать похожее</TLink></Magnetic>
      </div>
      <div className="parser__film">
        <Film base={`${dir}demo`} poster={`${dir}poster.webp`} label="Ролик: вход, раскладка записей по папкам, поиск, генератор паролей" />
        <p className="parser__note">Записи и пароли на этой странице выдуманные.</p>
      </div>

      <Cipher />

      <section className="section">
        <h2 className="display big-title">Что внутри</h2>
        <Viewer dir={dir} screens={screens} alt="Экран программы" />
      </section>

      <section className="section parser__details">
        <h2 className="display big-title">Продумано до мелочей</h2>
        <dl>
          {details.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
        <ul className="tags">{project.stack.map((s) => <li key={s}>{s}</li>)}</ul>
      </section>

      <section className="section next">
        <TLink to={`/works/${next.slug}`} className="next__link">
          <span className="kicker">Следующий проект</span>
          <span className="display next__title">{next.title} →</span>
        </TLink>
      </section>
    </div>
  )
}
