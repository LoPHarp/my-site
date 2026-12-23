import { useEffect, useRef, useState } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media, useText } from '../lib/i18n.js'

// Короткий ролик без звука. Играет, пока виден на экране; нажатие ставит на паузу.
// src: адрес файла или функция, которая выберет его перед загрузкой.
export default function Clip({ src, poster, width, height, className, label, onTime }) {
  const t = useText('site').project
  const ref = useRef(null)
  const [playing, setPlaying] = useState(false)

  const load = () => {
    const v = ref.current
    if (v && !v.src) {
      v.preload = 'auto'
      v.src = media(typeof src === 'function' ? src() : src)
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

  return (
    <button className={`clip ${className}`} onClick={toggle} aria-label={playing ? t.stopClip : label}>
      <video
        ref={ref} poster={media(poster)} width={width} height={height} muted loop playsInline preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={onTime}
      />
      {!playing && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
    </button>
  )
}
