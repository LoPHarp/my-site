import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media, useText } from '../lib/i18n.js'

// Ролик не качается вместе со страницей. На компьютере включается, когда виден, и ставится на паузу за экраном.
// На телефоне запускается только по нажатию и берёт лёгкую версию.
export default function Film({ base, poster, label }) {
  const t = useText('site').project
  const ref = useRef(null)
  const [on, setOn] = useState(false)

  const start = () => {
    const v = ref.current
    if (!v) return // страницу уже закрыли
    if (!v.src) v.src = media(`${base}-${window.matchMedia('(pointer: fine) and (min-width: 960px)').matches ? 1080 : 720}.mp4`)
    v.play().then(() => setOn(true)).catch(() => {})
  }

  useEffect(() => {
    const v = ref.current
    const auto = !reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !navigator.connection?.saveData
    let stopped = false // человек сам поставил на паузу
    let away = false
    const onPause = () => { if (!away) stopped = true }
    const onPlay = () => { stopped = false }
    v.addEventListener('pause', onPause)
    v.addEventListener('play', onPlay)
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        away = false
        if (auto && !stopped) start()
      } else if (!v.paused) {
        away = true
        v.pause()
      }
    }, { threshold: 0.35 })
    io.observe(v)
    return () => { io.disconnect(); v.removeEventListener('pause', onPause); v.removeEventListener('play', onPlay) }
  }, [])

  return (
    <div className="film">
      <video ref={ref} poster={media(poster)} width="1280" height="720" muted loop playsInline preload="none" controls={on} aria-label={label} />
      {!on && (
        <button className="film__play" onClick={start} aria-label={t.playFilm}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
    </div>
  )
}
