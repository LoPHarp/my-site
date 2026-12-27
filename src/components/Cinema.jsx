import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media, useText } from '../lib/i18n.js'

// Ролик на главной. Кадр «открывается как глаз», когда доходит до экрана, играет сам (без звука),
// а вокруг него на фон ложится свет цветов самого видео.
export default function Cinema() {
  const t = useText('site').home.film
  const stage = useRef(null)
  const video = useRef(null)
  const glow = useRef(null)
  const [open, setOpen] = useState(reduceMotion)
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(false)

  const load = () => {
    const v = video.current
    if (!v.src) {
      v.preload = 'auto'
      v.src = media(`film/${window.matchMedia('(max-width: 800px)').matches ? 'me-360.mp4' : 'me.mp4'}`)
    }
    return v
  }
  const play = () => load().play().catch(() => {}) // запрет автозапуска: останется кнопка

  const toggle = () => {
    const v = load()
    v.dataset.stopped = v.paused ? '' : '1'
    if (v.paused) play()
    else v.pause()
  }

  // Звук включается по кнопке, ролик начинается сначала, чтобы услышать его целиком.
  const toggleSound = () => {
    const v = load()
    v.muted = sound
    if (!sound) {
      v.currentTime = 0
      v.dataset.stopped = ''
      play()
    }
    setSound(!sound)
  }

  useEffect(() => {
    const v = video.current
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); near.disconnect() } }, { rootMargin: '300px' })
    const seen = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.35) {
        setOpen(true)
        if (!reduceMotion && !v.dataset.stopped) play()
      } else if (!e.isIntersecting || e.intersectionRatio < 0.2) v.pause()
    }, { threshold: [0, 0.2, 0.35] })
    near.observe(stage.current)
    seen.observe(stage.current)
    return () => { near.disconnect(); seen.disconnect() }
  }, [])

  // Свечение: кадр рисуется в крошечный холст (32×18) несколько раз в секунду.
  // Растянутый браузером, он сам выходит размытым, без тяжёлых фильтров.
  useEffect(() => {
    if (!playing) return
    const ctx = glow.current.getContext('2d')
    ctx.globalAlpha = 0.35 // новый кадр ложится поверх старых: цвет меняется плавно
    ctx.filter = 'saturate(1.8) brightness(1.5)' // кадры тёмные, свету нужно добавить силы
    const id = setInterval(() => ctx.drawImage(video.current, 8, 6, 32, 18), 100)
    return () => clearInterval(id)
  }, [playing])

  return (
    <section className="section cinema">
      <p className="kicker" data-reveal>{t.kicker}</p>
      <h2 className="display big-title">{t.title}</h2>
      <div className={`cinema__stage${open ? ' is-open' : ''}`} ref={stage}>
        <canvas className="cinema__glow" ref={glow} width="48" height="30" aria-hidden="true" />
        <div className="cinema__frame">
          <button className="cinema__video" onClick={toggle} aria-label={playing ? t.pause : t.play}>
            <video
              ref={video} poster={media('film/poster.webp')} width="854" height="480" muted loop playsInline preload="none"
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            />
            {!playing && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          <button className={`cinema__sound${sound ? ' is-on' : ''}`} onClick={toggleSound} aria-pressed={sound} data-cursor="link">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9z" />
              {sound ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9l5 6M21 9l-5 6" />}
            </svg>
            <span>{sound ? t.soundOff : t.soundOn}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
