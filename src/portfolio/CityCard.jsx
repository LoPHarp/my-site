import { useEffect, useRef } from 'react'
import TLink from '../components/TLink.jsx'
import { useText } from '../lib/i18n.js'
import { reduceMotion } from '../lib/gsap.js'
import Icon from './Icon.jsx'

const BASE = import.meta.env.BASE_URL

// Карточка 3D-города: вместо картинки короткий облёт самого города по кругу.
export default function CityCard() {
  const t = useText('portfolio')
  const video = useRef(null)

  useEffect(() => {
    if (reduceMotion || navigator.connection?.saveData) return
    const v = video.current
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) { v.pause(); return }
      if (!v.src) v.src = `${BASE}portfolio/city.mp4`
      v.play().catch(() => {})
    }, { threshold: 0.2 })
    io.observe(v)
    return () => io.disconnect()
  }, [])

  return (
    <div className="pf-city" data-reveal>
      <video ref={video} poster={`${BASE}portfolio/city.webp`} muted loop playsInline preload="none" aria-hidden="true" />
      <div>
        <h2>{t.cityTitle}</h2>
        <p>{t.cityText}</p>
        <TLink to="/city" className="btn btn--solid" data-cursor="link"><Icon name="city" />{t.cityOpen}</TLink>
      </div>
    </div>
  )
}
