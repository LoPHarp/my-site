import { useEffect, useRef } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media } from '../lib/i18n.js'

// Ролик фоном всей страницы: сам без звука (музыка живёт в SoundWaves), приглушён, чтобы текст читался.
export default function PageVideo() {
  const ref = useRef(null)
  useEffect(() => {
    if (reduceMotion) return
    const v = ref.current
    v.src = media(`film/${window.matchMedia('(max-width: 800px)').matches ? 'bg-360.mp4' : 'bg.mp4'}`)
    v.play().catch(() => {}) // запрет автозапуска: останется неподвижный кадр
    // Включили музыку: ролик встаёт на то же место, что и трек (шесть кругов ролика равны треку).
    const sync = (e) => {
      if (v.duration) v.currentTime = e.detail.currentTime % v.duration
      v.play().catch(() => {})
    }
    window.addEventListener('music', sync)
    return () => window.removeEventListener('music', sync)
  }, [])
  return (
    <div className="page-video" aria-hidden="true">
      <video ref={ref} poster={media('film/bg.webp')} muted loop playsInline preload="none" />
    </div>
  )
}
